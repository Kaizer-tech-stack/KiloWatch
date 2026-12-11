using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class BudgetAlertService : ReportServiceBase, IBudgetAlertService
{
    private const decimal WarningPercent = 80m;
    private const decimal LimitPercent = 100m;

    public BudgetAlertService(ApplicationDbContext db) : base(db) { }

    public async Task<BudgetAlertViewModel> GetAsync(int userId, int? accountId)
    {
        var model = new BudgetAlertViewModel();

        var account = await GetAccountAsync(userId, accountId);
        if (account == null) return model;

        model.HasAccount = true;
        model.AccountId = account.MeralcoAccountId;
        model.AccountLabel = account.AccountLabel;
        model.SavedBudgetPesos = account.MonthlyBudgetPesos;
        model.MonthlyBudgetPesos = account.MonthlyBudgetPesos ?? DefaultMonthlyBudget;
        model.IsDefaultBudget = account.MonthlyBudgetPesos == null;
        model.MonthlyLimitKwh = account.MonthlyLimitKwh;

        // "This month" is the month of the newest reading
        var latest = await GetLatestReadingAsync(account.MeralcoAccountId);
        if (latest == null) return model;

        var latestDay = ManilaTime.UsageDay(latest.ReadingDate);
        var year = latestDay.Year;
        var month = latestDay.Month;
        var readings = await GetMonthReadingsAsync(account.MeralcoAccountId, year, month);
        if (readings.Count == 0) return model;

        model.HasData = true;
        model.MonthLabel = new DateTime(year, month, 1).ToString("MMMM yyyy");
        model.UsedKwh = readings.Sum(r => r.IntervalKwh);
        model.UsedPesos = model.UsedKwh * account.RatePerKwh;

        model.BudgetPercent = Math.Round(model.UsedPesos / model.MonthlyBudgetPesos * 100, 1);
        AddAlert(model, "Budget", model.BudgetPercent,
            $"₱{model.UsedPesos:N2} of your ₱{model.MonthlyBudgetPesos:N2} monthly budget");

        if (model.MonthlyLimitKwh is > 0)
        {
            model.KwhPercent = Math.Round(model.UsedKwh / model.MonthlyLimitKwh.Value * 100, 1);
            AddAlert(model, "kWh", model.KwhPercent.Value,
                $"{model.UsedKwh:N1} kWh of your {model.MonthlyLimitKwh.Value:N1} kWh monthly limit");
        }

        return model;
    }

    public async Task<bool> SaveAsync(int userId, int? accountId, BudgetSettingsForm form)
    {
        var account = await GetAccountAsync(userId, accountId);
        if (account == null) return false;

        account.MonthlyBudgetPesos = form.MonthlyBudgetPesos;
        account.MonthlyLimitKwh = form.MonthlyLimitKwh;
        await Db.SaveChangesAsync();
        return true;
    }

    private static void AddAlert(BudgetAlertViewModel model, string name, decimal percent, string detail)
    {
        if (percent >= LimitPercent)
        {
            model.Alerts.Add(new UsageAlert
            {
                Level = "exceeded",
                Title = $"{name} limit reached ({percent:0.#}%)",
                Message = $"You have used {detail}."
            });
        }
        else if (percent >= WarningPercent)
        {
            model.Alerts.Add(new UsageAlert
            {
                Level = "warning",
                Title = $"{name} at {percent:0.#}%",
                Message = $"You have used {detail}. You are close to your limit."
            });
        }
    }
}
