using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models;

public class AnomalyReport
{
    [Key]
    public int AnomalyReportId { get; set; }

    [Required]
    public int UserId { get; set; }

    [Required, StringLength(100)]
    public string AffectedArea { get; set; } = string.Empty;

    [Required, StringLength(40)]
    public string IncidentType { get; set; } = string.Empty;

    [Required, StringLength(300)]
    public string Description { get; set; } = string.Empty;

    [Required]
    public DateTime ObservedAt { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [ForeignKey(nameof(UserId))]
    public User? User { get; set; }
}
