
using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers;

public class AccountController : Controller
{
    private readonly ApplicationDbContext _context;
    private readonly PasswordHasher<User> _passwordHasher = new();

    public AccountController(ApplicationDbContext context)
    {
        _context = context;
    }

    // --- REGISTER ---
    [HttpGet]
    public IActionResult Register() => View();

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Register(
        string? fullName, string? email, string? password, string? confirmPassword, bool agreeToTerms)
    {
        fullName = fullName?.Trim() ?? string.Empty;
        email = email?.Trim() ?? string.Empty;

        // Keep what the user typed (never the passwords) so they don't have to re-enter it.
        ViewBag.FullName = fullName;
        ViewBag.Email = email;

        // The browser checks these too, but a request can skip the browser, so check again here.
        string? error = null;
        if (fullName.Length == 0 || fullName.Length > 120)
            error = "Please enter your full name (up to 120 characters).";
        else if (email.Length == 0 || email.Length > 150 || !new EmailAddressAttribute().IsValid(email))
            error = "Please enter a valid email address.";
        else if (string.IsNullOrEmpty(password) || password.Length < 8)
            error = "Your password must be at least 8 characters.";
        else if (password != confirmPassword)
            error = "The passwords do not match.";
        else if (!agreeToTerms)
            error = "Please agree to the Terms and Conditions and Privacy Policy.";
        else if (await _context.Users.AnyAsync(u => u.Email == email))
            error = "An account with this email already exists.";

        if (error != null)
        {
            ViewBag.Error = error;
            return View();
        }

        var user = new User
        {
            FullName = fullName,
            Email = email,
            CreatedAt = DateTime.UtcNow
        };

        user.PasswordHash = _passwordHasher.HashPassword(user, password!);

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        TempData["AuthSuccess"] = "Your account has been created. Please sign in.";
        return RedirectToAction("Login");
    }

    // --- LOGIN ---
    [HttpGet]
    public IActionResult Login() => View();

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(string? email, string? password, bool rememberMe)
    {
        email = email?.Trim() ?? string.Empty;
        ViewBag.Email = email;

        if (email.Length == 0 || string.IsNullOrEmpty(password))
        {
            ViewBag.Error = "Please enter your email and password.";
            return View();
        }

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user == null)
        {
            ViewBag.Error = "Invalid email or password.";
            return View();
        }

        var result = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed)
        {
            ViewBag.Error = "Invalid email or password.";
            return View();
        }

        var claims = new List<Claim>
    {
        new Claim(ClaimTypes.NameIdentifier, user.UserId.ToString()),
        new Claim(ClaimTypes.Name, user.FullName),
        new Claim(ClaimTypes.Email, user.Email)
    };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);

        // Remember me: the cookie survives closing the browser for 7 days.
        // Otherwise: a browser-session cookie that uses the 60-minute sliding expiry from Program.cs.
        var authProperties = new AuthenticationProperties
        {
            IsPersistent = rememberMe,
            ExpiresUtc = rememberMe ? DateTimeOffset.UtcNow.AddDays(7) : null
        };

        // Pass authProperties here so IsPersistent and ExpiresUtc take effect
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            authProperties);

        return RedirectToAction("Index", "Dashboard");
    }

    // --- LOGOUT ---
    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction("Login");
    }
}

