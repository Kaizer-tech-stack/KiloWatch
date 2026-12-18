using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IConsumptionExportService
{
    Task<ConsumptionPrintViewModel?> GetAsync(
        int userId, int? accountId, string scope, string? month, int? year);
}
