namespace KiloWatch.Models.ViewModels
{
    public class MonthComparisonViewModel
    {
        public bool HasData { get; set; }
        public string CurrentLabel { get; set; } = string.Empty;
        public string PreviousLabel { get; set; } = string.Empty;
        public List<string> Labels { get; set; } = new();
        public List<decimal> Current { get; set; } = new();
        public List<decimal> Previous { get; set; } = new();
    }
}