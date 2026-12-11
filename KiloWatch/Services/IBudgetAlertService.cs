using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IBudgetAlertService
{
    Task<BudgetAlertViewModel> GetAsync(int userId, int? accountId);
    Task<bool> SaveAsync(int userId, int? accountId, BudgetSettingsForm form);
}