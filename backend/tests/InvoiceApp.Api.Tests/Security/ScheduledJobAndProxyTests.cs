using System.Net;
using InvoiceApp.Api.Tests.Authentication;
using InvoiceApp.Application.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Net.Http.Json;

namespace InvoiceApp.Api.Tests.Security;

/// <summary>Hosting on a platform that sleeps when idle and sits behind a proxy.</summary>
public class ScheduledJobAndProxyTests
{
    private const string Secret = "test-job-secret";

    private static HttpRequestMessage JobRequest(string job, string? secret)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/jobs/{job}");
        if (secret is not null)
        {
            request.Headers.Add("X-Job-Secret", secret);
        }

        return request;
    }

    [Theory]
    [InlineData("reminders")]
    [InlineData("recurring-invoices")]
    public async Task Job_endpoint_does_not_exist_until_a_secret_is_configured(string job)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = factory.CreateClient();

        var response = await client.SendAsync(JobRequest(job, "anything"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("reminders", null, HttpStatusCode.Unauthorized)]
    [InlineData("reminders", "wrong", HttpStatusCode.Unauthorized)]
    [InlineData("reminders", Secret, HttpStatusCode.NoContent)]
    [InlineData("recurring-invoices", null, HttpStatusCode.Unauthorized)]
    [InlineData("recurring-invoices", "wrong", HttpStatusCode.Unauthorized)]
    [InlineData("recurring-invoices", Secret, HttpStatusCode.NoContent)]
    public async Task Job_endpoint_requires_the_configured_secret(string job, string? secret, HttpStatusCode expected)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var configured = factory.WithWebHostBuilder(builder => builder.UseSetting("Jobs:Secret", Secret));
        using var client = configured.CreateClient();

        var response = await client.SendAsync(JobRequest(job, secret));

        Assert.Equal(expected, response.StatusCode);
    }

    [Theory]
    [InlineData("0", HttpStatusCode.TooManyRequests)]
    [InlineData("1", HttpStatusCode.Unauthorized)]
    public async Task Rate_limit_follows_the_visitor_only_when_a_proxy_is_trusted(string forwardLimit, HttpStatusCode secondVisitor)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var configured = factory.WithWebHostBuilder(builder =>
        {
            builder.UseSetting("RateLimiting:PermitLimit", "1");
            builder.UseSetting("ForwardedHeaders:ForwardLimit", forwardLimit);
        });
        using var client = configured.CreateClient();

        async Task<HttpStatusCode> LoginFromAsync(string ip)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
            {
                Content = JsonContent.Create(new LoginRequest("nobody@example.com", "Password1", false)),
            };
            request.Headers.Add("X-Forwarded-For", ip);
            return (await client.SendAsync(request)).StatusCode;
        }

        Assert.Equal(HttpStatusCode.Unauthorized, await LoginFromAsync("203.0.113.1"));
        Assert.Equal(secondVisitor, await LoginFromAsync("203.0.113.2"));
    }
}
