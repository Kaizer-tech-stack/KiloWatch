namespace KiloWatch.Services;

/// <summary>
/// Runs the accelerated demo clock on a timer. In accelerated mode each timer tick records
/// one simulated hour, allowing 24 ticks per day and 720 ticks per 30-day month.
/// </summary>
public sealed class MockMeterSimulationService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<MockMeterSimulationService> _logger;
    private readonly TimeSpan _interval;
    private readonly bool _resetOnStart;

    public MockMeterSimulationService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<MockMeterSimulationService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
        _resetOnStart = configuration.GetValue<bool>("MeterSimulation:ResetOnStart");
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
        if (_resetOnStart)
        {
            await RunAsync(feed => feed.ResetForAcceleratedTestAsync(stoppingToken), stoppingToken);
        }
        else
        {
            await RunAsync(feed => feed.RebuildShortHistoriesAsync(stoppingToken), stoppingToken);
            await RunAsync(feed => feed.AdvanceAllAsync(stoppingToken), stoppingToken);
        }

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
