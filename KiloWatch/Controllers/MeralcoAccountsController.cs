using System.Security.Claims;
using System.Text.RegularExpressions;
using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers
{
    [Authorize]
    public class MeralcoAccountsController : Controller
    {
        private const int MinimumSampleRateCentavos = 1000;
        private const int MaximumSampleRateCentavos = 2000;
        private readonly ApplicationDbContext _context;
        private readonly IMeterFeed _meterFeed;
        private readonly ILogger<MeralcoAccountsController> _logger;

        public MeralcoAccountsController(ApplicationDbContext context, IMeterFeed meterFeed,
            ILogger<MeralcoAccountsController> logger)
        {
            _context = context;
            _meterFeed = meterFeed;
            _logger = logger;
        }

        // The account manager on the dashboard posts with fetch and asks for JSON,
        // so it can show the error or open the new account. A normal form post gets a redirect.
        private bool WantsJson =>
            Request.Headers.Accept.ToString().Contains("application/json", StringComparison.OrdinalIgnoreCase);

        private IActionResult AccountError(string message)
        {
            if (WantsJson) return BadRequest(new { error = message });

            TempData["AccountError"] = message;
            return RedirectToAction("Index", "Dashboard");
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> CreateDemoAccount(
            string can,
            string? label,
            string? accountName)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId))
            {
                return Unauthorized();
            }

            var cleanedCan = Regex.Replace(can ?? string.Empty, @"[\s\-]+", "");

            if (!Regex.IsMatch(cleanedCan, @"^\d{10}$"))
            {
                return AccountError("Please enter a valid 10-digit Meralco Account Number (CAN).");
            }

            if (string.IsNullOrWhiteSpace(accountName))
            {
                return AccountError("Please enter a sample registered account name.");
            }

            bool alreadyExists = await _context.MeralcoAccounts
                .AnyAsync(a => a.AccountNumber == cleanedCan);

            if (alreadyExists)
            {
                return AccountError("This Meralco Account Number is already registered.");
            }

            var newAccount = new MeralcoAccount
            {
                UserId = userId,
                AccountNumber = cleanedCan,
                AccountLabel = string.IsNullOrWhiteSpace(label)
                    ? "Sample Account"
                    : label.Trim(),
                ServiceArea = "Metro Manila",
                RegisteredName = accountName.Trim(),
                // Choose once when the sample account is created. The saved rate is then
                // used consistently by readings, reports, dashboard estimates, and bills.
                RatePerKwh = Random.Shared.Next(
                    MinimumSampleRateCentavos,
                    MaximumSampleRateCentavos + 1) / 100m
            };

            await _context.MeralcoAccounts.AddAsync(newAccount);
            await _context.SaveChangesAsync();

            // Give the new meter its simulated history right away, so charts aren't empty.
            // The account is already saved; if this step fails, the background feed creates
            // the history on its next tick, so don't turn it into an error for the user.
            try
            {
                await _meterFeed.SeedHistoryAsync(newAccount);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex,
                    "Could not create simulated readings for new account {AccountId}: {Reason}",
                    newAccount.MeralcoAccountId, ex.GetBaseException().Message);
            }

            if (WantsJson)
            {
                return Ok(new { id = newAccount.MeralcoAccountId, label = newAccount.AccountLabel });
            }

            TempData["AccountSuccess"] = "Demo Meralco account saved!";
            return RedirectToAction("Index", "Dashboard", new { accountId = newAccount.MeralcoAccountId });
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> RenameAccount(int id, string nickname)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId)) return Unauthorized();

            if (string.IsNullOrWhiteSpace(nickname))
                return BadRequest("Account label cannot be empty.");

            var account = await _context.MeralcoAccounts
                .FirstOrDefaultAsync(a => a.MeralcoAccountId == id && a.UserId == userId);

            if (account == null) return NotFound();

            account.AccountLabel = nickname.Trim();
            await _context.SaveChangesAsync();

            return Ok();
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> DeleteAccount(int id)
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId)) return Unauthorized();

            var account = await _context.MeralcoAccounts
                .FirstOrDefaultAsync(a => a.MeralcoAccountId == id && a.UserId == userId);

            if (account == null) return NotFound();

            _context.MeralcoAccounts.Remove(account);
            await _context.SaveChangesAsync();

            return Ok();
        }

        [HttpGet]
        public async Task<IActionResult> GetAccounts()
        {
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId))
                return Unauthorized();

            var accounts = await _context.MeralcoAccounts
                .Where(a => a.UserId == userId)
                .OrderByDescending(a => a.MeralcoAccountId)
                .Select(a => new
                {
                    id = a.MeralcoAccountId.ToString(),
                    dbId = a.MeralcoAccountId,
                    demoCAN = a.AccountNumber,
                    label = a.AccountLabel,
                    registeredName = a.RegisteredName,
                    serviceArea = a.ServiceArea,
                    ratePerKwh = a.RatePerKwh
                })
                .ToListAsync();

            return Ok(accounts);
        }
    }
}
