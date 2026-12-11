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
        public DateTime? LatestReadingDate { get; set; }
        public int? SelectedAccountId { get; set; }
        public MonthComparisonViewModel MonthComparison { get; set; } = new();
        public BillingSummaryViewModel Billing { get; set; } = new();
        public List<MeralcoAccount> MeralcoAccounts { get; set; } = new();
        public BudgetAlertViewModel Alerts { get; set; } = new();
    }
}
