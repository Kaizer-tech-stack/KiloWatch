namespace KiloWatch.Helpers;

/// <summary>
/// Readings are stored in UTC; days and months are shown in Philippine time.
/// The Philippines is UTC+8 all year (no daylight saving), so a fixed offset is enough.
/// </summary>
public static class ManilaTime
{
    public static readonly TimeSpan Offset = TimeSpan.FromHours(8);

    public static DateTime ToLocal(DateTime utc) => utc + Offset;

    public static DateTime TodayLocal => (DateTime.UtcNow + Offset).Date;

    /// <summary>UTC instant of midnight (Manila) at the start of a local date.</summary>
    public static DateTime DayStartUtc(DateTime localDate) => localDate.Date - Offset;

    /// <summary>
    /// The Manila day a reading's usage belongs to. A reading stamped at time R covers the
    /// period just before R, so a reading stamped exactly at midnight belongs to the day that just ended.
    /// </summary>
    public static DateTime UsageDay(DateTime readingUtc) => (readingUtc + Offset).AddTicks(-1).Date;

    /// <summary>
    /// UTC range of a Manila calendar month, for queries of the form
    /// <c>ReadingDate &gt; from &amp;&amp; ReadingDate &lt;= to</c> (matches <see cref="UsageDay"/>).
    /// </summary>
    public static (DateTime FromUtc, DateTime ToUtc) MonthRangeUtc(int year, int month)
    {
        var start = new DateTime(year, month, 1);
        return (start - Offset, start.AddMonths(1) - Offset);
    }

    /// <summary>UTC range of a single Manila day, same convention as <see cref="MonthRangeUtc"/>.</summary>
    public static (DateTime FromUtc, DateTime ToUtc) DayRangeUtc(DateTime localDate)
    {
        var start = DayStartUtc(localDate);
        return (start, start.AddDays(1));
    }
}
