using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models
{
    public class MeterReading
    {
        [Key]
        public int ReadingId { get; set; }

        [Required]
        public int MeralcoAccountId { get; set; }

        // UTC timestamp for this cumulative meter snapshot.
        [Column(TypeName = "datetime2")]
        public DateTime ReadingDate { get; set; }

        [Column(TypeName = "decimal(18,8)")]
        public decimal CumulativeKwh { get; set; }

        // Energy consumed since the previous snapshot. Zero for the initial baseline.
        [Column(TypeName = "decimal(18,8)")]
        public decimal IntervalKwh { get; set; }

        [Column(TypeName = "decimal(18,8)")]
        public decimal EstimatedCost { get; set; }

        public DateTime SyncedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(MeralcoAccountId))]
        public MeralcoAccount? MeralcoAccount { get; set; }
    }
}
