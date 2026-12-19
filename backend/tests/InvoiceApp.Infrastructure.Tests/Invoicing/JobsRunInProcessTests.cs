using InvoiceApp.Infrastructure.Configuration;
using InvoiceApp.Infrastructure.Invoicing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace InvoiceApp.Infrastructure.Tests.Invoicing;

public class JobsRunInProcessTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Daily_loops_only_wait_inside_the_process_when_configured_to(bool runInProcess)
    {
        var provider = new ServiceCollection()
            .AddSingleton<IOptions<JobOptions>>(Options.Create(new JobOptions { RunInProcess = runInProcess }))
            .BuildServiceProvider();
        BackgroundService[] jobs =
        [
            new ReminderSendingService(provider, NullLogger<ReminderSendingService>.Instance),
            new RecurringInvoiceGenerationService(provider, NullLogger<RecurringInvoiceGenerationService>.Instance),
        ];

        foreach (var job in jobs)
        {
            await job.StartAsync(CancellationToken.None);

            Assert.Equal(!runInProcess, job.ExecuteTask!.IsCompleted);

            await job.StopAsync(CancellationToken.None);
        }
    }
}
