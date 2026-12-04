using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IBudgetAlertService
{
    Task<BudgetAlertViewModel> GetAsync(int? accountId);
    Task<bool> SaveAsync(int? accountId, BudgetSettingsForm form);
}