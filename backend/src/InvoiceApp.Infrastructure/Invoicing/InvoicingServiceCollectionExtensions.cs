using InvoiceApp.Application.Invoicing;
using InvoiceApp.Infrastructure.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace InvoiceApp.Infrastructure.Invoicing;

public static class InvoicingServiceCollectionExtensions
{
    public static IServiceCollection AddInfrastructureInvoicing(this IServiceCollection services)
    {
        services.AddScoped<IInvoiceService, InvoiceService>();
        services.AddScoped<IRecurringScheduleService, RecurringScheduleService>();
        services.AddScoped<IReminderRuleService, ReminderRuleService>();
        services.AddScoped<IReminderFailureService, ReminderFailureService>();
        services.AddScoped<IRecurringGenerationFailureService, RecurringGenerationFailureService>();
        services.AddScoped<ICreditNoteService, CreditNoteService>();
        // Singletons as well as hosted services, so the job endpoints can run one pass on demand.
        services.AddOptions<JobOptions>().BindConfiguration(JobOptions.SectionName);
        services.AddSingleton<RecurringInvoiceGenerationService>();
        services.AddSingleton<ReminderSendingService>();
        services.AddHostedService(provider => provider.GetRequiredService<RecurringInvoiceGenerationService>());
        services.AddHostedService(provider => provider.GetRequiredService<ReminderSendingService>());
        return services;
    }
}
