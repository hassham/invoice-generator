using Google.Cloud.Storage.V1;
using InvoiceApp.Application.Businesses;
using InvoiceApp.Infrastructure.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace InvoiceApp.Infrastructure.Businesses;

public static class BusinessesServiceCollectionExtensions
{
    public static IServiceCollection AddInfrastructureBusinesses(this IServiceCollection services)
    {
        services.AddScoped<IBusinessService, BusinessService>();
        services.AddScoped<IBusinessInvitationService, BusinessInvitationService>();
        services.AddOptions<LogoStorageOptions>().BindConfiguration(LogoStorageOptions.SectionName);
        // Created only when a bucket is actually used: it needs Google credentials to construct.
        services.AddSingleton(_ => StorageClient.Create());
        services.AddScoped<IBusinessLogoStorage>(provider =>
        {
            var options = provider.GetRequiredService<IOptions<LogoStorageOptions>>().Value;
            return options.Provider switch
            {
                LogoStorageOptions.Local => ActivatorUtilities.CreateInstance<BusinessLogoStorage>(provider),
                LogoStorageOptions.GoogleCloud when !string.IsNullOrWhiteSpace(options.Bucket) =>
                    new GoogleCloudLogoStorage(provider.GetRequiredService<StorageClient>(), options.Bucket),
                LogoStorageOptions.GoogleCloud => throw new InvalidOperationException("LogoStorage:Bucket is required."),
                _ => throw new InvalidOperationException($"Unknown LogoStorage:Provider '{options.Provider}'."),
            };
        });
        return services;
    }
}
