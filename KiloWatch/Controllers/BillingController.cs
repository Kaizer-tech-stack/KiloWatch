using System.Text;
using KiloWatch.Helpers;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace KiloWatch.Controllers;

[Authorize]
public class BillingController : Controller
{
    private readonly IBillingSummaryService _billing;
    private readonly IDailyReportService _dailyReport;

    public BillingController(IBillingSummaryService billing, IDailyReportService dailyReport)
    {
        _billing = billing;
        _dailyReport = dailyReport;
    }

    public async Task<IActionResult> Index(int? accountId, string? month)
    {
        ViewData["Title"] = "Billing & Rates";
        var model = await _billing.GetAsync(User.GetUserId(), accountId, month);
        return View(model);
    }

    public async Task<IActionResult> ExportCsv(int? accountId, string? month)
    {
        var report = await _dailyReport.GetAsync(User.GetUserId(), accountId, month);
        if (!report.HasData) return NotFound();

        var sb = new StringBuilder();
        sb.AppendLine("Date,Daily kWh,Cumulative kWh,Estimated cost (PHP)");
        foreach (var r in report.Rows)
        {
            sb.AppendLine(FormattableString.Invariant(
                $"{r.Date:yyyy-MM-dd},{r.DailyKwh:F2},{r.CumulativeKwh:F2},{r.Cost:F2}"));
        }
        sb.AppendLine(FormattableString.Invariant($"Total,{report.TotalKwh:F2},,{report.TotalCost:F2}"));

        // BOM so Excel reads the file as UTF-8
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray();
        return File(bytes, "text/csv", $"kilowatch-{report.SelectedMonth}.csv");
    }
}
