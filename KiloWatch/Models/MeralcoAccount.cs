using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models;

/// <summary>A Meralco Customer Account Number (CAN) linked by a user, e.g. "Main Home" or "Apartment".</summary>
public class MeralcoAccount
{
    public int Id { get; set; }

    // Owner. All queries are filtered by this so one user can never see another user's data.
    public string UserId { get; set; } = string.Empty;
    public ApplicationUser User { get; set; } = null!;

    [Required, StringLength(10, MinimumLength = 10)]
    [RegularExpression(@"^\d{10}$", ErrorMessage = "The CAN must be exactly 10 digits.")]
    public string AccountNumber { get; set; } = string.Empty;   // string, not int: keeps leading zeros

    [Required, StringLength(50)]
    public string Label { get; set; } = string.Empty;

    [Required, StringLength(100)]
    public string RegisteredName { get; set; } = string.Empty;

    [StringLength(100)]
    public string? ServiceArea { get; set; }

    /// <summary>Current peso-per-kWh rate. Each reading snapshots the rate that applied when it was saved.</summary>
    [Range(0.01, 100.00)]
    public decimal RatePerKwh { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<MeterReading> MeterReadings { get; set; } = new List<MeterReading>();
    public ICollection<MonthlySummary> MonthlySummaries { get; set; } = new List<MonthlySummary>();
}
