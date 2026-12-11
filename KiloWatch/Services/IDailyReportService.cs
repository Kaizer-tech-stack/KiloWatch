using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IDailyReportService
{
    Task<DailyReportViewModel> GetAsync(int userId, int? accountId, string? month);
}