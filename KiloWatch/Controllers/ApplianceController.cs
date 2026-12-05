using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace KiloWatch.Controllers;

[Authorize]
public class ApplianceController : Controller
{
    private readonly ApplicationDbContext _context;

    public ApplianceController(ApplicationDbContext context)
    {
        _context = context;
    }

    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    // Only accounts owned by the logged-in user.
    private async Task<MeralcoAccount?> GetAccountAsync(int? accountId)
    {
        if (CurrentUserId is not int userId) return null;

        var mine = _context.MeralcoAccounts.Where(a => a.UserId == userId);
        return accountId.HasValue
            ? await mine.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await mine.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();
    }

    // READ
    [HttpGet]
    public async Task<IActionResult> Index(int? accountId)
    {
        ViewData["Title"] = "Appliance Audit";

        var account = await GetAccountAsync(accountId);
        var model = new ApplianceIndexViewModel();

        if (account == null)
            return View(model);

        var appliances = await _context.Appliances
            .AsNoTracking()
            .Where(a => a.MeralcoAccountId == account.MeralcoAccountId)
            .OrderBy(a => a.Name)
            .ToListAsync();

        model.HasAccount = true;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;
        model.RatePerKwh = account.RatePerKwh;
        model.Appliances = appliances.Select(ApplianceDto.From).ToList();

        return View(model);
    }

    // CREATE
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(int accountId, [FromBody] ApplianceInputModel input)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var account = await GetAccountAsync(accountId);
        if (account == null)
            return NotFound();

        var appliance = new Appliance
        {
            MeralcoAccountId = account.MeralcoAccountId,
            Name = input.Name.Trim(),
            Category = input.Category,
            Watts = input.Watts,
            Quantity = input.Quantity,
            HoursPerDay = input.Hours
        };

        _context.Appliances.Add(appliance);
        await _context.SaveChangesAsync();

        return Ok(ApplianceDto.From(appliance));
    }

    // UPDATE
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Edit(int id, int accountId, [FromBody] ApplianceInputModel input)
    {
        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var account = await GetAccountAsync(accountId);
        if (account == null)
            return NotFound();

        var appliance = await _context.Appliances
            .FirstOrDefaultAsync(a => a.ApplianceId == id && a.MeralcoAccountId == account.MeralcoAccountId);

        if (appliance == null)
            return NotFound();

        appliance.Name = input.Name.Trim();
        appliance.Category = input.Category;
        appliance.Watts = input.Watts;
        appliance.Quantity = input.Quantity;
        appliance.HoursPerDay = input.Hours;

        await _context.SaveChangesAsync();

        return Ok(ApplianceDto.From(appliance));
    }

    // DELETE
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Delete(int id, int accountId)
    {
        var account = await GetAccountAsync(accountId);
        if (account == null)
            return NotFound();

        var appliance = await _context.Appliances
            .FirstOrDefaultAsync(a => a.ApplianceId == id && a.MeralcoAccountId == account.MeralcoAccountId);

        if (appliance == null)
            return NotFound();

        _context.Appliances.Remove(appliance);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}