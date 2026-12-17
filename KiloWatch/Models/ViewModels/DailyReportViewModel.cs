namespace KiloWatch.Models.ViewModels
{
    public class DailyReportViewModel
    {
        public int? AccountId { get; set; }
        public string AccountLabel { get; set; } = string.Empty;
        public string SelectedView { get; set; } = "daily";
        public List<AccountOption> Accounts { get; set; } = new();
        public bool HasData { get; set; }
        public string SelectedMonth { get; set; } = string.Empty;
        public string MonthLabel { get; set; } = string.Empty;
        public List<MonthOption> AvailableMonths { get; set; } = new();
        public List<DailyReportRow> Rows { get; set; } = new();
        public BillingSummaryViewModel Billing { get; set; } = new();
        public decimal TotalKwh { get; set; }
        public decimal TotalCost { get; set; }
        public decimal AverageDailyKwh { get; set; }
        public DateTime? PeakDate { get; set; }
        public decimal PeakKwh { get; set; }
        public decimal HighUsageThreshold { get; set; }
        public int HighUsageDayCount { get; set; }
    }

    public class AccountOption
    {
        public int Id { get; set; }
        public string Label { get; set; } = string.Empty;
    }

    /// <summary>Model for the shared _AccountSwitcher partial (report pages).</summary>
    public record AccountSwitcherViewModel(
        List<AccountOption> Accounts, int? SelectedAccountId, string Controller, string Action,
        string? View = null);

    public class MonthOption
    {
        public string Value { get; set; } = string.Empty;
        public string Text { get; set; } = string.Empty;
    }

    public class DailyReportRow
    {
        public DateTime Date { get; set; }
        public decimal DailyKwh { get; set; }
        public decimal CumulativeKwh { get; set; }
        public decimal Cost { get; set; }
        public bool IsHighUsage { get; set; }
        public decimal PercentAboveAverage { get; set; }
        public bool IsToday { get; set; }
    }
}
