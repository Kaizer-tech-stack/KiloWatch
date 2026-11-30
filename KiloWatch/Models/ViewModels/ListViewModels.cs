namespace KiloWatch.Models.ViewModels;

public class MeterReadingListViewModel
{
    public MeralcoAccount Account { get; set; } = null!;
    public IReadOnlyList<MeterReading> Readings { get; set; } = Array.Empty<MeterReading>();
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
}

public class MonthlySummaryListViewModel
{
    public MeralcoAccount Account { get; set; } = null!;
    public IReadOnlyList<MonthlySummary> Summaries { get; set; } = Array.Empty<MonthlySummary>();
}
