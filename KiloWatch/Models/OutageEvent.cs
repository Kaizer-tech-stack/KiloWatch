using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Models
{
    public static class OutageTypes
    {
        public const string Scheduled = "Scheduled";
        public const string Unscheduled = "Unscheduled";
    }

    public static class OutageStatuses
    {
        public const string Scheduled = "Scheduled";   // planned, not finished yet
        public const string Ongoing = "Ongoing";       // power is out right now
        public const string Restored = "Restored";     // unplanned outage, resolved
        public const string Completed = "Completed";   // planned maintenance, done
    }

    /// <summary>
    /// One power advisory (maintenance or interruption) for a service area.
    /// StartsAt / EndsAt are stored in Philippine local time (UTC+8).
    /// </summary>
    [Index(nameof(ServiceArea), nameof(StartsAt))]
    public class OutageEvent
    {
        [Key]
        public int OutageEventId { get; set; }

        /// <summary>Matches MeralcoAccount.ServiceArea.</summary>
        [Required, StringLength(120)]
        public string ServiceArea { get; set; } = string.Empty;

        [Required, StringLength(20)]
        public string Type { get; set; } = OutageTypes.Unscheduled;

        [Required, StringLength(120)]
        public string Title { get; set; } = string.Empty;

        [Required, StringLength(200)]
        public string AffectedArea { get; set; } = string.Empty;

        [StringLength(120)]
        public string? Location { get; set; }

        [Required, StringLength(300)]
        public string Description { get; set; } = string.Empty;

        [StringLength(30)]
        public string? ReferenceNumber { get; set; }

        public DateTime StartsAt { get; set; }

        /// <summary>Planned end, estimated restoration, or the actual end once resolved.</summary>
        public DateTime? EndsAt { get; set; }

        [Required, StringLength(20)]
        public string Status { get; set; } = OutageStatuses.Scheduled;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}