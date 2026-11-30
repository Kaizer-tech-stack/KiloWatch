using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

/// <summary>
/// Summaries are derived data, so "Create" means Generate and "Update" means Recalculate (both = Generate).
/// They are also refreshed automatically whenever readings change.
/// </summary>
public class MonthlySummariesController : AuthorizedControllerBase
{
    private readonly IMonthlySummaryService _summaries;
    private readonly IMeralcoAccountService _accounts;

    public MonthlySummariesController(IMonthlySummaryService summaries, IMeralcoAccountService accounts)
    {
        _summaries = summaries;
        _accounts = accounts;
    }

    // GET /MonthlySummaries?accountId=3
    public async Task<IActionResult> Index(int accountId, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(accountId, UserId, ct);
        if (account is null) return NotFound();

        var summaries = await _summaries.GetForAccountAsync(accountId, UserId, ct);
        if (summaries is null) return NotFound();

        return View(new MonthlySummaryListViewModel { Account = account, Summaries = summaries });
    }

    // GET /MonthlySummaries/Details/7  (the "End-of-Month Summary" card; model includes MeralcoAccount)
    public async Task<IActionResult> Details(int id, CancellationToken ct)
    {
        var summary = await _summaries.GetByIdAsync(id, UserId, ct);
        return summary is null ? NotFound() : View(summary);
    }

    // POST /MonthlySummaries/Generate  (accountId + any date within the month, e.g. from <input type="month"> or a date picker)
    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Generate(int accountId, DateOnly month, CancellationToken ct)
    {
        var result = await _summaries.GenerateAsync(accountId, UserId, month, ct);
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        if (!result.Succeeded)
        {
            TempData["Error"] = result.Message;
            return RedirectToAction(nameof(Index), new { accountId });
        }

        TempData["Success"] = "Summary generated.";
        return RedirectToAction(nameof(Details), new { id = result.Value!.Id });
    }

    // GET /MonthlySummaries/Delete/7
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var summary = await _summaries.GetByIdAsync(id, UserId, ct);
        return summary is null ? NotFound() : View(summary);
    }

    [HttpPost, ActionName("Delete"), ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteConfirmed(int id, CancellationToken ct)
    {
        var summary = await _summaries.GetByIdAsync(id, UserId, ct);
        if (summary is null) return NotFound();

        var result = await _summaries.DeleteAsync(id, UserId, ct);
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        TempData["Success"] = "Summary deleted. It will be rebuilt the next time readings change or you generate it again.";
        return RedirectToAction(nameof(Index), new { accountId = summary.MeralcoAccountId });
    }

    // GET /MonthlySummaries/ExportCsv?accountId=3
    public async Task<IActionResult> ExportCsv(int accountId, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(accountId, UserId, ct);
        if (account is null) return NotFound();

        var bytes = await _summaries.ExportCsvAsync(accountId, UserId, ct);
        if (bytes is null) return NotFound();

        return File(bytes, "text/csv", $"kilowatch-summary-{account.AccountNumber}.csv");   // CAN is digits only: safe in a filename
    }
}
