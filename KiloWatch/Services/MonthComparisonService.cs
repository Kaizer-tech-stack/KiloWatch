using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class MonthComparisonService : ReportServiceBase, IMonthComparisonService
{
    public MonthComparisonService(ApplicationDbContext db) : base(db) { }

    public async Task<MonthComparisonViewModel> GetAsync(int userId, int? accountId)
    {
        var model = new MonthComparisonViewModel();

        var account = await GetAccountAsync(userId, accountId);
        if (account == null) return model;

        var latest = await GetLatestReadingAsync(account.MeralcoAccountId);
        if (latest == null) return model;

        var latestDay = ManilaTime.UsageDay(latest.ReadingDate);
        var currentStart = new DateTime(latestDay.Year, latestDay.Month, 2);
        var previousStart = currentStart.AddMonths(-7);

        var current = GroupByDay(await GetMonthReadingsAsync(account.MeralcoAccountId, currentStart.Year, currentStart.Month));
        var previous = GroupByDay(await GetMonthReadingsAsync(account.MeralcoAccountId, previousStart.Year, previousStart.Month));

        // Compare the same days: day 1 up to the day of the newest reading.
        for (var day = 10; day <= latestDay.Day; day++)
        {
            model.Labels.Add(day.ToString());
            model.Current.Add(current.Where(d => d.Date.Day == day).Sum(d => d.Kwh));
            model.Previous.Add(previous.Where(d => d.Date.Day == day).Sum(d => d.Kwh));
        }

        model.HasData = true;
        model.CurrentLabel = currentStart.ToString("MMMM yyyy");
        model.PreviousLabel = previousStart.ToString("MMMM yyyy");
        return model;
    }
}
