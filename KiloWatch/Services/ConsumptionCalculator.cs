using System.Globalization;
using KiloWatch.Models;

namespace KiloWatch.Services;

/// <summary>What one reading adds, relative to the reading before it.</summary>
public readonly record struct ReadingComputation(decimal ConsumedKwh, int DaysCovered, decimal DailyKwh, decimal EstimatedCost);

/// <summary>Totals for one calendar month.</summary>
public readonly record struct MonthlyTotals(
    DateOnly PeriodStart, DateOnly PeriodEnd, decimal TotalKwh, decimal AverageDailyKwh, decimal EstimatedTotalCost)
{
    public int DaysCovered => PeriodEnd.DayNumber - PeriodStart.DayNumber;
}

/// <summary>
/// All usage/cost math in one pure, database-free class so it is easy to unit test.
///
/// Rules:
///  - ConsumedKwh   = this CumulativeKwh - previous CumulativeKwh
///  - DailyKwh      = ConsumedKwh / days since previous reading   (average if days were skipped)
///  - EstimatedCost = ConsumedKwh x RateApplied                   (₱, rounded to 2 decimals)
///  - The first reading of an account has nothing to compare to, so it contributes 0 / 0 / ₱0.
///  - Monthly TotalKwh = last cumulative in month - baseline cumulative, where the baseline is the last reading
///    BEFORE the month (or the month's first reading if there is none).
///  - Monthly EstimatedTotalCost = sum of the month's per-reading costs (so past rates are respected).
///  - Consumption is attributed to the date of the reading that reveals it.
/// </summary>
public static class ConsumptionCalculator
{
    public static decimal Round2(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    public static ReadingComputation ComputeReading(
        decimal cumulativeKwh, DateOnly date, decimal ratePerKwh, decimal? previousCumulativeKwh, DateOnly? previousDate)
    {
        if (previousCumulativeKwh is null || previousDate is null)
            return new ReadingComputation(0m, 0, 0m, 0m);

        var days = date.DayNumber - previousDate.Value.DayNumber;
        if (days <= 0)
            throw new ArgumentException("Reading date must be after the previous reading's date.", nameof(date));

        var consumed = cumulativeKwh - previousCumulativeKwh.Value;
        if (consumed < 0)
            throw new ArgumentException("Cumulative reading cannot be lower than the previous reading.", nameof(cumulativeKwh));

        return new ReadingComputation(consumed, days, Round2(consumed / days), Round2(consumed * ratePerKwh));
    }

    /// <summary>
    /// Checks a date-ordered chain: dates strictly increasing, meter never going backwards.
    /// Returns an error message, or null if valid.
    /// </summary>
    public static string? ValidateSequence(IReadOnlyList<MeterReading> ordered)
    {
        for (var i = 1; i < ordered.Count; i++)
        {
            var prev = ordered[i - 1];
            var cur = ordered[i];

            if (cur.ReadingDate <= prev.ReadingDate)
                return $"There is already a reading for {Fmt(cur.ReadingDate)}.";

            if (cur.CumulativeKwh < prev.CumulativeKwh)
                return $"The reading on {Fmt(cur.ReadingDate)} ({cur.CumulativeKwh:0.##} kWh) would be lower than the reading on " +
                       $"{Fmt(prev.ReadingDate)} ({prev.CumulativeKwh:0.##} kWh). A meter only counts upward.";
        }
        return null;
    }

    /// <summary>Recomputes DailyKwh and EstimatedCost for every reading in a date-ordered, already-validated chain.</summary>
    public static void ApplyChain(IReadOnlyList<MeterReading> ordered)
    {
        MeterReading? prev = null;
        foreach (var r in ordered)
        {
            var c = ComputeReading(r.CumulativeKwh, r.ReadingDate, r.RateApplied, prev?.CumulativeKwh, prev?.ReadingDate);
            r.DailyKwh = c.DailyKwh;
            r.EstimatedCost = c.EstimatedCost;
            prev = r;
        }
    }

    /// <param name="baseline">Last reading before the month, or null.</param>
    /// <param name="monthReadings">The month's readings, ordered by date, with derived fields already applied.</param>
    public static MonthlyTotals? ComputeMonth(MeterReading? baseline, IReadOnlyList<MeterReading> monthReadings)
    {
        if (monthReadings.Count == 0) return null;

        var start = baseline ?? monthReadings[0];
        var end = monthReadings[^1];

        var totalKwh = end.CumulativeKwh - start.CumulativeKwh;
        var days = end.ReadingDate.DayNumber - start.ReadingDate.DayNumber;
        var average = days > 0 ? Round2(totalKwh / days) : 0m;
        var cost = monthReadings.Sum(r => r.EstimatedCost);

        return new MonthlyTotals(start.ReadingDate, end.ReadingDate, Round2(totalKwh), average, Round2(cost));
    }

    private static string Fmt(DateOnly d) => d.ToString("MMM d, yyyy", CultureInfo.InvariantCulture);
}
