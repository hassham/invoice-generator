using Microsoft.AspNetCore.HttpOverrides;

namespace InvoiceApp.Api;

/// <summary>
/// Behind a proxy every request appears to come from the proxy, so all visitors would share one
/// rate limit and generated callback URLs would use the internal host name. Setting
/// ForwardedHeaders:ForwardLimit to the number of proxies in front of the API reads the real
/// values from the X-Forwarded-* headers. 0 (the default) ignores those headers, which any client
/// can forge.
/// </summary>
public static class ProxyHeadersExtensions
{
    public static IServiceCollection AddProxyHeaders(this IServiceCollection services)
    {
        services.AddOptions<ForwardedHeadersOptions>().Configure<IConfiguration>((options, configuration) =>
        {
            var limit = configuration.GetValue("ForwardedHeaders:ForwardLimit", 0);
            if (limit <= 0)
            {
                options.ForwardedHeaders = ForwardedHeaders.None;
                return;
            }

            options.ForwardedHeaders =
                ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;
            options.ForwardLimit = limit;
            // The host's proxy addresses are not fixed, so trust is bounded by the hop count above.
            options.KnownNetworks.Clear();
            options.KnownProxies.Clear();
        });

        return services;
    }
}
