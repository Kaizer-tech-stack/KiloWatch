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
    private readonly IConsumptionExportService _consumptionExport;

    public UsageController(IDailyReportService dailyReport, IBillingSummaryService billing,
        IConsumptionExportService consumptionExport)
    {
        _dailyReport = dailyReport;
        _billing = billing;
        _consumptionExport = consumptionExport;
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

    [HttpGet]
    public async Task<IActionResult> Export(int? accountId, string? scope, string? month, int? year)
    {
        var normalizedScope = scope?.Trim().ToLowerInvariant();
        if (normalizedScope is not ("monthly" or "yearly")) return BadRequest();

        if (normalizedScope == "monthly" && !PeriodHelper.TryParse(month, out _, out _))
            return BadRequest("Choose a valid billing month.");

        if (normalizedScope == "yearly" && (!year.HasValue || year.Value < 2000 || year.Value > 2100))
            return BadRequest("Choose a valid report year.");

        var report = await _consumptionExport.GetAsync(
            User.GetUserId(), accountId, normalizedScope, month, year);
        if (report == null) return NotFound();

        return View("Export", report);
    }
}
