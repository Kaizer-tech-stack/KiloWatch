using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public class MeralcoAccountService : IMeralcoAccountService
{
    private readonly ApplicationDbContext _db;

    public MeralcoAccountService(ApplicationDbContext db) => _db = db;

    public async Task<IReadOnlyList<MeralcoAccount>> GetAllAsync(string userId, CancellationToken ct = default) =>
        await _db.MeralcoAccounts.AsNoTracking()
            .Where(a => a.UserId == userId)
            .OrderBy(a => a.Label)
            .ToListAsync(ct);

    public Task<MeralcoAccount?> GetByIdAsync(int id, string userId, CancellationToken ct = default) =>
        _db.MeralcoAccounts.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == id && a.UserId == userId, ct);

    public async Task<Result<MeralcoAccount>> CreateAsync(string userId, MeralcoAccountFormViewModel input, CancellationToken ct = default)
    {
        var number = input.AccountNumber.Trim();

        if (await _db.MeralcoAccounts.AnyAsync(a => a.UserId == userId && a.AccountNumber == number, ct))
            return Result<MeralcoAccount>.Invalid("This account number is already linked to your profile.", nameof(input.AccountNumber));

        var account = new MeralcoAccount
        {
            UserId = userId,                       // always from the login session, never from the form
            AccountNumber = number,
            Label = input.Label.Trim(),
            RegisteredName = input.RegisteredName.Trim(),
            ServiceArea = string.IsNullOrWhiteSpace(input.ServiceArea) ? null : input.ServiceArea.Trim(),
            RatePerKwh = input.RatePerKwh
        };

        _db.MeralcoAccounts.Add(account);
        await _db.SaveChangesAsync(ct);
        return Result<MeralcoAccount>.Ok(account);
    }

    /// <summary>
    /// Edits label/name/area/rate. The CAN is deliberately not editable (it identifies the meter that the readings belong to).
    /// A new rate applies to readings saved from now on; existing readings keep the rate they were saved with.
    /// </summary>
    public async Task<Result<MeralcoAccount>> UpdateAsync(string userId, MeralcoAccountFormViewModel input, CancellationToken ct = default)
    {
        var account = await _db.MeralcoAccounts.FirstOrDefaultAsync(a => a.Id == input.Id && a.UserId == userId, ct);
        if (account is null) return Result<MeralcoAccount>.NotFound();

        account.Label = input.Label.Trim();
        account.RegisteredName = input.RegisteredName.Trim();
        account.ServiceArea = string.IsNullOrWhiteSpace(input.ServiceArea) ? null : input.ServiceArea.Trim();
        account.RatePerKwh = input.RatePerKwh;

        await _db.SaveChangesAsync(ct);
        return Result<MeralcoAccount>.Ok(account);
    }

    /// <summary>Deletes the account; the database cascades to its readings and monthly summaries.</summary>
    public async Task<Result> DeleteAsync(int id, string userId, CancellationToken ct = default)
    {
        var account = await _db.MeralcoAccounts.FirstOrDefaultAsync(a => a.Id == id && a.UserId == userId, ct);
        if (account is null) return Result.NotFound();

        _db.MeralcoAccounts.Remove(account);
        await _db.SaveChangesAsync(ct);
        return Result.Ok();
    }
}
