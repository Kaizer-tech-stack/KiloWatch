using KiloWatch.Helpers;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace KiloWatch.Controllers;

[Authorize]
public class UsageController : Controller
{
    private readonly IDailyReportService _dailyReport;
    private readonly IBillingSummaryService _billing;

    public UsageController(IDailyReportService dailyReport, IBillingSummaryService billing)
    {
        _dailyReport = dailyReport;
        _billing = billing;
    }

    // Kaizer's existing page (appliance breakdown)
    public IActionResult Index()
    {
        ViewData["Title"] = "Real-Time Usage";

        return View();
    }

    // Daily consumption report
    public async Task<IActionResult> Daily(int? accountId, string? month, string? view)
    {
        ViewData["Title"] = "Consumption Report";
        var userId = User.GetUserId();
        var model = await _dailyReport.GetAsync(userId, accountId, month);
        model.SelectedView = string.Equals(view, "monthly", StringComparison.OrdinalIgnoreCase)
            ? "monthly"
            : "daily";

        if (model.AccountId.HasValue)
        {
            model.Billing = await _billing.GetAsync(userId, model.AccountId, model.SelectedMonth);
        }

        return View(model);
    }
}
