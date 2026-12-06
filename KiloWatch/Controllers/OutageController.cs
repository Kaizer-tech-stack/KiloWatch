using System.Security.Claims;
using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers;

[Authorize]
public class OutageController : Controller
{
    private readonly ApplicationDbContext _context;

    public OutageController(ApplicationDbContext context)
    {
        _context = context;
    }

    // The UserId stored in the login cookie by AccountController
    private int? CurrentUserId =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public async Task<IActionResult> Index(int? accountId)
    {
        ViewData["Title"] = "Outage Advisories";

        var model = new OutageIndexViewModel();

        var userId = CurrentUserId;
        if (userId == null)
            return View(model);

        // Same rule as the Appliance page: the logged-in user's account
        // (the one in the URL if it belongs to them, otherwise their first one).
        var accounts = _context.MeralcoAccounts
            .AsNoTracking()
            .Where(a => a.UserId == userId.Value);

        var account = accountId.HasValue
            ? await accounts.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await accounts.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();

        // Times are kept in Philippine local time (UTC+8)
        var now = DateTime.UtcNow.AddHours(8);
        model.LastChecked = now;

        if (account == null)
            return View(model);

        var area = string.IsNullOrWhiteSpace(account.ServiceArea)
            ? OutageSampleData.DefaultArea
            : account.ServiceArea.Trim();

        model.HasAccount = true;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;
        model.ServiceArea = area;

        await OutageSampleData.EnsureForAreaAsync(_context, area, now);

        var events = await _context.OutageEvents
            .AsNoTracking()
            .Where(e => e.ServiceArea == area)
            .ToListAsync();

        bool IsActive(OutageEvent e) =>
            e.Status == OutageStatuses.Ongoing ||
            (e.Status == OutageStatuses.Scheduled
                && e.StartsAt <= now
                && e.EndsAt != null
                && e.EndsAt >= now);

        model.Active = events
            .Where(IsActive)
            .OrderBy(e => e.StartsAt)
            .Select(e => OutageItemViewModel.From(e, now))
            .ToList();

        model.Upcoming = events
            .Where(e => e.Status == OutageStatuses.Scheduled && e.StartsAt > now)
            .OrderBy(e => e.StartsAt)
            .Select(e => OutageItemViewModel.From(e, now))
            .ToList();

        model.History = events
            .Where(e => !IsActive(e) && e.StartsAt <= now)
            .OrderByDescending(e => e.StartsAt)
            .Select(e => OutageItemViewModel.From(e, now))
            .ToList();

        return View(model);
    }
}