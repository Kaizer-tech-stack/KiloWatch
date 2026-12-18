using KiloWatch.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

// Independent UI controller; does not modify the existing AccountController.
public class AccountCenterController : Controller
{
    private static readonly HashSet<string> Sections = new(StringComparer.OrdinalIgnoreCase)
    {
        "profile", "household", "electricity", "settings", "security", "notifications", "support"
    };

    [HttpGet]
    public IActionResult Index(string? section)
    {
        ViewData["Title"] = "Account Center";
        var selected = section != null && Sections.Contains(section)
            ? section.ToLowerInvariant()
            : "profile";
        return View("Index", selected);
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
