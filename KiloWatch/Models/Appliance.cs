using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models
{
    public class Appliance
    {
        public const int DaysPerMonth = 30;

        [Key]
        public int ApplianceId { get; set; }

        [Required]
        public int MeralcoAccountId { get; set; }

        [Required, StringLength(50)]
        public string Name { get; set; } = string.Empty;

        [Required, StringLength(30)]
        public string Category { get; set; } = "Other";

        /// <summary>Power rating in watts.</summary>
        [Range(1, 100000)]
        public int Watts { get; set; }

        [Range(1, 100)]
        public int Quantity { get; set; } = 1;

        [Column(TypeName = "decimal(4,1)")]
        [Range(typeof(decimal), "0.1", "24")]
        public decimal HoursPerDay { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(MeralcoAccountId))]
        public MeralcoAccount? MeralcoAccount { get; set; }
    }
}