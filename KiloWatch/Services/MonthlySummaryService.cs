using System.Globalization;
using System.Text;
using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public class MonthlySummaryService : IMonthlySummaryService
{
    private readonly ApplicationDbContext _db;

    public MonthlySummaryService(ApplicationDbContext db) => _db = db;

    public async Task<IReadOnlyList<MonthlySummary>?> GetForAccountAsync(int accountId, string userId, CancellationToken ct = default)
    {
        if (!await _db.MeralcoAccounts.AnyAsync(a => a.Id == accountId && a.UserId == userId, ct))
            return null;

        return await _db.MonthlySummaries.AsNoTracking()
            .Where(s => s.MeralcoAccountId == accountId)
            .OrderByDescending(s => s.BillingMonth)
            .ToListAsync(ct);
    }

    public Task<MonthlySummary?> GetByIdAsync(int id, string userId, CancellationToken ct = default) =>
        _db.MonthlySummaries.AsNoTracking()
            .Include(s => s.MeralcoAccount)
            .FirstOrDefaultAsync(s => s.Id == id && s.MeralcoAccount.UserId == userId, ct);

    public async Task<Result<MonthlySummary>> GenerateAsync(int accountId, string userId, DateOnly month, CancellationToken ct = default)
    {
        if (!await _db.MeralcoAccounts.AnyAsync(a => a.Id == accountId && a.UserId == userId, ct))
            return Result<MonthlySummary>.NotFound();

        var firstOfMonth = new DateOnly(month.Year, month.Month, 1);
        await RebuildAccountAsync(accountId, ct);

        var summary = await _db.MonthlySummaries.AsNoTracking()
            .FirstOrDefaultAsync(s => s.MeralcoAccountId == accountId && s.BillingMonth == firstOfMonth, ct);

        return summary is null
            ? Result<MonthlySummary>.Invalid("There are no meter readings for that month yet.", nameof(month))
            : Result<MonthlySummary>.Ok(summary);
    }

    public async Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default)
    {
        var summary = await _db.MonthlySummaries
            .FirstOrDefaultAsync(s => s.Id == id && s.MeralcoAccount.UserId == userId, ct);
        if (summary is null) return Result.NotFound();

        _db.MonthlySummaries.Remove(summary);
        await _db.SaveChangesAsync(ct);
        return Result.Ok();
    }

    public async Task RebuildAccountAsync(int accountId, CancellationToken ct = default)
    {
        var readings = await _db.MeterReadings.AsNoTracking()
            .Where(r => r.MeralcoAccountId == accountId)
            .OrderBy(r => r.ReadingDate)
            .ToListAsync(ct);

        var existing = await _db.MonthlySummaries
            .Where(s => s.MeralcoAccountId == accountId)
            .ToListAsync(ct);

        var monthsWithData = new HashSet<DateOnly>();
        MeterReading? baseline = null;   // last reading of the previous month that had readings

        foreach (var group in readings.GroupBy(r => new DateOnly(r.ReadingDate.Year, r.ReadingDate.Month, 1)))
        {
            var monthReadings = group.ToList();   // already date-ordered
            var totals = ConsumptionCalculator.ComputeMonth(baseline, monthReadings)!.Value;

            var row = existing.FirstOrDefault(s => s.BillingMonth == group.Key);
            if (row is null)
            {
                row = new MonthlySummary { MeralcoAccountId = accountId, BillingMonth = group.Key };
                _db.MonthlySummaries.Add(row);
            }

            row.PeriodStart = totals.PeriodStart;
            row.PeriodEnd = totals.PeriodEnd;
            row.TotalKwh = totals.TotalKwh;
            row.AverageDailyKwh = totals.AverageDailyKwh;
            row.EstimatedTotalCost = totals.EstimatedTotalCost;
            row.GeneratedAt = DateTime.UtcNow;

            monthsWithData.Add(group.Key);
            baseline = monthReadings[^1];
        }

        // Months whose readings were all deleted no longer have a summary.
        _db.MonthlySummaries.RemoveRange(existing.Where(s => !monthsWithData.Contains(s.BillingMonth)));

        await _db.SaveChangesAsync(ct);
    }

    public async Task<byte[]?> ExportCsvAsync(int accountId, string userId, CancellationToken ct = default)
    {
        var summaries = await GetForAccountAsync(accountId, userId, ct);
        if (summaries is null) return null;

        var inv = CultureInfo.InvariantCulture;
        var sb = new StringBuilder("BillingMonth,PeriodStart,PeriodEnd,TotalKwh,AverageDailyKwh,EstimatedTotalCostPhp\r\n");

        // Only dates and numbers are exported, so there is no user-typed text that could become a spreadsheet formula.
        foreach (var s in summaries.OrderBy(s => s.BillingMonth))
        {
            sb.Append(s.BillingMonth.ToString("yyyy-MM", inv)).Append(',')
              .Append(s.PeriodStart.ToString("yyyy-MM-dd", inv)).Append(',')
              .Append(s.PeriodEnd.ToString("yyyy-MM-dd", inv)).Append(',')
              .Append(s.TotalKwh.ToString("F2", inv)).Append(',')
              .Append(s.AverageDailyKwh.ToString("F2", inv)).Append(',')
              .Append(s.EstimatedTotalCost.ToString("F2", inv)).Append("\r\n");
        }

        return Encoding.UTF8.GetBytes(sb.ToString());
    }
}
