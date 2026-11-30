using System.Net.Http.Json;
using System.Text.Json;
using InvoiceApp.Api.Tests.Authentication;
using InvoiceApp.Application.Customers;
using InvoiceApp.Application.Estimates;
using InvoiceApp.Application.Identity;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Domain.Invoicing;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace InvoiceApp.Api.Tests.Customers;

/// <summary>
/// The saved invoice and estimate screens send no customer id, only the Bill To text. Saving must
/// not move a document to a different or new customer unless the person changes who it is billed to.
/// </summary>
public class SavedDocumentCustomerTests
{
    private const string Invoices = "invoices";
    private const string Estimates = "estimates";

    [Theory]
    [InlineData(Invoices)]
    [InlineData(Estimates)]
    public async Task Resaving_a_contact_only_customers_document_keeps_the_customer(string kind)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-contact-only@example.com");
        var customer = await CreateCustomerAsync(client, null, "Casey Contact");
        var saved = await SaveAsync(client, kind, "Casey Contact", customerId: customer);

        var resaved = await SaveAsync(client, kind, "Casey Contact", saved.Id);

        Assert.Equal(customer, resaved.CustomerId);
        Assert.Equal(1, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices)]
    [InlineData(Estimates)]
    public async Task Resaving_after_the_customer_was_renamed_keeps_the_customer(string kind)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-renamed@example.com");
        var customer = await CreateCustomerAsync(client, "Old Name Pty Ltd", null);
        var saved = await SaveAsync(client, kind, "Old Name Pty Ltd", customerId: customer);
        var renamed = await client.PutAsJsonAsync(
            $"{await DefaultBusinessRoutes.CustomersRouteAsync(client)}/{customer}",
            CustomerNamed("New Name Pty Ltd", null));
        renamed.EnsureSuccessStatusCode();

        var resaved = await SaveAsync(client, kind, "Old Name Pty Ltd", saved.Id);

        Assert.Equal(customer, resaved.CustomerId);
        Assert.Equal(1, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices, "acme pty ltd\n2 New Street")]
    [InlineData(Estimates, "acme pty ltd\n2 New Street")]
    [InlineData(Invoices, "Attn: Accounts\nAcme Pty Ltd\n1 Old Street")]
    [InlineData(Estimates, "Attn: Accounts\nAcme Pty Ltd\n1 Old Street")]
    public async Task Editing_around_the_customers_name_keeps_the_customer(string kind, string editedBillTo)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-edited@example.com");
        var customer = await CreateCustomerAsync(client, "Acme Pty Ltd", null);
        var saved = await SaveAsync(client, kind, "Acme Pty Ltd\n1 Old Street", customerId: customer);

        var resaved = await SaveAsync(client, kind, editedBillTo, saved.Id);

        Assert.Equal(customer, resaved.CustomerId);
        Assert.Equal(1, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices, "Beta Pty Ltd")]
    [InlineData(Estimates, "Beta Pty Ltd")]
    [InlineData(Invoices, "Beta Pty Ltd\nAcme Pty Ltd")]
    [InlineData(Estimates, "Beta Pty Ltd\nAcme Pty Ltd")]
    public async Task Naming_another_saved_customer_first_moves_the_document_to_them(string kind, string editedBillTo)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-switched@example.com");
        var acme = await CreateCustomerAsync(client, "Acme Pty Ltd", null);
        var beta = await CreateCustomerAsync(client, "Beta Pty Ltd", null);
        var saved = await SaveAsync(client, kind, "Acme Pty Ltd", customerId: acme);

        var resaved = await SaveAsync(client, kind, editedBillTo, saved.Id);

        Assert.Equal(beta, resaved.CustomerId);
        Assert.Equal(2, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices)]
    [InlineData(Estimates)]
    public async Task Replacing_the_name_with_an_unknown_one_creates_that_customer(string kind)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-replaced@example.com");
        var acme = await CreateCustomerAsync(client, "Acme Pty Ltd", null);
        var saved = await SaveAsync(client, kind, "Acme Pty Ltd\n1 Old Street", customerId: acme);

        var resaved = await SaveAsync(client, kind, "Gamma Pty Ltd\n1 Old Street", saved.Id);

        Assert.NotEqual(acme, resaved.CustomerId);
        Assert.Equal(2, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices)]
    [InlineData(Estimates)]
    public async Task A_typed_contact_name_reuses_the_contact_only_customer(string kind)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-typed-contact@example.com");
        var customer = await CreateCustomerAsync(client, null, "Casey Contact");

        var saved = await SaveAsync(client, kind, "casey contact\n1 Old Street");

        Assert.Equal(customer, saved.CustomerId);
        Assert.Equal(1, await CustomerCountAsync(factory));
    }

    [Theory]
    [InlineData(Invoices)]
    [InlineData(Estimates)]
    public async Task A_typed_name_prefers_a_business_name_and_ignores_a_businesss_contact(string kind)
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, $"{kind}-priority@example.com");
        var contactOnly = await CreateCustomerAsync(client, null, "Jordan Lee");
        var business = await CreateCustomerAsync(client, "Jordan Lee", null);
        var withContact = await CreateCustomerAsync(client, "Delta Pty Ltd", "Robin Park");

        var byName = await SaveAsync(client, kind, "Jordan Lee");
        var byContactOfBusiness = await SaveAsync(client, kind, "Robin Park");

        Assert.Equal(business, byName.CustomerId);
        Assert.NotEqual(contactOnly, byName.CustomerId);
        Assert.NotEqual(withContact, byContactOfBusiness.CustomerId);
    }

    private static async Task<HttpClient> RegisteredClientAsync(AuthenticatedRouteTestFactory factory, string email)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterAccountRequest(email, "Password1", "Password1", null));
        response.EnsureSuccessStatusCode();
        return client;
    }

    private static CustomerRequest CustomerNamed(string? businessName, string? contactName) => new(
        businessName, contactName, null, null, null, null, null, null, null, null, null, null);

    private static async Task<Guid> CreateCustomerAsync(HttpClient client, string? businessName, string? contactName)
    {
        var response = await client.PostAsJsonAsync(
            await DefaultBusinessRoutes.CustomersRouteAsync(client),
            CustomerNamed(businessName, contactName));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<(Guid Id, Guid CustomerId)> SaveAsync(
        HttpClient client, string kind, string billTo, Guid? documentId = null, Guid? customerId = null)
    {
        var route = await DefaultBusinessRoutes.RouteAsync(client, $"/{kind}");
        var number = $"DOC-{(documentId ?? Guid.NewGuid()):N}"[..20];
        var issued = new DateOnly(2030, 8, 1);
        var due = new DateOnly(2030, 8, 15);
        object request = kind == Invoices
            ? new InvoiceSaveRequest(
                number, issued, due, null, "AUD", "My Business", billTo, null,
                [new InvoiceSaveLineItem("Consulting", 1, null, 100, 10, 0)],
                DiscountType.None, null, TaxCalculationMethod.Exclusive, null, null, null, null, null, null, customerId)
            : new EstimateSaveRequest(
                number, issued, due, null, "AUD", "My Business", billTo, null,
                [new EstimateSaveLineItem("Consulting", 1, null, 100, 10, 0)],
                DiscountType.None, null, TaxCalculationMethod.Exclusive, null, null, null, null, null, null, customerId);

        var response = documentId is null
            ? await client.PostAsJsonAsync(route, request)
            : await client.PutAsJsonAsync($"{route}/{documentId}", request);
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (body.GetProperty("id").GetGuid(), body.GetProperty("customerId").GetGuid());
    }

    private static async Task<int> CustomerCountAsync(AuthenticatedRouteTestFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        return await db.Customers.CountAsync();
    }
}
