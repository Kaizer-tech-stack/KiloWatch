using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

public class MeterReadingsController : AuthorizedControllerBase
{
    private readonly IMeterReadingService _readings;
    private readonly IMeralcoAccountService _accounts;

    public MeterReadingsController(IMeterReadingService readings, IMeralcoAccountService accounts)
    {
        _readings = readings;
        _accounts = accounts;
    }

    // GET /MeterReadings?accountId=3&from=2026-11-01&to=2026-11-30
    public async Task<IActionResult> Index(int accountId, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(accountId, UserId, ct);
        if (account is null) return NotFound();

        var readings = await _readings.GetForAccountAsync(accountId, UserId, from, to, ct);
        if (readings is null) return NotFound();

        return View(new MeterReadingListViewModel { Account = account, Readings = readings, From = from, To = to });
    }

    // GET /MeterReadings/Details/12
    public async Task<IActionResult> Details(int id, CancellationToken ct)
    {
        var reading = await _readings.GetByIdAsync(id, UserId, ct);
        return reading is null ? NotFound() : View(reading);
    }

    // GET /MeterReadings/Create?accountId=3
    public async Task<IActionResult> Create(int accountId, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(accountId, UserId, ct);
        if (account is null) return NotFound();

        return View(new MeterReadingFormViewModel { MeralcoAccountId = accountId, AccountLabel = account.Label });
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(MeterReadingFormViewModel input, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(input.MeralcoAccountId, UserId, ct);
        if (account is null) return NotFound();
        input.AccountLabel = account.Label;

        if (!ModelState.IsValid) return View(input);

        var result = await _readings.CreateAsync(UserId, input, ct);
        if (result.Succeeded)
        {
            TempData["Success"] = "Reading saved.";
            return RedirectToAction(nameof(Index), new { accountId = input.MeralcoAccountId });
        }
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        AddErrors(result);
        return View(input);
    }

    // GET /MeterReadings/Edit/12
    public async Task<IActionResult> Edit(int id, CancellationToken ct)
    {
        var reading = await _readings.GetByIdAsync(id, UserId, ct);
        return reading is null ? NotFound() : View(MeterReadingFormViewModel.FromEntity(reading));
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(int id, MeterReadingFormViewModel input, CancellationToken ct)
    {
        if (id != input.Id) return BadRequest();

        // Re-read the reading to get its real account (ignores any tampered MeralcoAccountId in the form).
        var existing = await _readings.GetByIdAsync(id, UserId, ct);
        if (existing is null) return NotFound();
        input.MeralcoAccountId = existing.MeralcoAccountId;
        input.AccountLabel = existing.MeralcoAccount.Label;

        if (!ModelState.IsValid) return View(input);

        var result = await _readings.UpdateAsync(UserId, input, ct);
        if (result.Succeeded)
        {
            TempData["Success"] = "Reading updated.";
            return RedirectToAction(nameof(Index), new { accountId = existing.MeralcoAccountId });
        }
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        AddErrors(result);
        return View(input);
    }

    // GET /MeterReadings/Delete/12
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var reading = await _readings.GetByIdAsync(id, UserId, ct);
        return reading is null ? NotFound() : View(reading);
    }

    [HttpPost, ActionName("Delete"), ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteConfirmed(int id, CancellationToken ct)
    {
        var existing = await _readings.GetByIdAsync(id, UserId, ct);
        if (existing is null) return NotFound();

        var result = await _readings.DeleteAsync(id, UserId, ct);
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        TempData["Success"] = "Reading deleted.";
        return RedirectToAction(nameof(Index), new { accountId = existing.MeralcoAccountId });
    }
}
