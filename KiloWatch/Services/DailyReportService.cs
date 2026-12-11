using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public class DailyReportService : ReportServiceBase, IDailyReportService
{
    // A day is "high usage" when it is more than 25% above the month's average.
    private const decimal SpikeFactor = 1.25m;
    public DailyReportService(ApplicationDbContext db, IHttpContextAccessor httpContextAccessor) : base(db, httpContextAccessor) { }

    public async Task<DailyReportViewModel> GetAsync(int? accountId, string? month)
    {
        var model = new DailyReportViewModel();

        var account = await GetAccountAsync(accountId);
        if (account == null) return model;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;

        // Months that have readings, newest first

        var months = await Db.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId)
            .Select(r => new { r.ReadingDate.Year, r.ReadingDate.Month })
            .Distinct()
            .ToListAsync();
        var ordered = months.OrderByDescending(x => x.Year).ThenByDescending(x => x.Month).ToList();
        if (ordered.Count == 0) return model;

        model.AvailableMonths = ordered.Select(x => new MonthOption
        {
            Value = PeriodHelper.ToValue(x.Year, x.Month),
            Text = new DateTime(x.Year, x.Month, 1).ToString("MMMM yyyy")
        }).ToList();

        // Use the chosen month if it has data, otherwise the newest month
        int year = ordered[0].Year;
        int mon = ordered[0].Month;
        if (PeriodHelper.TryParse(month, out var pYear, out var pMonth)
            && ordered.Any(x => x.Year == pYear && x.Month == pMonth))
        {
            year = pYear;
            mon = pMonth;
        }

        var readings = await GetMonthReadingsAsync(account.MeralcoAccountId, year, mon);

        model.SelectedMonth = PeriodHelper.ToValue(year, mon);
        model.MonthLabel = new DateTime(year, mon, 1).ToString("MMMM yyyy");
        // Hourly meter snapshots are rolled up here so the existing page remains a daily report.
        model.Rows = readings
            .GroupBy(r => r.ReadingDate.Date)
            .Select(day => new DailyReportRow
            {
                Date = day.Key,
                DailyKwh = day.Sum(r => r.IntervalKwh),
                CumulativeKwh = day.OrderBy(r => r.ReadingDate).Last().CumulativeKwh,
                Cost = day.Sum(r => r.IntervalKwh) * account.RatePerKwh
            })
            .OrderBy(row => row.Date)
            .ToList();

        model.HasData = model.Rows.Count > 0;
        if (!model.HasData) return model;

        model.TotalKwh = model.Rows.Sum(r => r.DailyKwh);
        model.TotalCost = model.Rows.Sum(r => r.Cost);
        model.AverageDailyKwh = model.Rows.Average(r => r.DailyKwh);

        model.HighUsageThreshold = model.AverageDailyKwh * SpikeFactor;

        foreach (var row in model.Rows)
        {
            row.IsHighUsage = row.DailyKwh > model.HighUsageThreshold;
            row.PercentAboveAverage = model.AverageDailyKwh == 0
                ? 0
                : Math.Round((row.DailyKwh - model.AverageDailyKwh) / model.AverageDailyKwh * 100, 1);
        }

        model.HighUsageDayCount = model.Rows.Count(r => r.IsHighUsage);

        var peak = model.Rows.OrderByDescending(r => r.DailyKwh).First();
        model.PeakDate = peak.Date;
        model.PeakKwh = peak.DailyKwh;

        return model;
    }
}
