using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace KiloWatch.Services;

public abstract class ReportServiceBase
{
    // Used when the account has no saved monthly budget.
    protected const decimal DefaultMonthlyBudget = 6000m;
    protected readonly ApplicationDbContext Db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    protected ReportServiceBase(ApplicationDbContext db, IHttpContextAccessor httpContextAccessor)
    {
        Db = db;
        _httpContextAccessor = httpContextAccessor;
    }

    // The account in the URL, or the first account.
    protected async Task<MeralcoAccount?> GetAccountAsync(int? accountId)
    {
        var userIdValue = _httpContextAccessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdValue, out var userId)) return null;
        var query = Db.MeralcoAccounts.Where(account => account.UserId == userId);
        return accountId.HasValue
            ? await query.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await query.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();
    }

    protected Task<MeterReading?> GetLatestReadingAsync(int accountId) =>
        Db.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId)
            .OrderByDescending(r => r.ReadingDate)
            .FirstOrDefaultAsync();

    protected Task<List<MeterReading>> GetMonthReadingsAsync(int accountId, int year, int month) =>
        Db.MeterReadings
            .Where(r => r.MeralcoAccountId == accountId
                     && r.ReadingDate.Year == year
                     && r.ReadingDate.Month == month)
            .OrderBy(r => r.ReadingDate)
            .ToListAsync();
}
