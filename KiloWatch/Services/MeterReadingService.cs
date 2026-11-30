using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public class MeterReadingService : IMeterReadingService
{
    private readonly ApplicationDbContext _db;
    private readonly IMonthlySummaryService _summaries;
    private readonly TimeProvider _clock;

    public MeterReadingService(ApplicationDbContext db, IMonthlySummaryService summaries, TimeProvider clock)
    {
        _db = db;
        _summaries = summaries;
        _clock = clock;
    }

    // Philippine Standard Time is UTC+8 with no daylight saving.
    private DateOnly Today => DateOnly.FromDateTime(_clock.GetUtcNow().UtcDateTime.AddHours(8));

    public async Task<IReadOnlyList<MeterReading>?> GetForAccountAsync(
        int accountId, string userId, DateOnly? from = null, DateOnly? to = null, CancellationToken ct = default)
    {
        if (!await _db.MeralcoAccounts.AnyAsync(a => a.Id == accountId && a.UserId == userId, ct))
            return null;

        var query = _db.MeterReadings.AsNoTracking().Where(r => r.MeralcoAccountId == accountId);
        if (from.HasValue) query = query.Where(r => r.ReadingDate >= from.Value);
        if (to.HasValue) query = query.Where(r => r.ReadingDate <= to.Value);

        return await query.OrderByDescending(r => r.ReadingDate).ToListAsync(ct);
    }

    public Task<MeterReading?> GetByIdAsync(int id, string userId, CancellationToken ct = default) =>
        _db.MeterReadings.AsNoTracking()
            .Include(r => r.MeralcoAccount)
            .FirstOrDefaultAsync(r => r.Id == id && r.MeralcoAccount.UserId == userId, ct);

    public async Task<Result<MeterReading>> CreateAsync(string userId, MeterReadingFormViewModel input, CancellationToken ct = default)
    {
        var account = await _db.MeralcoAccounts.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == input.MeralcoAccountId && a.UserId == userId, ct);
        if (account is null) return Result<MeterReading>.NotFound();

        if (input.ReadingDate > Today)
            return Result<MeterReading>.Invalid("The reading date cannot be in the future.", nameof(input.ReadingDate));

        // One transaction: the reading, the re-derived neighbours and the monthly summaries commit together or not at all.
        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var chain = await LoadChainAsync(account.Id, ct);
        if (chain.Any(r => r.ReadingDate == input.ReadingDate))
            return Result<MeterReading>.Invalid("A reading for this date already exists. Edit that reading instead.", nameof(input.ReadingDate));

        var reading = new MeterReading
        {
            MeralcoAccountId = account.Id,
            ReadingDate = input.ReadingDate,
            CumulativeKwh = ConsumptionCalculator.Round2(input.CumulativeKwh),
            RateApplied = account.RatePerKwh,
            SyncedAt = DateTime.UtcNow
        };
        chain.Add(reading);

        var error = SortValidateAndApply(chain);
        if (error is not null) return Result<MeterReading>.Invalid(error, nameof(input.CumulativeKwh));

        _db.MeterReadings.Add(reading);
        await _db.SaveChangesAsync(ct);
        await _summaries.RebuildAccountAsync(account.Id, ct);
        await tx.CommitAsync(ct);

        return Result<MeterReading>.Ok(reading);
    }

    public async Task<Result<MeterReading>> UpdateAsync(string userId, MeterReadingFormViewModel input, CancellationToken ct = default)
    {
        var accountId = await OwnedAccountIdOfReadingAsync(input.Id, userId, ct);
        if (accountId is null) return Result<MeterReading>.NotFound();

        if (input.ReadingDate > Today)
            return Result<MeterReading>.Invalid("The reading date cannot be in the future.", nameof(input.ReadingDate));

        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var chain = await LoadChainAsync(accountId.Value, ct);
        var target = chain.FirstOrDefault(r => r.Id == input.Id);
        if (target is null) return Result<MeterReading>.NotFound();

        if (chain.Any(r => r.Id != target.Id && r.ReadingDate == input.ReadingDate))
            return Result<MeterReading>.Invalid("Another reading already uses this date.", nameof(input.ReadingDate));

        target.ReadingDate = input.ReadingDate;
        target.CumulativeKwh = ConsumptionCalculator.Round2(input.CumulativeKwh);
        target.SyncedAt = DateTime.UtcNow;

        var error = SortValidateAndApply(chain);
        if (error is not null) return Result<MeterReading>.Invalid(error, nameof(input.CumulativeKwh));

        await _db.SaveChangesAsync(ct);
        await _summaries.RebuildAccountAsync(accountId.Value, ct);
        await tx.CommitAsync(ct);

        return Result<MeterReading>.Ok(target);
    }

    public async Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default)
    {
        var accountId = await OwnedAccountIdOfReadingAsync(id, userId, ct);
        if (accountId is null) return Result.NotFound();

        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var chain = await LoadChainAsync(accountId.Value, ct);
        var target = chain.FirstOrDefault(r => r.Id == id);
        if (target is null) return Result.NotFound();

        chain.Remove(target);
        _db.MeterReadings.Remove(target);

        // Removing a reading never breaks ordering, but the next reading now spans a longer gap, so re-derive.
        ConsumptionCalculator.ApplyChain(chain);

        await _db.SaveChangesAsync(ct);
        await _summaries.RebuildAccountAsync(accountId.Value, ct);
        await tx.CommitAsync(ct);

        return Result.Ok();
    }

    // ---- helpers -------------------------------------------------------------------------------------------

    private async Task<int?> OwnedAccountIdOfReadingAsync(int readingId, string userId, CancellationToken ct) =>
        await _db.MeterReadings.AsNoTracking()
            .Where(r => r.Id == readingId && r.MeralcoAccount.UserId == userId)
            .Select(r => (int?)r.MeralcoAccountId)
            .FirstOrDefaultAsync(ct);

    /// <summary>All readings of the account, tracked, oldest first. Daily data is ~365 rows/year, so re-deriving the whole chain is cheap.</summary>
    private Task<List<MeterReading>> LoadChainAsync(int accountId, CancellationToken ct) =>
        _db.MeterReadings.Where(r => r.MeralcoAccountId == accountId).OrderBy(r => r.ReadingDate).ToListAsync(ct);

    /// <summary>Sorts the chain, validates it, and (only if valid) recomputes DailyKwh/EstimatedCost. Returns an error message or null.</summary>
    private static string? SortValidateAndApply(List<MeterReading> chain)
    {
        chain.Sort((a, b) => a.ReadingDate.CompareTo(b.ReadingDate));
        var error = ConsumptionCalculator.ValidateSequence(chain);
        if (error is null) ConsumptionCalculator.ApplyChain(chain);
        return error;
    }
}
