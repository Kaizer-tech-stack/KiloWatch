namespace KiloWatch.Models.ViewModels
{
    public class BillingSummaryViewModel
    {
        public int? AccountId { get; set; }
        public string AccountLabel { get; set; } = string.Empty;
        public List<AccountOption> Accounts { get; set; } = new();
        public bool HasData { get; set; }
        public string SelectedMonth { get; set; } = string.Empty;
        public string MonthLabel { get; set; } = string.Empty;
        public List<MonthOption> AvailableMonths { get; set; } = new();
        public List<BillingHistoryRow> History { get; set; } = new();
        public DateTime PeriodStart { get; set; }
        public DateTime PeriodEnd { get; set; }
        public decimal TotalKwh { get; set; }
        public decimal AverageDailyKwh { get; set; }
        public decimal RatePerKwh { get; set; }
        public decimal TotalCost { get; set; }
        public decimal MonthlyBudget { get; set; }
        public decimal BudgetUsedPercent { get; set; }
        public decimal BudgetRemaining { get; set; }
        public decimal ProjectedCost { get; set; }
        public decimal ProjectedPercent { get; set; }
        public decimal ElapsedDays { get; set; }
        public int DaysInPeriod { get; set; }
    }

    public class BillingHistoryRow
    {
        public string MonthValue { get; set; } = string.Empty;
        public string PeriodLabel { get; set; } = string.Empty;
        public decimal TotalKwh { get; set; }
        public decimal TotalCost { get; set; }
    }
}
