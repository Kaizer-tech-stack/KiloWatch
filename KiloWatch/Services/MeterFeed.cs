using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

/// <summary>
/// Generates simulated meter readings. Meralco has no public API, so the app produces its own.
///
/// Storage model: one MeterReading row per clock hour. A row stamped at time R holds the
/// cumulative meter value at R and the kWh used since the previous row. While an hour is still
/// in progress its row is "open" (stamped mid-hour) and is updated in place on every tick, so a
/// short demo interval (e.g. 10 seconds) shows live movement without creating thousands of rows.
/// </summary>
public interface IMeterFeed
{
    /// <summary>Creates <see cref="MeterFeed.HistoryDays"/> days of hourly history for an account with no readings.</summary>
    Task SeedHistoryAsync(MeralcoAccount account, CancellationToken ct = default);

    /// <summary>Brings every account's readings up to the current time.</summary>
    Task AdvanceAllAsync(CancellationToken ct = default);

    /// <summary>Clears demo readings and gives every account a zero meter baseline for accelerated-clock testing.</summary>
    Task ResetForAcceleratedTestAsync(CancellationToken ct = default);

    /// <summary>
    /// Deletes simulated readings that aren't this feed's hourly readings (history shorter
    /// than two days, or old whole-day rows), so they are regenerated with full hourly history.
    /// </summary>
    Task RebuildShortHistoriesAsync(CancellationToken ct = default);
}

public sealed class MeterFeed : IMeterFeed
{
    public const int HistoryDays = 60;

    // Generous guard so the accelerated demo profile isn't mistaken for legacy daily rows.
    private const decimal MaxHourlyKwh = 20m;
    // Deliberately amplified for short-interval classroom testing; production mock values
    // can return to a typical household profile by setting this back to 1.
    private const decimal TestUsageMultiplier = 10m;

    // Typical PH household (~8.6 kWh/day): low overnight, morning bump,
    // quiet while people are out, aircon/TV peak from 6–11 PM. Index = Manila hour.
    private static readonly decimal[] HourlyKwh =
    {
        0.25m, 0.22m, 0.20m, 0.20m, 0.20m, 0.25m,                       // 12–5 AM
        0.40m, 0.45m, 0.35m,                                            // 6–8 AM
        0.25m, 0.25m, 0.25m, 0.25m, 0.25m, 0.25m, 0.25m, 0.25m,         // 9 AM–4 PM
        0.35m, 0.55m, 0.70m, 0.75m, 0.70m, 0.60m, 0.40m                 // 5–11 PM
    };

    // The background timer and a request (adding an account) can both write readings.
    // Running them one at a time stops two writers from creating the same account's
    // history at once, which doubled its readings and could make SQL Server reject a save.
    // (One app instance, so an in-process lock is enough.)
    private static readonly SemaphoreSlim WriteLock = new(1, 1);

    private readonly ApplicationDbContext _db;
    private readonly ILogger<MeterFeed> _logger;

    public MeterFeed(ApplicationDbContext db, ILogger<MeterFeed> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task SeedHistoryAsync(MeralcoAccount account, CancellationToken ct = default)
    {
        await WriteLock.WaitAsync(ct);
        try
        {
            // Checked inside the lock: the timer may have created the history already.
            if (await _db.MeterReadings.AnyAsync(r => r.MeralcoAccountId == account.MeralcoAccountId, ct))
            {
                return;
            }

            SeedBaseline(account, DateTime.UtcNow);
            await _db.SaveChangesAsync(ct);
        }
        finally
        {
            WriteLock.Release();
        }
    }

    public async Task AdvanceAllAsync(CancellationToken ct = default)
    {
        await WriteLock.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            var accounts = await _db.MeralcoAccounts.ToListAsync(ct);

            foreach (var account in accounts)
            {
                var latest = await _db.MeterReadings
                    .Where(r => r.MeralcoAccountId == account.MeralcoAccountId)
                    .OrderByDescending(r => r.ReadingDate)
                    .FirstOrDefaultAsync(ct);

                if (latest == null)
                {
                    SeedBaseline(account, now);
                }
                else
                {
                    AdvanceOneSimulatedHour(account, latest, now);
                }
            }

            await _db.SaveChangesAsync(ct);
        }
        finally
        {
            WriteLock.Release();
        }
    }

    public async Task ResetForAcceleratedTestAsync(CancellationToken ct = default)
    {
        await WriteLock.WaitAsync(ct);
        try
        {
            await _db.MeterReadings.ExecuteDeleteAsync(ct);
            var now = DateTime.UtcNow;
            var localMidnightUtc = ManilaTime.DayStartUtc(ManilaTime.TodayLocal);
            var accounts = await _db.MeralcoAccounts.ToListAsync(ct);
            foreach (var account in accounts)
            {
                _db.MeterReadings.Add(new MeterReading
                {
                    MeralcoAccountId = account.MeralcoAccountId,
                    ReadingDate = localMidnightUtc,
                    SyncedAt = now,
                    CumulativeKwh = 0m,
                    IntervalKwh = 0m,
                    EstimatedCost = 0m
                });
            }
            await _db.SaveChangesAsync(ct);
        }
        finally { WriteLock.Release(); }
    }

    public async Task RebuildShortHistoriesAsync(CancellationToken ct = default)
    {
        await WriteLock.WaitAsync(ct);
        try
        {
            // Rebuild an account when its readings are not this feed's hourly readings:
            //  - history shorter than two days (left by the earlier live feed), or
            //  - any row above MaxHourlyKwh, which no single hour can reach. Those are older
            //    whole-day rows (DailyKwh before the AddHourlyMeterReadings migration) or rows
            //    from the earlier feed, and would be counted on the wrong day.
            var cutoff = DateTime.UtcNow.AddDays(-2);
            var accountIds = await _db.MeterReadings
                .GroupBy(r => r.MeralcoAccountId)
                .Where(g => g.Min(r => r.ReadingDate) > cutoff || g.Max(r => r.IntervalKwh) > MaxHourlyKwh)
                .Select(g => g.Key)
                .ToListAsync(ct);

            foreach (var accountId in accountIds)
            {
                await _db.MeterReadings
                    .Where(r => r.MeralcoAccountId == accountId)
                    .ExecuteDeleteAsync(ct);

                _logger.LogInformation(
                    "Rebuilding simulated readings for account {AccountId} with {Days} days of history.",
                    accountId, HistoryDays);
            }
        }
        finally
        {
            WriteLock.Release();
        }
    }

    // ---------- helpers ----------

    // Baseline at Manila midnight HistoryDays ago, then every hour up to now.
    private void SeedBaseline(MeralcoAccount account, DateTime now)
    {
        var baseline = new MeterReading
        {
            MeralcoAccountId = account.MeralcoAccountId,
            ReadingDate = now,
            SyncedAt = now,
            CumulativeKwh = 0m,
            IntervalKwh = 0m,
            EstimatedCost = 0m
        };
        _db.MeterReadings.Add(baseline);
    }

    private void AdvanceOneSimulatedHour(MeralcoAccount account, MeterReading previous, DateTime now)
    {
        var hourStart = previous.ReadingDate;
        var hourKwh = KwhForHour(account.MeralcoAccountId, hourStart);
        var readingDate = hourStart.AddHours(1);
        // IntervalKwh belongs to the day immediately before the reading timestamp.
        // Reset the demo meter when that interval enters a new Manila calendar month,
        // while retaining all older rows so historical reports remain available.
        var previousUsageMonth = ManilaTime.UsageDay(hourStart);
        var currentUsageMonth = ManilaTime.UsageDay(readingDate);
        var cumulativeBase = previousUsageMonth.Year != currentUsageMonth.Year
            || previousUsageMonth.Month != currentUsageMonth.Month
                ? 0m
                : previous.CumulativeKwh;
        var next = new MeterReading
        {
            MeralcoAccountId = account.MeralcoAccountId,
            ReadingDate = readingDate,
            SyncedAt = now,
            IntervalKwh = hourKwh,
            CumulativeKwh = cumulativeBase + hourKwh,
            EstimatedCost = hourKwh * account.RatePerKwh
        };
        _db.MeterReadings.Add(next);
    }

    private static DateTime StartOfHour(DateTime t) =>
        new(t.Ticks - t.Ticks % TimeSpan.TicksPerHour, t.Kind);

    // kWh for one full hour. The ±20% variation is seeded by account and hour, so an open
    // hour keeps the same rate across ticks and the total only ever moves forward.
    private static decimal KwhForHour(int accountId, DateTime hourStartUtc)
    {
        var local = ManilaTime.ToLocal(hourStartUtc);
        var kwh = HourlyKwh[local.Hour];

        if (local.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday)
        {
            kwh *= 1.15m; // more people at home on weekends
        }

        var seed = unchecked((int)(accountId * 1_000_003L + hourStartUtc.Ticks / TimeSpan.TicksPerHour));
        kwh *= new Random(seed).Next(80, 121) / 100m;
        return kwh * TestUsageMultiplier;
    }
}
