using System.Security.Claims;
using System.Text.RegularExpressions;
using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Controllers
{
    [Authorize]
    public class MeralcoAccountsController : Controller
    {
        private readonly ApplicationDbContext _context;

        public MeralcoAccountsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> CreateDemoAccount(
            string can,
            string? label,
            string? accountName)
        {
            var wantsJson = Request.Headers.Accept.ToString().Contains("application/json", StringComparison.OrdinalIgnoreCase);
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId))
            {
                return Unauthorized();
            }

            var cleanedCan = Regex.Replace(can ?? string.Empty, @"[\s\-]+", "");

            if (!Regex.IsMatch(cleanedCan, @"^\d{10}$"))
            {
                if (wantsJson) return BadRequest(new { success = false, message = "Please enter a valid 10-digit Meralco Account Number (CAN)." });
                TempData["AccountError"] = "Please enter a valid 10-digit Meralco Account Number (CAN).";
                return RedirectToAction("Index", "Dashboard");
            }

            if (string.IsNullOrWhiteSpace(accountName))
            {
                if (wantsJson) return BadRequest(new { success = false, message = "Please enter a sample registered account name." });
                TempData["AccountError"] = "Please enter a sample registered account name.";
                return RedirectToAction("Index", "Dashboard");
            }

            bool alreadyExists = await _context.MeralcoAccounts
                .AnyAsync(a => a.AccountNumber == cleanedCan);

            if (alreadyExists)
            {
                if (wantsJson) return Conflict(new { success = false, message = "This Meralco Account Number is already registered." });
                TempData["AccountError"] = "This Meralco Account Number is already registered.";
                return RedirectToAction("Index", "Dashboard");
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
                RatePerKwh = 20.55m
            };

            var now = DateTime.UtcNow;
            newAccount.MeterReadings.Add(new MeterReading
            {
                ReadingDate = now,
                SyncedAt = now,
                CumulativeKwh = 0m,
                IntervalKwh = 0m,
                EstimatedCost = 0m
            });

            await _context.MeralcoAccounts.AddAsync(newAccount);
            await _context.SaveChangesAsync();

            if (wantsJson) return Json(new { success = true, accountId = newAccount.MeralcoAccountId, label = newAccount.AccountLabel });

            TempData["AccountSuccess"] = "Demo Meralco account saved!";
            return RedirectToAction("Index", "Dashboard");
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
