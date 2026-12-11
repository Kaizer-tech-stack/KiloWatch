namespace KiloWatch.Models.ViewModels
{
    public class DashboardViewModel
    {
        public string AccountLabel { get; set; } = string.Empty;
        public bool HasData { get; set; }
        public decimal LatestReadingKwh { get; set; }
        public decimal AverageDailyKwh { get; set; }
        public decimal EstimatedTotalCost { get; set; }
        public decimal RatePerKwh { get; set; }
        public decimal MonthlyKwh { get; set; }

        /// <summary>Newest reading time in UTC.</summary>
        public DateTime? LatestReadingDate { get; set; }

        public int? SelectedAccountId { get; set; }
        public MonthComparisonViewModel MonthComparison { get; set; } = new();
        public BillingSummaryViewModel Billing { get; set; } = new();
        public List<MeralcoAccount> MeralcoAccounts { get; set; } = new();
        public BudgetAlertViewModel Alerts { get; set; } = new();

        /// <summary>Last 7 days vs. the 7 days before (from the database).</summary>
        public ChartSeries Daily { get; set; } = new();

        /// <summary>Last 4 weeks vs. the 4 weeks before (from the database).</summary>
        public ChartSeries Weekly { get; set; } = new();
    }

    public class ChartSeries
    {
        public List<string> Labels { get; set; } = new();
        public List<decimal> Current { get; set; } = new();
        public List<decimal> Previous { get; set; } = new();
        public bool HasData => Labels.Count > 0;
    }
}
