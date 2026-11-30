using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models;

/// <summary>
/// One meter reading per account per day. Only ReadingDate and CumulativeKwh are user input;
/// DailyKwh, EstimatedCost and RateApplied are derived by the service layer (never bound from a form).
/// </summary>
public class MeterReading
{
    public int Id { get; set; }

    public int MeralcoAccountId { get; set; }
    public MeralcoAccount MeralcoAccount { get; set; } = null!;

    [DataType(DataType.Date)]
    public DateOnly ReadingDate { get; set; }

    /// <summary>The meter's running total, in kWh (what the physical meter displays).</summary>
    [Range(0, 9999999999.99)]
    public decimal CumulativeKwh { get; set; }

    /// <summary>Average kWh per day since the previous reading (equals the day's usage when readings are daily).</summary>
    public decimal DailyKwh { get; set; }

    /// <summary>Peso cost of the kWh consumed since the previous reading, at RateApplied.</summary>
    public decimal EstimatedCost { get; set; }

    /// <summary>Snapshot of the account's rate when saved, so changing the rate later does not rewrite history.</summary>
    public decimal RateApplied { get; set; }

    public DateTime SyncedAt { get; set; } = DateTime.UtcNow;
}
