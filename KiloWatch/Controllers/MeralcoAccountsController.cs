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
            var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!int.TryParse(userIdClaim, out int userId))
            {
                return Unauthorized();
            }

            var cleanedCan = Regex.Replace(can ?? string.Empty, @"[\s\-]+", "");

            if (!Regex.IsMatch(cleanedCan, @"^\d{10}$"))
            {
                TempData["AccountError"] = "Please enter a valid 10-digit Meralco Account Number (CAN).";
                return RedirectToAction("Index", "Dashboard");
            }

            if (string.IsNullOrWhiteSpace(accountName))
            {
                TempData["AccountError"] = "Please enter a sample registered account name.";
                return RedirectToAction("Index", "Dashboard");
            }

            bool alreadyExists = await _context.MeralcoAccounts
                .AnyAsync(a => a.AccountNumber == cleanedCan);

            if (alreadyExists)
            {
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
                RegisteredName = "Demo Account",
                RatePerKwh = 11.50m
            };

            await _context.MeralcoAccounts.AddAsync(newAccount);
            await _context.SaveChangesAsync();

            TempData["AccountSuccess"] = "Demo Meralco account saved!";
            return RedirectToAction("Index", "Dashboard");
        }
    }
}