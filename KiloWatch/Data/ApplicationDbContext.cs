using KiloWatch.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options) { }

        public DbSet<MeralcoAccount> MeralcoAccounts => Set<MeralcoAccount>();
        public DbSet<MeterReading> MeterReadings => Set<MeterReading>();
        public DbSet<MonthlySummary> MonthlySummaries => Set<MonthlySummary>();

        protected override void OnModelCreating(ModelBuilder b)
        {
            base.OnModelCreating(b);   // required: configures the Identity tables

            b.Entity<MeralcoAccount>(e =>
            {
                e.Property(x => x.AccountNumber).HasMaxLength(10).IsUnicode(false).IsRequired();
                e.Property(x => x.Label).HasMaxLength(50).IsRequired();
                e.Property(x => x.RegisteredName).HasMaxLength(100).IsRequired();
                e.Property(x => x.ServiceArea).HasMaxLength(100);
                e.Property(x => x.RatePerKwh).HasColumnType("decimal(10,4)");

                // User 1 --- * MeralcoAccount (no collection needed on ApplicationUser)
                e.HasOne(x => x.User).WithMany()
                 .HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);

                // A user can't link the same CAN twice; also serves "all accounts of user X" lookups.
                e.HasIndex(x => new { x.UserId, x.AccountNumber }).IsUnique();

                e.ToTable(t =>
                {
                    t.HasCheckConstraint("CK_MeralcoAccounts_AccountNumber",
                        "[AccountNumber] LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'");
                    t.HasCheckConstraint("CK_MeralcoAccounts_Rate", "[RatePerKwh] > 0");
                });
            });

            b.Entity<MeterReading>(e =>
            {
                e.Property(x => x.ReadingDate).HasColumnType("date");
                e.Property(x => x.CumulativeKwh).HasColumnType("decimal(12,2)");
                e.Property(x => x.DailyKwh).HasColumnType("decimal(10,2)");
                e.Property(x => x.EstimatedCost).HasColumnType("decimal(12,2)");
                e.Property(x => x.RateApplied).HasColumnType("decimal(10,4)");

                e.HasOne(x => x.MeralcoAccount).WithMany(a => a.MeterReadings)
                 .HasForeignKey(x => x.MeralcoAccountId).OnDelete(DeleteBehavior.Cascade);

                // One reading per account per day; also the index for date-range lookups.
                e.HasIndex(x => new { x.MeralcoAccountId, x.ReadingDate }).IsUnique();

                e.ToTable(t => t.HasCheckConstraint("CK_MeterReadings_Cumulative", "[CumulativeKwh] >= 0"));
            });

            b.Entity<MonthlySummary>(e =>
            {
                e.Property(x => x.BillingMonth).HasColumnType("date");
                e.Property(x => x.PeriodStart).HasColumnType("date");
                e.Property(x => x.PeriodEnd).HasColumnType("date");
                e.Property(x => x.TotalKwh).HasColumnType("decimal(12,2)");
                e.Property(x => x.AverageDailyKwh).HasColumnType("decimal(10,2)");
                e.Property(x => x.EstimatedTotalCost).HasColumnType("decimal(12,2)");

                e.HasOne(x => x.MeralcoAccount).WithMany(a => a.MonthlySummaries)
                 .HasForeignKey(x => x.MeralcoAccountId).OnDelete(DeleteBehavior.Cascade);

                e.HasIndex(x => new { x.MeralcoAccountId, x.BillingMonth }).IsUnique();
            });
        }
    }
}