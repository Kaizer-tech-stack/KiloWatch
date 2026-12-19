using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models
{
    public class MeralcoAccount
    {
        [Key]
        public int MeralcoAccountId { get; set; }

        [Required]
        public int UserId { get; set; }

        [Required, StringLength(20)]
        public string AccountNumber { get; set; } = string.Empty;

        [Required, StringLength(80)]
        public string AccountLabel { get; set; } = string.Empty;

        [Required, StringLength(120)]
        public string RegisteredName { get; set; } = string.Empty;

        [StringLength(120)]
        public string? ServiceArea { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        [Range(0.01, 100.00)]
        public decimal RatePerKwh { get; set; } = 12.00m;

        [Column(TypeName = "decimal(10,2)")]
        [Range(1, 1000000)]
        public decimal? MonthlyBudgetPesos { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        [Range(1, 100000)]
        public decimal? MonthlyLimitKwh { get; set; }

        [ForeignKey(nameof(UserId))]
        public User? User { get; set; }

        public ICollection<MeterReading> MeterReadings { get; set; } = new List<MeterReading>();
        public ICollection<MonthlySummary> MonthlySummaries { get; set; } = new List<MonthlySummary>();
    }
}
