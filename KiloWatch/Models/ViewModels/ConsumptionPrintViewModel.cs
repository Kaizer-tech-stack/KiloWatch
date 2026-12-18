namespace KiloWatch.Models.ViewModels;

public sealed class ConsumptionPrintViewModel
{
    public int AccountId { get; set; }
    public string AccountLabel { get; set; } = string.Empty;
    public string Scope { get; set; } = string.Empty;
    public string PeriodLabel { get; set; } = string.Empty;
    public string UsageUnitLabel { get; set; } = string.Empty;
    public decimal RatePerKwh { get; set; }
    public decimal TotalKwh { get; set; }
    public decimal TotalCost { get; set; }
    public bool HasData { get; set; }
    public List<ConsumptionPrintRow> Rows { get; set; } = new();
}

public sealed class ConsumptionPrintRow
{
    public string PeriodLabel { get; set; } = string.Empty;
    public decimal Kwh { get; set; }
    public decimal Cost { get; set; }
    public decimal? CumulativeKwh { get; set; }
}
