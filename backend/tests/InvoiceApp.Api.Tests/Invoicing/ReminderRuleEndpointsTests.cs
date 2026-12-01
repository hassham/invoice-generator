using System.Net;
using System.Net.Http.Json;
using InvoiceApp.Api.Tests.Authentication;
using InvoiceApp.Application.Identity;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace InvoiceApp.Api.Tests.Invoicing;

/// <summary>The "Initialize Default Rules" button answered 401 to everyone, including the owner, so
/// reminder rules could not be created at all.</summary>
public class ReminderRuleEndpointsTests
{
    private static async Task<HttpClient> RegisteredClientAsync(AuthenticatedRouteTestFactory factory, string email)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterAccountRequest(email, "Password1", "Password1", null));
        response.EnsureSuccessStatusCode();
        return client;
    }

    private static Task<string> RulesRouteAsync(HttpClient client) => DefaultBusinessRoutes.RouteAsync(client, "/reminder-rules");

    private static async Task<int> StoredRuleCountAsync(AuthenticatedRouteTestFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        return await db.ReminderRules.CountAsync();
    }

    [Fact]
    public async Task The_owner_can_create_the_default_rules()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "rules-owner@example.com");
        var route = await RulesRouteAsync(client);

        var response = await client.PostAsync($"{route}/initialize-defaults", null);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<List<ReminderRuleDto>>();
        Assert.Equal(5, created!.Count);
        var listed = await client.GetFromJsonAsync<List<ReminderRuleDto>>(route);
        Assert.Equal(5, listed!.Count);
    }

    [Fact]
    public async Task Another_account_cannot_create_rules_for_my_business()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var owner = await RegisteredClientAsync(factory, "rules-mine@example.com");
        var route = await RulesRouteAsync(owner);

        using var intruder = await RegisteredClientAsync(factory, "rules-intruder@example.com");
        var response = await intruder.PostAsync($"{route}/initialize-defaults", null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(0, await StoredRuleCountAsync(factory));
    }

    [Fact]
    public async Task Creating_the_defaults_twice_does_not_duplicate_them()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "rules-twice@example.com");
        var route = await RulesRouteAsync(client);

        await client.PostAsync($"{route}/initialize-defaults", null);
        var second = await client.PostAsync($"{route}/initialize-defaults", null);

        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.Equal(5, await StoredRuleCountAsync(factory));
    }

    /// <summary>A switched-off rule used to drop out of the list, so it could never be switched back
    /// on, and switching all of them off brought back a "create defaults" button that did nothing.</summary>
    [Fact]
    public async Task A_switched_off_rule_stays_listed_so_it_can_be_switched_on_again()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "rules-off@example.com");
        var route = await RulesRouteAsync(client);
        var created = await (await client.PostAsync($"{route}/initialize-defaults", null)).Content.ReadFromJsonAsync<List<ReminderRuleDto>>();
        var rule = created![0];

        var update = await client.PutAsJsonAsync($"{route}/{rule.Id}", new UpdateReminderRuleCommand(rule.EmailSubject, rule.EmailBody, false));
        update.EnsureSuccessStatusCode();

        var listed = await client.GetFromJsonAsync<List<ReminderRuleDto>>(route);
        Assert.Equal(5, listed!.Count);
        Assert.False(listed.Single(r => r.Id == rule.Id).IsActive);
    }
}
