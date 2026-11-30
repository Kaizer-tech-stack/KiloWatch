using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

public class MeralcoAccountsController : AuthorizedControllerBase
{
    private readonly IMeralcoAccountService _accounts;

    public MeralcoAccountsController(IMeralcoAccountService accounts) => _accounts = accounts;

    // GET /MeralcoAccounts
    public async Task<IActionResult> Index(CancellationToken ct) =>
        View(await _accounts.GetAllAsync(UserId, ct));

    // GET /MeralcoAccounts/Details/5
    public async Task<IActionResult> Details(int id, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(id, UserId, ct);
        return account is null ? NotFound() : View(account);
    }

    // GET /MeralcoAccounts/Create
    public IActionResult Create() => View(new MeralcoAccountFormViewModel());

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(MeralcoAccountFormViewModel input, CancellationToken ct)
    {
        if (!ModelState.IsValid) return View(input);

        var result = await _accounts.CreateAsync(UserId, input, ct);
        if (result.Succeeded)
        {
            TempData["Success"] = "Account linked.";
            return RedirectToAction(nameof(Details), new { id = result.Value!.Id });
        }

        AddErrors(result);
        return View(input);
    }

    // GET /MeralcoAccounts/Edit/5
    public async Task<IActionResult> Edit(int id, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(id, UserId, ct);
        return account is null ? NotFound() : View(MeralcoAccountFormViewModel.FromEntity(account));
    }

    [HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(int id, MeralcoAccountFormViewModel input, CancellationToken ct)
    {
        if (id != input.Id) return BadRequest();

        // The CAN is shown read-only on the edit form (disabled inputs aren't posted) and is ignored by the service.
        ModelState.Remove(nameof(input.AccountNumber));
        if (!ModelState.IsValid) return View(input);

        var result = await _accounts.UpdateAsync(UserId, input, ct);
        if (result.Kind == ErrorKind.NotFound) return NotFound();
        if (result.Succeeded)
        {
            TempData["Success"] = "Account updated.";
            return RedirectToAction(nameof(Details), new { id });
        }

        AddErrors(result);
        return View(input);
    }

    // GET /MeralcoAccounts/Delete/5  (confirmation page; should warn that readings and summaries are deleted too)
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var account = await _accounts.GetByIdAsync(id, UserId, ct);
        return account is null ? NotFound() : View(account);
    }

    [HttpPost, ActionName("Delete"), ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteConfirmed(int id, CancellationToken ct)
    {
        var result = await _accounts.DeleteAsync(id, UserId, ct);
        if (result.Kind == ErrorKind.NotFound) return NotFound();

        TempData["Success"] = "Account and all of its readings were deleted.";
        return RedirectToAction(nameof(Index));
    }
}
