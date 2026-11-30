using KiloWatch.Models;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

// Every method takes the current user's id and only touches rows that user owns.
// "Not yours" and "doesn't exist" both come back as NotFound / null so ids can't be probed.

public interface IMeralcoAccountService
{
    Task<IReadOnlyList<MeralcoAccount>> GetAllAsync(string userId, CancellationToken ct = default);
    Task<MeralcoAccount?> GetByIdAsync(int id, string userId, CancellationToken ct = default);
    Task<Result<MeralcoAccount>> CreateAsync(string userId, MeralcoAccountFormViewModel input, CancellationToken ct = default);
    Task<Result<MeralcoAccount>> UpdateAsync(string userId, MeralcoAccountFormViewModel input, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default);
}

public interface IMeterReadingService
{
    /// <summary>Null when the account does not exist or is not the user's.</summary>
    Task<IReadOnlyList<MeterReading>?> GetForAccountAsync(int accountId, string userId, DateOnly? from = null, DateOnly? to = null, CancellationToken ct = default);
    Task<MeterReading?> GetByIdAsync(int id, string userId, CancellationToken ct = default);
    Task<Result<MeterReading>> CreateAsync(string userId, MeterReadingFormViewModel input, CancellationToken ct = default);
    Task<Result<MeterReading>> UpdateAsync(string userId, MeterReadingFormViewModel input, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default);
}

public interface IMonthlySummaryService
{
    Task<IReadOnlyList<MonthlySummary>?> GetForAccountAsync(int accountId, string userId, CancellationToken ct = default);
    Task<MonthlySummary?> GetByIdAsync(int id, string userId, CancellationToken ct = default);

    /// <summary>Create/refresh the summary for one month (any date in that month is accepted).</summary>
    Task<Result<MonthlySummary>> GenerateAsync(int accountId, string userId, DateOnly month, CancellationToken ct = default);
    Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default);

    /// <summary>CSV bytes of all summaries, or null if the account is not the user's.</summary>
    Task<byte[]?> ExportCsvAsync(int accountId, string userId, CancellationToken ct = default);

    /// <summary>
    /// Recomputes every monthly summary of an account from its readings (adds, updates, and removes months with no readings).
    /// No ownership check: callers must already have verified the account belongs to the user.
    /// </summary>
    Task RebuildAccountAsync(int accountId, CancellationToken ct = default);
}
