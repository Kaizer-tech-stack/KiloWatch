namespace KiloWatch.Services;

/// <summary>
/// Runs the simulated meter feed on a timer. The default interval is one hour; shorter
/// intervals (MeterSimulation:IntervalSeconds) only make the current hour update more often,
/// they never add extra hours of usage.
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
        // On startup: replace leftover short histories, give new accounts their history,
        // and fill any hours that passed while the app was stopped.
        await RunAsync(feed => feed.RebuildShortHistoriesAsync(stoppingToken), stoppingToken);
        await RunAsync(feed => feed.AdvanceAllAsync(stoppingToken), stoppingToken);

        using var timer = new PeriodicTimer(_interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await RunAsync(feed => feed.AdvanceAllAsync(stoppingToken), stoppingToken);
        }
    }

    private async Task RunAsync(Func<IMeterFeed, Task> action, CancellationToken stoppingToken)
    {
        try
        {
            await using var scope = _scopeFactory.CreateAsyncScope();
            await action(scope.ServiceProvider.GetRequiredService<IMeterFeed>());
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal hosted-service shutdown.
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Simulated meter feed failed: {Reason}", exception.GetBaseException().Message);
        }
    }
}
