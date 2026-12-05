using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models
{
    public class MonthlySummary
    {
        [Key]
        public int SummaryId { get; set; }

        [Required]
        public int MeralcoAccountId { get; set; }

        [Required, StringLength(20)]
        public string BillingMonth { get; set; } = string.Empty;

        [Column(TypeName = "decimal(10,2)")]
        public decimal TotalKwh { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal AverageDailyKwh { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal EstimatedTotalCost { get; set; }

        [ForeignKey(nameof(MeralcoAccountId))]
        public MeralcoAccount? MeralcoAccount { get; set; }
    }
}
