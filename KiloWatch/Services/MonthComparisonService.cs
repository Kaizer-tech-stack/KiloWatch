using KiloWatch.Data;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class MonthComparisonService : ReportServiceBase, IMonthComparisonService
{
    public MonthComparisonService(ApplicationDbContext db, IHttpContextAccessor httpContextAccessor) : base(db, httpContextAccessor) { }

    public async Task<MonthComparisonViewModel> GetAsync(int? accountId)
    {
        var model = new MonthComparisonViewModel();

        var account = await GetAccountAsync(accountId);
        if (account == null) return model;

        var latest = await GetLatestReadingAsync(account.MeralcoAccountId);
        if (latest == null) return model;

        var currentStart = new DateTime(latest.ReadingDate.Year, latest.ReadingDate.Month, 1);
        var previousStart = currentStart.AddMonths(-1);

        var current = await GetMonthReadingsAsync(account.MeralcoAccountId, currentStart.Year, currentStart.Month);
        var previous = await GetMonthReadingsAsync(account.MeralcoAccountId, previousStart.Year, previousStart.Month);

        // Compare the same days: day 1 up to the day of the newest reading.
        for (var day = 1; day <= latest.ReadingDate.Day; day++)
        {
            model.Labels.Add(day.ToString());
            model.Current.Add(current.Where(r => r.ReadingDate.Day == day).Sum(r => r.IntervalKwh));
            model.Previous.Add(previous.Where(r => r.ReadingDate.Day == day).Sum(r => r.IntervalKwh));
        }

        model.HasData = true;
        model.CurrentLabel = currentStart.ToString("MMMM yyyy");
        model.PreviousLabel = previousStart.ToString("MMMM yyyy");
        return model;
    }
}
