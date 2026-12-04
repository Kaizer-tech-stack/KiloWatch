using KiloWatch.Services;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

public class UsageController : Controller
{
    private readonly IDailyReportService _dailyReport;

    public UsageController(IDailyReportService dailyReport)
    {
        _dailyReport = dailyReport;
    }

    // Kaizer's existing page (appliance breakdown)
    public IActionResult Index()
    {
        ViewData["Title"] = "Real-Time Usage";

        return View();
    }

    // Daily consumption report
    public async Task<IActionResult> Daily(int? accountId, string? month)
    {
        ViewData["Title"] = "Daily Usage";
        var model = await _dailyReport.GetAsync(accountId, month);
        return View(model);
    }
}