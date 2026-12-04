using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IMonthComparisonService
{
    Task<MonthComparisonViewModel> GetAsync(int? accountId);
}