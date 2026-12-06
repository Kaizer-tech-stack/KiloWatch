using KiloWatch.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options) { }

        public DbSet<User> Users => Set<User>();
        public DbSet<MeralcoAccount> MeralcoAccounts => Set<MeralcoAccount>();
        public DbSet<MeterReading> MeterReadings => Set<MeterReading>();
        public DbSet<MonthlySummary> MonthlySummaries => Set<MonthlySummary>();
        public DbSet<Appliance> Appliances => Set<Appliance>();
        public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();
        public DbSet<OutageEvent> OutageEvents => Set<OutageEvent>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<User>()
                .HasIndex(u => u.Email)
                .IsUnique();

            modelBuilder.Entity<MeralcoAccount>()
                .HasIndex(a => a.AccountNumber)
                .IsUnique();
        }
    }
}