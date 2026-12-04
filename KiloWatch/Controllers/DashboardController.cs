<<<<<<< HEAD
using KiloWatch.Data;
using KiloWatch.Services;
using KiloWatch.Models.ViewModels;
=======

using Microsoft.AspNetCore.Authorization;
>>>>>>> feature/sprint-1
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers;

[Authorize]
public class DashboardController : Controller
{
    private readonly ApplicationDbContext _context;
    private readonly IMonthComparisonService _monthComparison;
    private readonly IBillingSummaryService _billing;

    public DashboardController(ApplicationDbContext context, IMonthComparisonService monthComparison, IBillingSummaryService billing)
    {
        _context = context;
        _monthComparison = monthComparison;
        _billing = billing;
    }

    public async Task<IActionResult> Index(int? accountId)
    {
        ViewData["Title"] = "Overview";

        // 1. Pick the account: the one in the URL, or the first one
        var account = accountId.HasValue
            ? await _context.MeralcoAccounts
                .FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await _context.MeralcoAccounts
                .OrderBy(a => a.MeralcoAccountId)
                .FirstOrDefaultAsync();

        var model = new DashboardViewModel();

        model.MonthComparison = await _monthComparison.GetAsync(accountId);
        model.Billing = await _billing.GetAsync(accountId, null);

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