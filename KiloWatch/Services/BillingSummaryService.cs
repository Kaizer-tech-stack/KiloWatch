using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class BillingSummaryService : ReportServiceBase, IBillingSummaryService
{
    public BillingSummaryService(ApplicationDbContext db) : base(db) { }

    public async Task<BillingSummaryViewModel> GetAsync(int userId, int? accountId, string? month)
    {
        var model = new BillingSummaryViewModel
        {
            MonthlyBudget = DefaultMonthlyBudget,
            Accounts = await GetAccountOptionsAsync(userId)
        };

        var account = await GetAccountAsync(userId, accountId);
        if (account == null) return model;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;
        model.RatePerKwh = account.RatePerKwh;

        var budget = account.MonthlyBudgetPesos ?? DefaultMonthlyBudget;
        model.MonthlyBudget = budget;

        // Total kWh per Manila month for this account, newest first
        var ordered = await GetMonthlyTotalsAsync(account.MeralcoAccountId);
        if (ordered.Count == 0) return model;

        model.AvailableMonths = ordered.Select(x => new MonthOption
        {
            Value = PeriodHelper.ToValue(x.Year, x.Month),
            Text = new DateTime(x.Year, x.Month, 1).ToString("MMMM yyyy")
        }).ToList();

        model.History = ordered.Select(x => new BillingHistoryRow
        {
            MonthValue = PeriodHelper.ToValue(x.Year, x.Month),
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
        model.DaysInPeriod = daysInMonth;

        // How much of the month the readings cover, in days (fractional while the month is in progress).
        var (monthStartUtc, _) = ManilaTime.MonthRangeUtc(year, mon);
        var lastReadingUtc = readings[^1].ReadingDate;
        model.ElapsedDays = Math.Clamp(
            (decimal)(lastReadingUtc - monthStartUtc).TotalDays, 0.01m, daysInMonth);

        model.TotalKwh = readings.Sum(r => r.IntervalKwh);
        model.AverageDailyKwh = model.TotalKwh / model.ElapsedDays;
        model.TotalCost = model.TotalKwh * account.RatePerKwh;

        // Forecast: keep using energy at the same daily rate until the end of the month
        model.ProjectedCost = model.AverageDailyKwh * daysInMonth * account.RatePerKwh;

        model.BudgetUsedPercent = Math.Round(model.TotalCost / budget * 100, 1);
        model.ProjectedPercent = Math.Round(model.ProjectedCost / budget * 100, 1);
        model.BudgetRemaining = budget - model.TotalCost;

        model.HasData = true;
        return model;
    }
}
