using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers;

[Authorize]
public class DashboardController : Controller
{
    private readonly ApplicationDbContext _context;
    private readonly IMonthComparisonService _monthComparison;
    private readonly IBillingSummaryService _billing;
    private readonly IBudgetAlertService _alerts;

    public DashboardController(ApplicationDbContext context, IMonthComparisonService monthComparison,
        IBillingSummaryService billing, IBudgetAlertService alerts)
    {
        _context = context;
        _monthComparison = monthComparison;
        _billing = billing;
        _alerts = alerts;
    }

    public async Task<IActionResult> Index(int? accountId)
    {
        ViewData["Title"] = "Overview";
        var userId = User.GetUserId();

        var model = new DashboardViewModel();

        // Only THIS user's accounts — used for the dropdown and for picking the account
        model.MeralcoAccounts = await _context.MeralcoAccounts
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.MeralcoAccountId)
            .ToListAsync();

        // The account in the URL (only if it's theirs), or their first account
        var account = accountId.HasValue
            ? model.MeralcoAccounts.FirstOrDefault(a => a.MeralcoAccountId == accountId.Value)
            : model.MeralcoAccounts.OrderBy(a => a.MeralcoAccountId).FirstOrDefault();

        if (account == null) return View(model);

        var selectedAccountId = account.MeralcoAccountId;
        model.SelectedAccountId = selectedAccountId;
        model.AccountLabel = account.AccountLabel;
        model.RatePerKwh = account.RatePerKwh;

        // Pass the CHECKED id to the services, never the raw value from the URL
        model.MonthComparison = await _monthComparison.GetAsync(userId, selectedAccountId);
        model.Billing = await _billing.GetAsync(userId, selectedAccountId, null);
        model.Alerts = await _alerts.GetAsync(userId, selectedAccountId);

        var latest = await GetLatestReadingAsync(selectedAccountId);
        if (latest == null) return View(model);

        model.LatestReadingDate = latest.ReadingDate;
        model.LatestReadingKwh = latest.CumulativeKwh;

        // KPI cards use the same numbers as the bill overview (current Manila month)
        model.HasData = model.Billing.HasData;
        model.MonthlyKwh = model.Billing.TotalKwh;
        model.AverageDailyKwh = model.Billing.AverageDailyKwh;
        model.EstimatedTotalCost = model.Billing.TotalCost;

        (model.Daily, model.Weekly) = await BuildChartSeriesAsync(selectedAccountId, latest);

        return View(model);
    }

    [HttpGet]
    public async Task<IActionResult> LiveData(int? accountId)
    {
        var userId = User.GetUserId();
        if (userId <= 0) return Unauthorized();

        var accounts = _context.MeralcoAccounts.Where(a => a.UserId == userId);
        var account = accountId.HasValue
            ? await accounts.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await accounts.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();

        if (account == null) return NoContent();

        var latest = await GetLatestReadingAsync(account.MeralcoAccountId);
        if (latest == null) return NoContent();

        var billing = await _billing.GetAsync(userId, account.MeralcoAccountId, null);
        var comparison = await _monthComparison.GetAsync(userId, account.MeralcoAccountId);
        var alerts = await _alerts.GetAsync(userId, account.MeralcoAccountId);
        var (daily, weekly) = await BuildChartSeriesAsync(account.MeralcoAccountId, latest);

        return Json(new
        {
            accountId = account.MeralcoAccountId,
            latestReadingDate = DateTime.SpecifyKind(latest.ReadingDate, DateTimeKind.Utc),
            latestReadingToken = latest.ReadingDate.ToString("O"),
            latestCumulativeKwh = latest.CumulativeKwh,
            billing = new
            {
                billing.TotalKwh,
                billing.TotalCost,
                billing.RatePerKwh,
                billing.MonthlyBudget,
                billing.BudgetUsedPercent,
                billing.ProjectedPercent,
                billing.BudgetRemaining,
                billing.ProjectedCost,
                billing.AverageDailyKwh,
                billing.MonthLabel,
                periodText = $"{billing.PeriodStart:MMM dd} - {billing.PeriodEnd:MMM dd}"
            },
            comparison = new
            {
                comparison.HasData,
                comparison.CurrentLabel,
                comparison.PreviousLabel,
                comparison.Labels,
                comparison.Current,
                comparison.Previous
            },
            daily = new { daily.Labels, daily.Current, daily.Previous },
            weekly = new { weekly.Labels, weekly.Current, weekly.Previous },
            alerts = alerts.Alerts.Select(a => new { a.Level, a.Title, a.Message })
        });
    }

    private Task<MeterReading?> GetLatestReadingAsync(int accountId) =>
        _context.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId)
            .OrderByDescending(r => r.ReadingDate)
            .FirstOrDefaultAsync();

    // Daily: last 7 Manila days vs. the 7 days before.
    // Weekly: last 4 weeks vs. the 4 weeks before. Today counts as the last day.
    private async Task<(ChartSeries Daily, ChartSeries Weekly)> BuildChartSeriesAsync(int accountId, MeterReading latest)
    {
        var end = ManilaTime.UsageDay(latest.ReadingDate);
        var fromUtc = ManilaTime.DayStartUtc(end.AddDays(-55));
        var toUtc = ManilaTime.DayStartUtc(end.AddDays(1));

        var readings = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId
                     && r.ReadingDate > fromUtc
                     && r.ReadingDate <= toUtc)
            .Select(r => new { r.ReadingDate, r.IntervalKwh })
            .ToListAsync();

        var byDay = readings
            .GroupBy(r => ManilaTime.UsageDay(r.ReadingDate))
            .ToDictionary(g => g.Key, g => g.Sum(r => r.IntervalKwh));

        decimal KwhOn(DateTime day) => byDay.TryGetValue(day, out var kwh) ? kwh : 0m;

        decimal KwhBetween(DateTime from, DateTime to)
        {
            decimal total = 0;
            for (var day = from; day <= to; day = day.AddDays(1)) total += KwhOn(day);
            return total;
        }

        var daily = new ChartSeries();
        for (int i = 6; i >= 0; i--)
        {
            var day = end.AddDays(-i);
            daily.Labels.Add(day == ManilaTime.TodayLocal ? "Today" : day.ToString("ddd"));
            daily.Current.Add(KwhOn(day));
            daily.Previous.Add(KwhOn(day.AddDays(-7)));
        }

        var weekly = new ChartSeries();
        for (int w = 3; w >= 0; w--)
        {
            var weekEnd = end.AddDays(-7 * w);
            var weekStart = weekEnd.AddDays(-6);
            weekly.Labels.Add(weekStart.ToString("MMM d"));
            weekly.Current.Add(KwhBetween(weekStart, weekEnd));
            weekly.Previous.Add(KwhBetween(weekStart.AddDays(-28), weekEnd.AddDays(-28)));
        }

        return (daily, weekly);
    }
}
