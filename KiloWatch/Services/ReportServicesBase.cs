using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public abstract class ReportServiceBase
{
    // Used when the account has no saved monthly budget.
    protected const decimal DefaultMonthlyBudget = 6000m;
    protected readonly ApplicationDbContext Db;
    protected ReportServiceBase(ApplicationDbContext db)
    {
        Db = db;
    }

    /// <summary>
    /// The requested account if it belongs to <paramref name="userId"/>, otherwise null.
    /// With no account id, the user's first account. Never returns another user's account.
    /// </summary>
    protected async Task<MeralcoAccount?> GetAccountAsync(int userId, int? accountId)
    {
        if (userId <= 0) return null;

        var query = Db.MeralcoAccounts.Where(a => a.UserId == userId);
        return accountId.HasValue
            ? await query.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await query.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();
    }

    /// <summary>The user's own accounts, for the account switcher on report pages.</summary>
    protected async Task<List<AccountOption>> GetAccountOptionsAsync(int userId) =>
        userId <= 0
            ? new List<AccountOption>()
            : await Db.MeralcoAccounts
                .Where(a => a.UserId == userId)
                .OrderBy(a => a.MeralcoAccountId)
                .Select(a => new AccountOption { Id = a.MeralcoAccountId, Label = a.AccountLabel })
                .ToListAsync();

    protected Task<MeterReading?> GetLatestReadingAsync(int accountId) =>
        Db.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId && r.IntervalKwh > 0)
            .OrderByDescending(r => r.ReadingDate)
            .FirstOrDefaultAsync();

    /// <summary>Readings whose usage falls in the given Manila calendar month.</summary>
    protected Task<List<MeterReading>> GetMonthReadingsAsync(int accountId, int year, int month)
    {
        var (from, to) = ManilaTime.MonthRangeUtc(year, month);
        return Db.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId
                     && r.IntervalKwh > 0
                     && r.ReadingDate > from
                     && r.ReadingDate <= to)
            .OrderBy(r => r.ReadingDate)
            .ToListAsync();
    }

    /// <summary>Total kWh per Manila calendar month, newest month first.</summary>
    protected async Task<List<MonthTotal>> GetMonthlyTotalsAsync(int accountId)
    {
        var readings = await Db.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId && r.IntervalKwh > 0)
            .Select(r => new { r.ReadingDate, r.IntervalKwh })
            .ToListAsync();

        return readings
            .GroupBy(r =>
            {
                var day = ManilaTime.UsageDay(r.ReadingDate);
                return (day.Year, day.Month);
            })
            .Select(g => new MonthTotal(g.Key.Year, g.Key.Month, g.Sum(r => r.IntervalKwh)))
            .OrderByDescending(m => m.Year)
            .ThenByDescending(m => m.Month)
            .ToList();
    }

    /// <summary>Usage per Manila day for the given readings, oldest first.</summary>
    protected static List<DayTotal> GroupByDay(IEnumerable<MeterReading> readings) =>
        readings
            .GroupBy(r => ManilaTime.UsageDay(r.ReadingDate))
            .Select(g => new DayTotal(
                g.Key,
                g.Sum(r => r.IntervalKwh),
                g.OrderBy(r => r.ReadingDate).Last().CumulativeKwh))
            .OrderBy(d => d.Date)
            .ToList();

    protected record MonthTotal(int Year, int Month, decimal Kwh);
    protected record DayTotal(DateTime Date, decimal Kwh, decimal EndCumulativeKwh);
}
