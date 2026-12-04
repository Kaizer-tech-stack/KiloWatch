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
        var account = accountId.HasValue
            ? await _context.MeralcoAccounts
                .FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await _context.MeralcoAccounts
                .OrderBy(a => a.MeralcoAccountId)
                .FirstOrDefaultAsync();

        var model = new DashboardViewModel();

        // Load saved accounts for the current user so the view & dropdown have them
        if (userId > 0)
        {
            model.MeralcoAccounts = await _context.MeralcoAccounts
                .Where(a => a.UserId == userId)
                .OrderByDescending(a => a.MeralcoAccountId)
                .ToListAsync();
        }

        model.MonthComparison = await _monthComparison.GetAsync(accountId);
        model.Billing = await _billing.GetAsync(accountId, null);
        model.Alerts = await _alerts.GetAsync(accountId);

        if (account == null)
        {
            return View(model);
        }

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

        // 3. Get all readings in the same month as the newest reading
        var monthReadings = await _context.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId
                     && r.ReadingDate.Year == latest.ReadingDate.Year
                     && r.ReadingDate.Month == latest.ReadingDate.Month)
            .ToListAsync();

        // 4. Compute the three KPI values
        var totalKwh = monthReadings.Sum(r => r.DailyKwh);

        model.HasData = true;
        model.MonthlyKwh = totalKwh;
        model.LatestReadingKwh = latest.CumulativeKwh;
        model.AverageDailyKwh = monthReadings.Average(r => r.DailyKwh);
        model.EstimatedTotalCost = totalKwh * account.RatePerKwh;

        return View(model);
    }
}