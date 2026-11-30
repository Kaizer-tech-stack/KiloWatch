using KiloWatch.Models;
using KiloWatch.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Data;

/// <summary>
/// Development-only demo data: one demo user, two linked accounts, ~90 days of simulated readings, and the monthly summaries.
/// The demo password is NOT in the code: set it with  dotnet user-secrets set "Seed:DemoPassword" "..."  (see README).
/// If it is not set, seeding is skipped. Safe to run on every start; it does nothing once the demo user has accounts.
/// </summary>
public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider services, CancellationToken ct = default)
    {
        var config = services.GetRequiredService<IConfiguration>();
        var password = config["Seed:DemoPassword"];
        if (string.IsNullOrWhiteSpace(password)) return;

        var email = config["Seed:DemoEmail"] ?? "demo@kilowatch.local";

        var db = services.GetRequiredService<ApplicationDbContext>();
        var users = services.GetRequiredService<UserManager<ApplicationUser>>();
        var summaries = services.GetRequiredService<IMonthlySummaryService>();

        await db.Database.MigrateAsync(ct);

        var user = await users.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser { UserName = email, Email = email, EmailConfirmed = true, FullName = "Demo User" };
            var created = await users.CreateAsync(user, password);
            if (!created.Succeeded)
                throw new InvalidOperationException("Could not create demo user: " + string.Join("; ", created.Errors.Select(e => e.Description)));
        }

        if (await db.MeralcoAccounts.AnyAsync(a => a.UserId == user.Id, ct)) return;

        // Rates here are simulated placeholders for the demo, not official Meralco rates.
        var home = new MeralcoAccount { UserId = user.Id, AccountNumber = "1234567890", Label = "Main Home", RegisteredName = "Demo User", ServiceArea = "Quezon City", RatePerKwh = 12.50m };
        var apartment = new MeralcoAccount { UserId = user.Id, AccountNumber = "0987654321", Label = "Apartment", RegisteredName = "Demo User", ServiceArea = "Manila", RatePerKwh = 12.80m };
        db.MeralcoAccounts.AddRange(home, apartment);
        await db.SaveChangesAsync(ct);

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(8));   // Philippine time
        db.MeterReadings.AddRange(BuildReadings(home, today, startMeter: 15230.40m, baseKwh: 9m, spreadKwh: 6m, seed: 101));
        db.MeterReadings.AddRange(BuildReadings(apartment, today, startMeter: 8210.00m, baseKwh: 4m, spreadKwh: 4m, seed: 202));
        await db.SaveChangesAsync(ct);

        await summaries.RebuildAccountAsync(home.Id, ct);
        await summaries.RebuildAccountAsync(apartment.Id, ct);
    }

    /// <summary>One reading per day for the 90 days before today, with a small weekend bump. Seeded Random => same data every run.</summary>
    private static List<MeterReading> BuildReadings(MeralcoAccount account, DateOnly today, decimal startMeter, decimal baseKwh, decimal spreadKwh, int seed)
    {
        var rng = new Random(seed);
        var list = new List<MeterReading>();
        var meter = startMeter;

        for (var d = today.AddDays(-90); d < today; d = d.AddDays(1))
        {
            var weekend = d.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday ? 2m : 0m;
            if (list.Count > 0)
                meter += ConsumptionCalculator.Round2(baseKwh + weekend + (decimal)rng.NextDouble() * spreadKwh);

            list.Add(new MeterReading
            {
                MeralcoAccountId = account.Id,
                ReadingDate = d,
                CumulativeKwh = meter,
                RateApplied = account.RatePerKwh,
                SyncedAt = DateTime.UtcNow
            });
        }

        ConsumptionCalculator.ApplyChain(list);   // fills DailyKwh and EstimatedCost the same way the service does
        return list;
    }
}
