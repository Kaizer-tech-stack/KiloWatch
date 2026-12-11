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

    /// <summary>
    /// Deletes simulated readings that aren't this feed's hourly readings (history shorter
    /// than two days, or old whole-day rows), so they are regenerated with full hourly history.
    /// </summary>
    Task RebuildShortHistoriesAsync(CancellationToken ct = default);
}

public sealed class MeterFeed : IMeterFeed
{
    public const int HistoryDays = 60;

    // The busiest hour in HourlyKwh (0.75) × weekend (1.15) × +20% is about 1.04 kWh.
    private const decimal MaxHourlyKwh = 2m;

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

            Seed(account, DateTime.UtcNow);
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
                    Seed(account, now);
                }
                else
                {
                    AdvanceTo(account, latest, now);
                }
            }

            await _db.SaveChangesAsync(ct);
        }
        finally
        {
            WriteLock.Release();
        }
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
    private void Seed(MeralcoAccount account, DateTime now)
    {
        var startLocal = ManilaTime.ToLocal(now).Date.AddDays(-HistoryDays);
        var baseline = new MeterReading
        {
            MeralcoAccountId = account.MeralcoAccountId,
            ReadingDate = ManilaTime.DayStartUtc(startLocal),
            SyncedAt = now,
            CumulativeKwh = Random.Shared.Next(1_000, 10_001),
            IntervalKwh = 0m,
            EstimatedCost = 0m
        };

        _db.MeterReadings.Add(baseline);
        AdvanceTo(account, baseline, now);
    }

    private void AdvanceTo(MeralcoAccount account, MeterReading row, DateTime now)
    {
        // Guard: at most HistoryDays + 1 days of hours per call (a fresh history starts at midnight
        // HistoryDays ago, plus today so far); a longer gap continues on the next tick.
        for (var steps = 0; row.ReadingDate < now && steps <= (HistoryDays + 1) * 24; steps++)
        {
            var t = row.ReadingDate;
            var hourStart = StartOfHour(t);
            var hourEnd = hourStart.AddHours(1);
            var end = now < hourEnd ? now : hourEnd;

            var hourKwh = KwhForHour(account.MeralcoAccountId, hourStart);
            var usedThisHour = Math.Round(hourKwh * (decimal)(end - hourStart).TotalHours, 2);

            if (t != hourStart)
            {
                // Open hour: recompute this row's usage from the start of the hour up to `end`.
                var before = row.CumulativeKwh - row.IntervalKwh;
                row.IntervalKwh = usedThisHour;
                row.CumulativeKwh = before + usedThisHour;
                row.ReadingDate = end;
            }
            else
            {
                var next = new MeterReading
                {
                    MeralcoAccountId = account.MeralcoAccountId,
                    ReadingDate = end,
                    IntervalKwh = usedThisHour,
                    CumulativeKwh = row.CumulativeKwh + usedThisHour
                };
                _db.MeterReadings.Add(next);
                row = next;
            }

            row.EstimatedCost = Math.Round(row.IntervalKwh * account.RatePerKwh, 2);
            row.SyncedAt = now;
        }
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
        return kwh;
    }
}
