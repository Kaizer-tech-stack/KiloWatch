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
        var model = await _dailyReport.GetAsync(User.GetUserId(), accountId, month);
        return View(model);
    }
}
