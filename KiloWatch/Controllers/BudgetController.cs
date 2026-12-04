using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

[Authorize]
public class BudgetController : Controller
{
    private readonly IBudgetAlertService _alerts;

    public BudgetController(IBudgetAlertService alerts)
    {
        _alerts = alerts;
    }

    [HttpGet]
    public async Task<IActionResult> Index(int? accountId)
    {
        ViewData["Title"] = "Budgets";
        var model = await _alerts.GetAsync(accountId);
        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Save(int? accountId, BudgetSettingsForm form)
    {
        if (!ModelState.IsValid)
        {
            TempData["BudgetError"] = string.Join(" ", ModelState.Values
                .SelectMany(v => v.Errors).Select(e => e.ErrorMessage));
            return RedirectToAction(nameof(Index), new { accountId });
        }

        await _alerts.SaveAsync(accountId, form);
        TempData["BudgetSaved"] = "Your limits have been saved.";
        return RedirectToAction(nameof(Index), new { accountId });
    }
}