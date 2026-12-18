using KiloWatch.Data;
using KiloWatch.Helpers;
using KiloWatch.Models.ViewModels;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

public sealed class ConsumptionExportService : IConsumptionExportService
{
    private readonly ApplicationDbContext _db;

    public ConsumptionExportService(ApplicationDbContext db) => _db = db;

    public async Task<ConsumptionPrintViewModel?> GetAsync(
        int userId, int? accountId, string scope, string? month, int? year)
    {
        if (userId <= 0 || scope is not ("monthly" or "yearly")) return null;

        var accountQuery = _db.MeralcoAccounts.Where(a => a.UserId == userId);
        var account = accountId.HasValue
            ? await accountQuery.FirstOrDefaultAsync(a => a.MeralcoAccountId == accountId.Value)
            : await accountQuery.OrderBy(a => a.MeralcoAccountId).FirstOrDefaultAsync();
        if (account == null) return null;

        int selectedYear;
        int? selectedMonth = null;
        DateTime rangeStart;
        DateTime rangeEnd;
        string periodLabel;

        if (scope == "monthly")
        {
            if (!PeriodHelper.TryParse(month, out selectedYear, out var parsedMonth)) return null;
            selectedMonth = parsedMonth;
            (rangeStart, rangeEnd) = ManilaTime.MonthRangeUtc(selectedYear, parsedMonth);
            periodLabel = new DateTime(selectedYear, parsedMonth, 1).ToString("MMMM yyyy");
        }
        else
        {
            if (!year.HasValue || year.Value < 2000 || year.Value > 2100) return null;
            selectedYear = year.Value;
            rangeStart = ManilaTime.MonthRangeUtc(selectedYear, 1).FromUtc;
            rangeEnd = ManilaTime.MonthRangeUtc(selectedYear, 12).ToUtc;
            periodLabel = selectedYear.ToString();
        }

        var readings = await _db.MeterReadings
            .Where(r => r.MeralcoAccountId == account.MeralcoAccountId
                     && r.IntervalKwh > 0
                     && r.ReadingDate > rangeStart
                     && r.ReadingDate <= rangeEnd)
            .OrderBy(r => r.ReadingDate)
            .Select(r => new { r.ReadingDate, r.IntervalKwh, r.CumulativeKwh })
            .ToListAsync();

        var model = new ConsumptionPrintViewModel
        {
            AccountId = account.MeralcoAccountId,
            AccountLabel = account.AccountLabel,
            Scope = scope,
            PeriodLabel = periodLabel,
            UsageUnitLabel = scope == "monthly" ? "Daily consumption" : "Monthly consumption",
            RatePerKwh = account.RatePerKwh,
            HasData = readings.Count > 0
        };

        if (scope == "monthly")
        {
            var daysInMonth = DateTime.DaysInMonth(selectedYear, selectedMonth!.Value);
            var byDay = readings
                .GroupBy(r => ManilaTime.UsageDay(r.ReadingDate))
                .ToDictionary(
                    g => g.Key.Day,
                    g => new
                    {
                        Kwh = g.Sum(r => r.IntervalKwh),
                        CumulativeKwh = (decimal?)g.OrderBy(r => r.ReadingDate).Last().CumulativeKwh
                    });

            for (var day = 1; day <= daysInMonth; day++)
            {
                byDay.TryGetValue(day, out var value);
                var kwh = value?.Kwh ?? 0m;
                model.Rows.Add(new ConsumptionPrintRow
                {
                    PeriodLabel = new DateTime(selectedYear, selectedMonth.Value, day).ToString("MMM dd, yyyy"),
                    Kwh = kwh,
                    Cost = kwh * account.RatePerKwh,
                    CumulativeKwh = value?.CumulativeKwh
                });
            }
        }
        else
        {
            var byMonth = readings
                .GroupBy(r => ManilaTime.UsageDay(r.ReadingDate).Month)
                .ToDictionary(
                    g => g.Key,
                    g => new
                    {
                        Kwh = g.Sum(r => r.IntervalKwh),
                        CumulativeKwh = (decimal?)g.OrderBy(r => r.ReadingDate).Last().CumulativeKwh
                    });

            for (var monthNumber = 1; monthNumber <= 12; monthNumber++)
            {
                byMonth.TryGetValue(monthNumber, out var value);
                var kwh = value?.Kwh ?? 0m;
                model.Rows.Add(new ConsumptionPrintRow
                {
                    PeriodLabel = new DateTime(selectedYear, monthNumber, 1).ToString("MMMM"),
                    Kwh = kwh,
                    Cost = kwh * account.RatePerKwh,
                    CumulativeKwh = value?.CumulativeKwh
                });
            }
        }

        model.TotalKwh = model.Rows.Sum(r => r.Kwh);
        model.TotalCost = model.TotalKwh * account.RatePerKwh;
        return model;
    }
}
