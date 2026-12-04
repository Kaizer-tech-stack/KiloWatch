using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public abstract class ReportServiceBase
{
    // Used when the account has no saved monthly budget.
    protected const decimal DefaultMonthlyBudget = 6000m;
    protected readonly ApplicationDbContext Db;
    protected ReportServiceBase(ApplicationDbContext db)
    {
        Db = db;
    }

    // The account in the URL, or the first account.
    protected async Task<MeralcoAccount?> GetAccountAsync(int? accountId)
    {
        var query = Db.MeralcoAccounts.AsQueryable();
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