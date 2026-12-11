using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IBillingSummaryService
{
    Task<BillingSummaryViewModel> GetAsync(int userId, int? accountId, string? month);
}