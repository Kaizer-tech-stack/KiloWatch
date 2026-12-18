
using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Services;
using Microsoft.AspNetCore.WebUtilities;
using System.Net;
using System.Security.Cryptography;
using System.Text;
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
    private readonly IEmailService _emailService;
    private readonly IWebHostEnvironment _environment;
    private readonly ILogger<AccountController> _logger;

    // How long a reset link stays valid, and how often one email address can ask for a new one.
    private static readonly TimeSpan ResetLinkLifetime = TimeSpan.FromMinutes(30);
    private static readonly TimeSpan ResetRequestCooldown = TimeSpan.FromMinutes(1);

    // Same message whether or not the email exists, so nobody can use this page
    // to find out who has a KiloWatch account.
    private const string ForgotPasswordSentMessage =
        "If an account exists for that email, we sent a link to reset your password. It expires in 30 minutes.";

    public AccountController(ApplicationDbContext context, IEmailService emailService,
        IWebHostEnvironment environment, ILogger<AccountController> logger)
    {
        _context = context;
        _emailService = emailService;
        _environment = environment;
        _logger = logger;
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

    // --- FORGOT PASSWORD ---
    [HttpGet]
    public IActionResult ForgotPassword() => View();

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> ForgotPassword(string? email)
    {
        email = email?.Trim() ?? string.Empty;
        ViewBag.Email = email;

        if (email.Length == 0 || email.Length > 150 || !new EmailAddressAttribute().IsValid(email))
        {
            ViewBag.Error = "Please enter a valid email address.";
            return View();
        }

        var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
        if (user != null)
        {
            var now = DateTime.UtcNow;
            var openTokens = await _context.PasswordResetTokens
                .Where(t => t.UserId == user.UserId && t.UsedAt == null && t.ExpiresAt > now)
                .ToListAsync();

            // Ignore rapid repeat clicks so the inbox is not spammed.
            if (!openTokens.Any(t => t.CreatedAt > now - ResetRequestCooldown))
            {
                // Only the newest link should work.
                foreach (var old in openTokens) old.UsedAt = now;

                var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
                _context.PasswordResetTokens.Add(new PasswordResetToken
                {
                    UserId = user.UserId,
                    TokenHash = HashToken(token),
                    CreatedAt = now,
                    ExpiresAt = now.Add(ResetLinkLifetime)
                });
                await _context.SaveChangesAsync();

                var resetLink = Url.Action("ResetPassword", "Account", new { token }, Request.Scheme)!;
                await SendResetEmailAsync(user, resetLink);
            }
        }

        TempData["AuthSuccess"] = ForgotPasswordSentMessage;
        return RedirectToAction(nameof(ForgotPassword));
    }

    private async Task SendResetEmailAsync(User user, string resetLink)
    {
        if (!_emailService.IsConfigured)
        {
            // No email account set up yet: log the link, and on a developer machine
            // also show it on the page so the flow can still be tested.
            _logger.LogWarning("Password reset link for {Email}: {Link}", user.Email, resetLink);
            if (_environment.IsDevelopment()) TempData["DevResetLink"] = resetLink;
            return;
        }

        var safeName = WebUtility.HtmlEncode(user.FullName);
        var safeLink = WebUtility.HtmlEncode(resetLink);
        var body = $"""
            <div style="font-family:Arial,sans-serif;color:#1F2937;max-width:520px">
              <h2 style="color:#FF6B00;margin-bottom:8px">Reset your KiloWatch password</h2>
              <p>Hi {safeName},</p>
              <p>We received a request to reset the password for your KiloWatch account.
                 Click the button below to choose a new one. This link expires in 30 minutes and can only be used once.</p>
              <p style="margin:28px 0">
                <a href="{safeLink}" style="background:#FF6B00;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Reset password</a>
              </p>
              <p style="font-size:13px;color:#6B7280">If the button does not work, copy this link into your browser:<br>{safeLink}</p>
              <p style="font-size:13px;color:#6B7280">If you did not ask for this, you can ignore this email. Your password will not change.</p>
            </div>
            """;

        try
        {
            await _emailService.SendAsync(user.Email, "Reset your KiloWatch password", body);
        }
        catch (Exception ex)
        {
            // Do not reveal the failure to the visitor (that would leak that the account exists).
            _logger.LogError(ex, "Could not send the password reset email to {Email}", user.Email);
        }
    }

    // --- RESET PASSWORD ---
    [HttpGet]
    public async Task<IActionResult> ResetPassword(string? token)
    {
        if (await FindValidTokenAsync(token) == null)
        {
            ViewBag.InvalidLink = true;
            return View();
        }

        ViewBag.Token = token;
        return View();
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> ResetPassword(string? token, string? password, string? confirmPassword)
    {
        var resetToken = await FindValidTokenAsync(token);
        if (resetToken == null)
        {
            ViewBag.InvalidLink = true;
            return View();
        }

        ViewBag.Token = token;

        if (string.IsNullOrEmpty(password) || password.Length < 8)
        {
            ViewBag.Error = "Your new password must be at least 8 characters.";
            return View();
        }
        if (password != confirmPassword)
        {
            ViewBag.Error = "The passwords do not match.";
            return View();
        }

        var user = resetToken.User;
        user.PasswordHash = _passwordHasher.HashPassword(user, password);

        // Use up this link and any other open links for the same account.
        var now = DateTime.UtcNow;
        var openTokens = await _context.PasswordResetTokens
            .Where(t => t.UserId == user.UserId && t.UsedAt == null)
            .ToListAsync();
        foreach (var t in openTokens) t.UsedAt = now;

        await _context.SaveChangesAsync();

        TempData["AuthSuccess"] = "Your password has been reset. You can now sign in with your new password.";
        return RedirectToAction(nameof(Login));
    }

    private async Task<PasswordResetToken?> FindValidTokenAsync(string? token)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 100) return null;

        var hash = HashToken(token);
        var now = DateTime.UtcNow;
        return await _context.PasswordResetTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash && t.UsedAt == null && t.ExpiresAt > now);
    }

    private static string HashToken(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
