using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public class BillingSummaryService : ReportServiceBase, IBillingSummaryService
{
    public BillingSummaryService(ApplicationDbContext db, IHttpContextAccessor httpContextAccessor) : base(db, httpContextAccessor) { }

    public async Task<BillingSummaryViewModel> GetAsync(int? accountId, string? month)
    {
        var model = new BillingSummaryViewModel { MonthlyBudget = DefaultMonthlyBudget };

        var account = await GetAccountAsync(accountId);
        if (account == null) return model;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;
        model.RatePerKwh = account.RatePerKwh;

        var budget = account.MonthlyBudgetPesos ?? DefaultMonthlyBudget;
        model.MonthlyBudget = budget;

        // Total kWh per month for this account
        var monthly = await Db.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId)
            .GroupBy(r => new { r.ReadingDate.Year, r.ReadingDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Kwh = g.Sum(x => x.IntervalKwh) })
            .ToListAsync();
        if (monthly.Count == 0) return model;

        var ordered = monthly.OrderByDescending(x => x.Year).ThenByDescending(x => x.Month).ToList();

        model.AvailableMonths = ordered.Select(x => new MonthOption
        {
            Value = PeriodHelper.ToValue(x.Year, x.Month),
            Text = new DateTime(x.Year, x.Month, 1).ToString("MMMM yyyy")
        }).ToList();

        model.History = ordered.Select(x => new BillingHistoryRow
        {
            PeriodLabel = new DateTime(x.Year, x.Month, 1).ToString("MMMM yyyy"),
            TotalKwh = x.Kwh,
            TotalCost = x.Kwh * account.RatePerKwh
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
        if (readings.Count == 0) return model;

        var daysInMonth = DateTime.DaysInMonth(year, mon);

        model.SelectedMonth = PeriodHelper.ToValue(year, mon);
        model.MonthLabel = new DateTime(year, mon, 1).ToString("MMMM yyyy");
        model.PeriodStart = new DateTime(year, mon, 1);
        model.PeriodEnd = new DateTime(year, mon, daysInMonth);

        model.TotalKwh = readings.Sum(r => r.IntervalKwh);
        var daysWithReadings = readings.Select(r => r.ReadingDate.Date).Distinct().Count();
        model.AverageDailyKwh = daysWithReadings == 0 ? 0 : model.TotalKwh / daysWithReadings;
        model.TotalCost = model.TotalKwh * account.RatePerKwh;

        // Forecast: average daily use for the whole month
        model.ProjectedCost = model.AverageDailyKwh * daysInMonth * account.RatePerKwh;

        model.BudgetUsedPercent = Math.Round(model.TotalCost / budget * 100, 1);
        model.ProjectedPercent = Math.Round(model.ProjectedCost / budget * 100, 1);
        model.BudgetRemaining = budget - model.TotalCost;

        model.HasData = true;
        return model;
    }
}
