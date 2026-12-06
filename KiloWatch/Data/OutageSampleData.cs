using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Data
{
    /// <summary>
    /// There is no real utility feed in this project, so the first time a service area
    /// is opened it gets a small set of sample advisories (dates are relative to "now").
    /// A real deployment would replace this with data from the utility.
    /// </summary>
    public static class OutageSampleData
    {
        public const string DefaultArea = "Metro Manila";

        public static async Task EnsureForAreaAsync(ApplicationDbContext context, string area, DateTime now)
        {
            if (await context.OutageEvents.AnyAsync(e => e.ServiceArea == area))
                return;

            var year = now.Year;
            var today = now.Date;

            var events = new List<OutageEvent>
            {
                // ---- past incidents ----
                Resolved(area, OutageTypes.Unscheduled, "Tripped breaker",
                    $"{area} Feeder 14", "Local distribution line", "Localized tripped breaker",
                    today.AddDays(-12).AddHours(14).AddMinutes(20), TimeSpan.FromMinutes(42),
                    OutageStatuses.Restored, null),

                Resolved(area, OutageTypes.Scheduled, "Preventive maintenance",
                    $"{area} – Baritan and San Agustin", "Barangay distribution line", "Preventive maintenance",
                    today.AddDays(-37).AddHours(9), TimeSpan.FromMinutes(195),
                    OutageStatuses.Completed, $"WO-{year}-8814"),

                Resolved(area, OutageTypes.Unscheduled, "Storm grid isolation",
                    $"{area} – severe thunderstorm grid isolation", "Area substation", "Weather-related interruption",
                    today.AddDays(-66).AddHours(18).AddMinutes(5), TimeSpan.FromMinutes(70),
                    OutageStatuses.Restored, null),

                Resolved(area, OutageTypes.Scheduled, "Substation equipment upgrade",
                    $"{area} – substation equipment upgrade", "Area substation", "Equipment upgrade",
                    today.AddDays(-92).AddHours(10), TimeSpan.FromHours(4),
                    OutageStatuses.Completed, $"WO-{year}-8701"),

                // ---- upcoming maintenance ----
                new OutageEvent
                {
                    ServiceArea = area,
                    Type = OutageTypes.Scheduled,
                    Title = "Preventive transformer maintenance",
                    AffectedArea = $"{area} – Main Avenue feeder line",
                    Location = "Area substation",
                    Description = "Preventive transformer maintenance",
                    ReferenceNumber = $"WO-{year}-9042",
                    StartsAt = today.AddDays(3).AddHours(9),
                    EndsAt = today.AddDays(3).AddHours(14),
                    Status = OutageStatuses.Scheduled
                },
                new OutageEvent
                {
                    ServiceArea = area,
                    Type = OutageTypes.Scheduled,
                    Title = "Line reconstruction",
                    AffectedArea = $"{area} – Barangay Central and nearby streets",
                    Location = "Local distribution line",
                    Description = "Line reconstruction and equipment replacement",
                    ReferenceNumber = $"WO-{year}-9058",
                    StartsAt = today.AddDays(10).AddHours(23),
                    EndsAt = today.AddDays(11).AddHours(4),
                    Status = OutageStatuses.Scheduled
                }
            };

            context.OutageEvents.AddRange(events);
            await context.SaveChangesAsync();
        }

        private static OutageEvent Resolved(string area, string type, string title, string affected,
            string location, string description, DateTime start, TimeSpan duration,
            string status, string? reference) => new()
            {
                ServiceArea = area,
                Type = type,
                Title = title,
                AffectedArea = affected,
                Location = location,
                Description = description,
                ReferenceNumber = reference,
                StartsAt = start,
                EndsAt = start + duration,
                Status = status
            };
    }
}