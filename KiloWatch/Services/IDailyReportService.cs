using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IDailyReportService
{
    Task<DailyReportViewModel> GetAsync(int? accountId, string? month);
}