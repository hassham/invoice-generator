using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using InvoiceApp.Api.Tests.Authentication;
using InvoiceApp.Application.Dashboard;
using InvoiceApp.Application.Documents;
using InvoiceApp.Application.Identity;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Application.Payments;
using InvoiceApp.Application.Reporting;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Domain.Invoicing;
using InvoiceApp.Domain.Payments;

namespace InvoiceApp.Api.Tests.Invoicing;

/// <summary>An invoice that had been emailed to the customer (or marked as issued) still showed
/// Draft everywhere, including on the customer's own page.</summary>
public class InvoiceSentStatusTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static InvoiceSaveRequest Request(string invoiceNumber, string dueDate = "2099-01-16") => new(
        InvoiceNumber: invoiceNumber,
        IssueDate: DateOnly.Parse("2020-01-01"),
        DueDate: DateOnly.Parse(dueDate),
        Reference: null,
        Currency: "AUD",
        Seller: "My Business",
        Customer: "Acme Pty Ltd\n123 Main St",
        ShipTo: null,
        Items: [new InvoiceSaveLineItem("Consulting", 1, "Hour", 100, 10, 0)],
        InvoiceDiscountType: DiscountType.None,
        InvoiceDiscountValue: null,
        TaxCalculationMethod: TaxCalculationMethod.Exclusive,
        Notes: null,
        Terms: null,
        CustomInstructions: null,
        PaymentInstructions: null,
        TemplateId: null,
        TemplateCustomization: null);

    private static async Task<HttpClient> RegisteredClientAsync(AuthenticatedRouteTestFactory factory, string email)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/v1/auth/register", new RegisterAccountRequest(email, "Password1", "Password1", null));
        response.EnsureSuccessStatusCode();
        return client;
    }

    private static async Task<Guid> CreateAsync(HttpClient client, InvoiceSaveRequest request)
    {
        var response = await client.PostAsJsonAsync(await DefaultBusinessRoutes.InvoicesRouteAsync(client), request);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<InvoiceDto>(JsonOptions))!.Id;
    }

    private static async Task SendAsync(HttpClient client, Guid invoiceId)
    {
        var response = await client.PostAsJsonAsync(
            $"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}/{invoiceId}/send-email",
            new InvoiceEmailRequest(["customer@example.com"], [], "Your invoice", "Attached."));
        response.EnsureSuccessStatusCode();
    }

    private static async Task<InvoiceDetailDto> DetailAsync(HttpClient client, Guid invoiceId) =>
        (await client.GetFromJsonAsync<InvoiceDetailDto>($"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}/{invoiceId}", JsonOptions))!;

    private static async Task<IReadOnlyList<InvoiceListItemDto>> ListAsync(HttpClient client, string query = "") =>
        (await client.GetFromJsonAsync<InvoiceListResponse>($"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}{query}", JsonOptions))!.Items;

    [Fact]
    public async Task An_emailed_invoice_shows_as_sent_everywhere()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-email@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-SENT"));
        Assert.Equal(InvoiceStatus.Draft, (await DetailAsync(client, invoiceId)).Status);

        await SendAsync(client, invoiceId);

        Assert.Equal(InvoiceStatus.Sent, (await DetailAsync(client, invoiceId)).Status);
        Assert.Equal(InvoiceStatus.Sent, Assert.Single(await ListAsync(client)).Status);

        var dashboard = await client.GetFromJsonAsync<DashboardSummaryDto>(await DefaultBusinessRoutes.RouteAsync(client, "/dashboard/summary"), JsonOptions);
        Assert.Equal(InvoiceStatus.Sent, Assert.Single(dashboard!.RecentInvoices).Status);

        var documents = await client.GetFromJsonAsync<DocumentListResponse>(await DefaultBusinessRoutes.RouteAsync(client, "/documents"), JsonOptions);
        Assert.Equal("Sent", Assert.Single(documents!.Items).Status);

        var outstanding = await client.GetFromJsonAsync<List<OutstandingInvoiceDto>>(await DefaultBusinessRoutes.RouteAsync(client, "/reports/outstanding"), JsonOptions);
        Assert.Equal("Sent", Assert.Single(outstanding!).Status);
    }

    [Fact]
    public async Task The_customers_own_page_shows_sent_not_draft()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-hosted@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-HOSTED"));

        await SendAsync(client, invoiceId);

        var email = Assert.Single(factory.InvoiceEmailSender.SentMessages);
        var token = System.Text.RegularExpressions.Regex.Match(email.PlainTextBody, @"/i/([A-Za-z0-9_-]+)").Groups[1].Value;
        using var anonymous = factory.CreateClient();
        var hosted = await anonymous.GetFromJsonAsync<HostedInvoiceDto>($"/api/v1/public/invoices/{token}", JsonOptions);
        Assert.Equal(InvoiceStatus.Sent, hosted!.Status);
    }

    [Fact]
    public async Task Marking_as_issued_also_shows_as_sent()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-marked@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-MARKED"));

        var response = await client.PostAsync($"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}/{invoiceId}/mark-issued", null);

        Assert.Equal(InvoiceStatus.Sent, (await response.Content.ReadFromJsonAsync<InvoiceDetailDto>(JsonOptions))!.Status);
    }

    [Fact]
    public async Task The_status_filter_separates_sent_from_draft()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-filter@example.com");
        var sent = await CreateAsync(client, Request("INV-F-SENT"));
        await CreateAsync(client, Request("INV-F-DRAFT"));
        await SendAsync(client, sent);

        Assert.Equal("INV-F-SENT", Assert.Single(await ListAsync(client, "?status=Sent")).InvoiceNumber);
        Assert.Equal("INV-F-DRAFT", Assert.Single(await ListAsync(client, "?status=Draft")).InvoiceNumber);
    }

    [Fact]
    public async Task A_sent_invoice_past_its_due_date_shows_overdue()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-overdue@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-LATE", dueDate: "2020-01-02"));

        await SendAsync(client, invoiceId);

        Assert.Equal(InvoiceStatus.Overdue, (await DetailAsync(client, invoiceId)).Status);
        var overdue = await client.GetFromJsonAsync<List<OverdueInvoiceDto>>(await DefaultBusinessRoutes.RouteAsync(client, "/reports/overdue"), JsonOptions);
        Assert.Equal("Overdue", Assert.Single(overdue!).Status);
        Assert.Empty(await ListAsync(client, "?status=Sent"));
    }

    [Fact]
    public async Task A_cancelled_invoice_stays_cancelled_after_it_was_sent()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-cancelled@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-GONE"));
        await SendAsync(client, invoiceId);

        await client.PostAsync($"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}/{invoiceId}/cancel", null);

        Assert.Equal(InvoiceStatus.Cancelled, (await DetailAsync(client, invoiceId)).Status);
    }

    [Fact]
    public async Task Removing_the_only_payment_returns_a_sent_invoice_to_sent()
    {
        using var factory = new AuthenticatedRouteTestFactory();
        using var client = await RegisteredClientAsync(factory, "sent-payment@example.com");
        var invoiceId = await CreateAsync(client, Request("INV-PAY"));
        await SendAsync(client, invoiceId);
        var payments = $"{await DefaultBusinessRoutes.InvoicesRouteAsync(client)}/{invoiceId}/payments";

        var recorded = await client.PostAsJsonAsync(payments, new PaymentRequest(DateOnly.Parse("2020-01-05"), 10, PaymentMethod.Cash, null, null), JsonOptions);
        recorded.EnsureSuccessStatusCode();
        var result = await recorded.Content.ReadFromJsonAsync<PaymentRecordResult>(JsonOptions);
        Assert.Equal(InvoiceStatus.PartiallyPaid, result!.Invoice.Status);

        var deleted = await client.DeleteAsync($"{payments}/{result.Payment.Id}");
        deleted.EnsureSuccessStatusCode();

        Assert.Equal(InvoiceStatus.Sent, (await DetailAsync(client, invoiceId)).Status);
    }
}
