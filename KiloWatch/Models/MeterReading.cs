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

        [Column(TypeName = "date")]
        public DateTime ReadingDate { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal CumulativeKwh { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal DailyKwh { get; set; }

        [Column(TypeName = "decimal(10,2)")]
        public decimal EstimatedCost { get; set; }

        public DateTime SyncedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(MeralcoAccountId))]
        public MeralcoAccount? MeralcoAccount { get; set; }
    }
}
