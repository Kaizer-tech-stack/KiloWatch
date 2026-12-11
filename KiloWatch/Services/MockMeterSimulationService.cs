using KiloWatch.Data;
using KiloWatch.Models;
using Microsoft.EntityFrameworkCore;

namespace KiloWatch.Services;

/// <summary>
/// Simulates a meter feed by saving a cumulative reading for every account on a fixed interval.
/// The default interval is one hour; shorter intervals can be configured for local demos.
/// </summary>
public sealed class MockMeterSimulationService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<MockMeterSimulationService> _logger;
    private readonly TimeSpan _interval;

    public MockMeterSimulationService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<MockMeterSimulationService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
        var seconds = configuration.GetValue<int?>("MeterSimulation:IntervalSeconds");
        if (seconds.HasValue)
        {
            _interval = TimeSpan.FromSeconds(Math.Clamp(seconds.Value, 1, 86_400));
        }
        else
        {
            var minutes = configuration.GetValue<int?>("MeterSimulation:IntervalMinutes") ?? 60;
            _interval = TimeSpan.FromMinutes(Math.Clamp(minutes, 1, 1440));
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Establish a baseline on startup. The first usage interval is saved after one full interval.
        await RecordReadingsAsync(stoppingToken, initializeOnly: true);

        using var timer = new PeriodicTimer(_interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RecordReadingsAsync(stoppingToken, initializeOnly: false);
        }
    }

    private async Task RecordReadingsAsync(CancellationToken cancellationToken, bool initializeOnly)
    {
        try
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var accounts = await db.MeralcoAccounts.ToListAsync(cancellationToken);

            var now = DateTime.UtcNow;
            foreach (var account in accounts)
            {
                var latest = await db.MeterReadings
                    .Where(reading => reading.MeralcoAccountId == account.MeralcoAccountId)
                    .OrderByDescending(reading => reading.ReadingDate)
                    .FirstOrDefaultAsync(cancellationToken);

                if (latest is null)
                {
                    // A simulated starting meter value; subsequent readings only move upward.
                    var startingValue = Random.Shared.Next(1_000, 10_001);
                    db.MeterReadings.Add(new MeterReading
                    {
                        MeralcoAccountId = account.MeralcoAccountId,
                        ReadingDate = now,
                        SyncedAt = now,
                        CumulativeKwh = startingValue,
                        IntervalKwh = 0m,
                        EstimatedCost = 0m
                    });
                    continue;
                }

                if (initializeOnly)
                {
                    continue;
                }

                var intervalKwh = GenerateIntervalUsage();
                db.MeterReadings.Add(new MeterReading
                {
                    MeralcoAccountId = account.MeralcoAccountId,
                    ReadingDate = now,
                    SyncedAt = now,
                    IntervalKwh = intervalKwh,
                    CumulativeKwh = latest.CumulativeKwh + intervalKwh,
                    EstimatedCost = intervalKwh * account.RatePerKwh
                });
            }

            await db.SaveChangesAsync(cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            // Normal hosted-service shutdown.
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Failed to save a mock meter reading.");
        }
    }

    private static decimal GenerateIntervalUsage()
    {
        // Most hours are light use; a few simulate heavier evening or appliance use.
        var hundredths = Random.Shared.NextDouble() < 0.22
            ? Random.Shared.Next(120, 301)
            : Random.Shared.Next(10, 121);
        return hundredths / 100m;
    }
}
