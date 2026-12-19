using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class DailyReportService : ReportServiceBase, IDailyReportService
{
    // A day is "high usage" when it is more than 25% above the month's average.
    private const decimal SpikeFactor = 1.25m;
    public DailyReportService(ApplicationDbContext db) : base(db) { }

    public async Task<DailyReportViewModel> GetAsync(int userId, int? accountId, string? month)
    {
        var model = new DailyReportViewModel
        {
            Accounts = await GetAccountOptionsAsync(userId)
        };

        var account = await GetAccountAsync(userId, accountId);
        if (account == null) return model;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;

        // Months that have readings, newest first
        var ordered = await GetMonthlyTotalsAsync(account.MeralcoAccountId);
        if (ordered.Count == 0) return model;

        model.AvailableMonths = ordered.Select(x => new MonthOption
        {
            Value = PeriodHelper.ToValue(x.Year, x.Month),
            Text = new DateTime(x.Year, x.Month, 1).ToString("MMMM dddd yyyy")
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
        model.MonthLabel = new DateTime(year, mon, 1).ToString("MMMM dddd yyyy");

        // Hourly readings are rolled up into Manila days.
        model.Rows = GroupByDay(readings)
            .Select(day => new DailyReportRow
            {
                Date = day.Date,
                DailyKwh = day.Kwh,
                CumulativeKwh = day.EndCumulativeKwh,
                Cost = day.Kwh * account.RatePerKwh,
                IsToday = day.Date == ManilaTime.TodayLocal
            })
            .ToList();

        model.HasData = model.Rows.Count > 0;
        if (!model.HasData) return model;

        model.TotalKwh = model.Rows.Sum(r => r.DailyKwh);
        model.TotalCost = model.Rows.Sum(r => r.Cost);

        // Today is still in progress, so it is left out of the average and the spike check
        // (unless it is the only day there is).
        var completeDays = model.Rows.Where(r => !r.IsToday).ToList();
        if (completeDays.Count == 0) completeDays = model.Rows;
        model.AverageDailyKwh = completeDays.Average(r => r.DailyKwh);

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
