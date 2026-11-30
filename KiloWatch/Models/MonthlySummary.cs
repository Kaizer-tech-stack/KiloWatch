using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace KiloWatch.Models;

/// <summary>
/// Pre-computed totals for one calendar month of one account. It is derived data: the service layer
/// rebuilds it whenever readings change, so it can always be regenerated from MeterReadings.
/// </summary>
public class MonthlySummary
{
    public int Id { get; set; }

    public int MeralcoAccountId { get; set; }
    public MeralcoAccount MeralcoAccount { get; set; } = null!;

    /// <summary>Always the 1st of the month (e.g. 2026-12-01).</summary>
    [DataType(DataType.Date)]
    public DateOnly BillingMonth { get; set; }

    /// <summary>Date of the baseline reading the month is measured from.</summary>
    [DataType(DataType.Date)]
    public DateOnly PeriodStart { get; set; }

    /// <summary>Date of the last reading in the month.</summary>
    [DataType(DataType.Date)]
    public DateOnly PeriodEnd { get; set; }

    public decimal TotalKwh { get; set; }
    public decimal AverageDailyKwh { get; set; }
    public decimal EstimatedTotalCost { get; set; }

    public DateTime GeneratedAt { get; set; } = DateTime.UtcNow;

    [NotMapped]
    public int DaysCovered => PeriodEnd.DayNumber - PeriodStart.DayNumber;
}
