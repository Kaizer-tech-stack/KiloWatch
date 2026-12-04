namespace KiloWatch.Helpers;

public static class PeriodHelper
{
    public static string ToValue(int year, int month) => $"{year:D4}-{month:D2}";

    public static bool TryParse(string? value, out int year, out int month)
    {
        year = 0;
        month = 0;
        if (string.IsNullOrWhiteSpace(value)) return false;

        var parts = value.Split('-');
        return parts.Length == 2
            && int.TryParse(parts[0], out year)
            && int.TryParse(parts[1], out month)
            && month >= 1 && month <= 12;
    }
}