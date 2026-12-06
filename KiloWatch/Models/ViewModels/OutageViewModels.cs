using System.Globalization;

namespace KiloWatch.Models.ViewModels
{
    public class OutageItemViewModel
    {
        public int Id { get; set; }
        public string Type { get; set; } = string.Empty;
        public string Title { get; set; } = string.Empty;
        public string AffectedArea { get; set; } = string.Empty;
        public string? Location { get; set; }
        public string Description { get; set; } = string.Empty;
        public string? Reference { get; set; }
        public string Status { get; set; } = string.Empty;
        public string DateText { get; set; } = string.Empty;
        public string TimeText { get; set; } = string.Empty;
        public string DurationText { get; set; } = string.Empty;
        public string? RestorationText { get; set; }

        public static OutageItemViewModel From(OutageEvent e, DateTime now)
        {
            var culture = CultureInfo.InvariantCulture;

            // A planned event whose window has passed is shown as completed.
            var status = e.Status;
            if (status == OutageStatuses.Scheduled && (e.EndsAt ?? e.StartsAt) < now)
                status = OutageStatuses.Completed;

            var timeText = e.StartsAt.ToString("h:mm tt", culture);
            if (e.EndsAt.HasValue)
                timeText += " – " + e.EndsAt.Value.ToString("h:mm tt", culture);

            var durationText = e.EndsAt.HasValue
                ? FormatDuration(e.EndsAt.Value - e.StartsAt)
                : (e.Status == OutageStatuses.Ongoing ? "In progress" : "—");

            return new OutageItemViewModel
            {
                Id = e.OutageEventId,
                Type = e.Type,
                Title = e.Title,
                AffectedArea = e.AffectedArea,
                Location = e.Location,
                Description = e.Description,
                Reference = e.ReferenceNumber,
                Status = status,
                DateText = e.StartsAt.ToString("MMMM d, yyyy", culture),
                TimeText = timeText,
                DurationText = durationText,
                RestorationText = e.EndsAt?.ToString("MMMM d, h:mm tt", culture)
            };
        }

        private static string FormatDuration(TimeSpan span)
        {
            var totalMinutes = (int)Math.Round(span.TotalMinutes);
            if (totalMinutes <= 0) return "—";

            var hours = totalMinutes / 60;
            var minutes = totalMinutes % 60;

            if (hours == 0) return $"{minutes} mins";

            var hourText = hours == 1 ? "1 hr" : $"{hours} hrs";
            return minutes == 0 ? hourText : $"{hourText} {minutes} mins";
        }
    }

    public class OutageIndexViewModel
    {
        public bool HasAccount { get; set; }
        public int AccountId { get; set; }
        public string AccountLabel { get; set; } = string.Empty;
        public string ServiceArea { get; set; } = string.Empty;
        public DateTime LastChecked { get; set; }

        public List<OutageItemViewModel> Active { get; set; } = new();
        public List<OutageItemViewModel> Upcoming { get; set; } = new();
        public List<OutageItemViewModel> History { get; set; } = new();

        public bool IsOutage => Active.Count > 0;
    }
}