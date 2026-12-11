using KiloWatch.Data;
using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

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

        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        int.TryParse(userIdClaim, out int userId);

        // 1. Pick the account: the one in the URL, or the first one
        var accountQuery = _context.MeralcoAccounts.Where(a => a.UserId == userId);
        var account = accountId.HasValue
            ? await accountQuery.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await accountQuery.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();

        var model = new DashboardViewModel();

        // Load saved accounts for the current user so the view & dropdown have them
        if (userId > 0)
        {
            model.MeralcoAccounts = await _context.MeralcoAccounts
                .Where(a => a.UserId == userId)
                .OrderByDescending(a => a.MeralcoAccountId)
                .ToListAsync();
        }

        if (account == null)
        {
            return View(model);
        }

        var selectedAccountId = account.MeralcoAccountId;
        model.SelectedAccountId = selectedAccountId;

        model.MonthComparison = await _monthComparison.GetAsync(selectedAccountId);
        model.Billing = await _billing.GetAsync(selectedAccountId, null);
        model.Alerts = await _alerts.GetAsync(selectedAccountId);

        model.AccountLabel = account.AccountLabel;
        model.RatePerKwh = account.RatePerKwh;

        // 2. Find the newest reading of this account
        var latest = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId)
            .OrderByDescending(r => r.ReadingDate)
            .FirstOrDefaultAsync();

        if (latest == null)
        {
            return View(model);
        }

        model.LatestReadingDate = latest.ReadingDate;

        // 3. Get all readings in the same month as the newest reading
        var monthReadings = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId
                     && r.ReadingDate.Year == latest.ReadingDate.Year
                     && r.ReadingDate.Month == latest.ReadingDate.Month)
            .ToListAsync();

        // 4. Compute the three KPI values
        var totalKwh = monthReadings.Sum(r => r.IntervalKwh);

        model.HasData = true;
        model.MonthlyKwh = totalKwh;
        model.LatestReadingKwh = latest.CumulativeKwh;
        var daysWithReadings = monthReadings.Select(r => r.ReadingDate.Date).Distinct().Count();
        model.AverageDailyKwh = daysWithReadings == 0 ? 0 : totalKwh / daysWithReadings;
        model.EstimatedTotalCost = totalKwh * account.RatePerKwh;

        return View(model);
    }

    [HttpGet]
    public async Task<IActionResult> LiveData(int? accountId)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var accounts = _context.MeralcoAccounts.Where(a => a.UserId == userId);
        var account = accountId.HasValue
            ? await accounts.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await accounts.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();

        if (account == null)
        {
            return NoContent();
        }

        var latest = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId)
            .OrderByDescending(r => r.ReadingDate)
            .FirstOrDefaultAsync();

        if (latest == null)
        {
            return NoContent();
        }

        var billing = await _billing.GetAsync(account.MeralcoAccountId, null);
        var comparison = await _monthComparison.GetAsync(account.MeralcoAccountId);
        var alerts = await _alerts.GetAsync(account.MeralcoAccountId);
        var chartReadings = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId
                     && r.ReadingDate >= latest.ReadingDate.AddDays(-55))
            .ToListAsync();
        var latestDay = latest.ReadingDate.Date;
        var dailyLabels = Enumerable.Range(0, 7)
            .Select(offset => latestDay.AddDays(offset - 6)).ToList();
        var dailyCurrent = dailyLabels.Select(day => chartReadings
            .Where(r => r.ReadingDate.Date == day).Sum(r => r.IntervalKwh)).ToList();
        var dailyPrevious = Enumerable.Range(7, 7)
            .Select(offset => latestDay.AddDays(-offset))
            .Select(day => chartReadings.Where(r => r.ReadingDate.Date == day).Sum(r => r.IntervalKwh)).ToList();
        var weeklyCurrent = Enumerable.Range(0, 4).Reverse().Select(week => Enumerable.Range(0, 7)
            .Sum(day => chartReadings.Where(r => r.ReadingDate.Date == latestDay.AddDays(-(week * 7 + day))).Sum(r => r.IntervalKwh))).ToList();
        var weeklyPrevious = Enumerable.Range(4, 4).Reverse().Select(week => Enumerable.Range(0, 7)
            .Sum(day => chartReadings.Where(r => r.ReadingDate.Date == latestDay.AddDays(-(week * 7 + day))).Sum(r => r.IntervalKwh))).ToList();
        var latestReadingDateUtc = DateTime.SpecifyKind(latest.ReadingDate, DateTimeKind.Utc);

        return Json(new
        {
            accountId = account.MeralcoAccountId,
            latestReadingDate = latestReadingDateUtc,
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
            daily = new
            {
                labels = dailyLabels.Select(day => day.ToString("ddd")),
                current = dailyCurrent,
                previous = dailyPrevious,
                period = "Last 7 days",
                average = "Daily average"
            },
            weekly = new
            {
                labels = new[] { "Week 1", "Week 2", "Week 3", "Week 4" },
                current = weeklyCurrent,
                previous = weeklyPrevious,
                period = "Last 4 weeks",
                average = "Weekly average"
            },
            alerts = alerts.Alerts.Select(a => new { a.Level, a.Title, a.Message })
        });
    }
}
