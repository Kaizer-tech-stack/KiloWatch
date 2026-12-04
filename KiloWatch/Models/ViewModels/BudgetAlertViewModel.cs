using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models.ViewModels
{
    public class BudgetAlertViewModel
    {
        public bool HasAccount { get; set; }
        public bool HasData { get; set; }
        public int AccountId { get; set; }
        public string AccountLabel { get; set; } = string.Empty;
        public string MonthLabel { get; set; } = string.Empty;

        public decimal? SavedBudgetPesos { get; set; }
        public decimal MonthlyBudgetPesos { get; set; }
        public bool IsDefaultBudget { get; set; }
        public decimal? MonthlyLimitKwh { get; set; }

        public decimal UsedKwh { get; set; }
        public decimal UsedPesos { get; set; }
        public decimal BudgetPercent { get; set; }
        public decimal? KwhPercent { get; set; }

        public List<UsageAlert> Alerts { get; set; } = new();
    }

    public class UsageAlert
    {
        public string Level { get; set; } = "warning"; // "warning" (80%) or "exceeded" (100%)
        public string Title { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
    }

    public class BudgetSettingsForm
    {
        [Range(1, 1000000, ErrorMessage = "Budget must be between ₱1 and ₱1,000,000.")]
        public decimal? MonthlyBudgetPesos { get; set; }

        [Range(1, 100000, ErrorMessage = "kWh limit must be between 1 and 100,000.")]
        public decimal? MonthlyLimitKwh { get; set; }
    }
}