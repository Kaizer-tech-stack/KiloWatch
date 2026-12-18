using KiloWatch.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;

namespace KiloWatch.Controllers;

// Independent UI controller; does not modify the existing AccountController.
public class AccountCenterController : Controller
{
    private static readonly HashSet<string> Sections = new(StringComparer.OrdinalIgnoreCase)
    {
        "profile", "electricity", "settings", "security", "notifications", "support"
    };
    private readonly ApplicationDbContext _db;
    private readonly PasswordHasher<User> _hasher = new();

    public AccountCenterController(ApplicationDbContext db) => _db = db;

    [HttpGet]
    [Authorize]
    public async Task<IActionResult> Index(string? section)
    {
        ViewData["Title"] = "Account Center";
        var selected = section != null && Sections.Contains(section)
            ? section.ToLowerInvariant()
            : "profile";
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.UserId == User.GetUserId());
        if (user == null) return Challenge();
        ViewBag.Profile = new AccountProfileViewModel
        {
            FullName = user.FullName,
            Email = user.Email
        };
        return View("Index", selected);
    }

    [Authorize, HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> SaveProfile(AccountProfileViewModel model)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.UserId == User.GetUserId());
        if (user == null) return Unauthorized();
        model.FullName = model.FullName?.Trim() ?? string.Empty;
        model.Email = model.Email?.Trim() ?? string.Empty;
        if (!ModelState.IsValid) return BadRequest("Check the profile fields and try again.");
        if (await _db.Users.AnyAsync(u => u.UserId != user.UserId && u.Email == model.Email))
            return Conflict("That email address is already in use.");
        user.FullName = model.FullName;
        user.Email = model.Email;
        await _db.SaveChangesAsync();

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email)
        };
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
        return Ok(new { user.FullName, user.Email });
    }

    [Authorize, HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> ChangePassword(string currentPassword, string newPassword, string confirmPassword)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.UserId == User.GetUserId());
        if (user == null) return Unauthorized();
        if (_hasher.VerifyHashedPassword(user, user.PasswordHash, currentPassword ?? "") == PasswordVerificationResult.Failed)
            return BadRequest("Current password is incorrect.");
        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 8 || newPassword.Length > 128)
            return BadRequest("New password must be 8 to 128 characters.");
        if (newPassword != confirmPassword) return BadRequest("The new passwords do not match.");
        user.PasswordHash = _hasher.HashPassword(user, newPassword);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Password changed successfully." });
    }

    [Authorize, HttpGet]
    public async Task<IActionResult> ExportData()
    {
        var id = User.GetUserId();
        var user = await _db.Users.AsNoTracking().Include(u => u.MeralcoAccounts)
            .ThenInclude(a => a.MeterReadings)
            .Include(u => u.MeralcoAccounts)
            .ThenInclude(a => a.MonthlySummaries)
            .FirstOrDefaultAsync(u => u.UserId == id);
        if (user == null) return NotFound();
        var payload = new
        {
            user.UserId, user.FullName, user.Email, user.CreatedAt,
            accounts = user.MeralcoAccounts.Select(a => new
            {
                a.AccountLabel, a.AccountNumber, a.RegisteredName, a.ServiceArea, a.RatePerKwh,
                readings = a.MeterReadings.Select(r => new { r.ReadingDate, r.IntervalKwh, r.CumulativeKwh, r.EstimatedCost }),
                summaries = a.MonthlySummaries.Select(s => new { s.BillingMonth, s.TotalKwh, s.AverageDailyKwh, s.EstimatedTotalCost })
            }),
            anomalyReports = await _db.AnomalyReports.AsNoTracking().Where(r => r.UserId == id)
                .Select(r => new { r.AffectedArea, r.IncidentType, r.Description, r.ObservedAt, r.CreatedAt }).ToListAsync()
        };
        return File(JsonSerializer.SerializeToUtf8Bytes(payload, new JsonSerializerOptions { WriteIndented = true }),
            "application/json", "kilowatch-account-data.json");
    }

    [Authorize, HttpPost, ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteAccount(string password)
    {
        var user = await _db.Users.Include(u => u.MeralcoAccounts)
            .FirstOrDefaultAsync(u => u.UserId == User.GetUserId());
        if (user == null) return Unauthorized();
        if (_hasher.VerifyHashedPassword(user, user.PasswordHash, password ?? "") == PasswordVerificationResult.Failed)
            return BadRequest("Password is incorrect.");
        _db.Users.Remove(user);
        await _db.SaveChangesAsync();
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Ok(new { redirectUrl = Url.Action("Index", "Home") });
    }

    [Authorize]
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction("Login", "Account");
    }
}
