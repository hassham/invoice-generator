using System.Text.Json.Serialization;
using InvoiceApp.Api;
using InvoiceApp.Api.Diagnostics;
using InvoiceApp.Api.Endpoints;
using InvoiceApp.Infrastructure.Audit;
using InvoiceApp.Infrastructure.Authentication;
using InvoiceApp.Infrastructure.Businesses;
using InvoiceApp.Infrastructure.Catalog;
using InvoiceApp.Infrastructure.Configuration;
using InvoiceApp.Infrastructure.Customers;
using InvoiceApp.Api.Services;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Infrastructure.Dashboard;
using InvoiceApp.Infrastructure.Documents;
using InvoiceApp.Infrastructure.Email;
using InvoiceApp.Infrastructure.Estimates;
using InvoiceApp.Infrastructure.Reporting;
using InvoiceApp.Infrastructure.HealthChecks;
using InvoiceApp.Infrastructure.Invoicing;
using InvoiceApp.Infrastructure.Payments;
using InvoiceApp.Infrastructure.Persistence;
using InvoiceApp.Infrastructure.Purchasing;
using InvoiceApp.Infrastructure.RateLimiting;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpLogging;

// IG-43: required once at startup or QuestPDF throws on first use. Community is free for
// organizations under $1M USD annual gross revenue - worth revisiting if that changes.
QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

// Loads backend/src/InvoiceApp.Api/.env (gitignored - see .gitignore's existing "Environment
// files" section and .env.example for the template) into process environment variables, before
// WebApplication.CreateBuilder's own AddEnvironmentVariables() source reads them. Keys use ASP.NET
// Core's standard "__" nesting (e.g. Email__Host -> configuration key "Email:Host") - the same
// convention docs/SAD.md section 67 already anticipated. Silently a no-op with no .env present, so
// deployed environments (real env vars/secrets manager) and this app's own CI/tests are unaffected.
if (File.Exists(".env"))
{
    DotNetEnv.Env.Load();
}

var builder = WebApplication.CreateBuilder(args);

// Structured logging (docs/SAD.md section 76): scopes must be rendered for the correlation ID
// (section 78) added by CorrelationIdMiddleware to actually appear in log output - the default
// console formatter does not include them otherwise.
builder.Logging.AddSimpleConsole(options => options.IncludeScopes = true);

builder.Services.AddInfrastructureConfiguration(builder.Configuration);
builder.Services.AddInfrastructurePersistence();
builder.Services.AddInfrastructureAuthentication(builder.Configuration);
builder.Services.AddInfrastructureAudit();
builder.Services.AddInfrastructureBusinesses();
builder.Services.AddInfrastructureCustomers();
builder.Services.AddInfrastructureCatalog();
builder.Services.AddInfrastructureInvoicing();
builder.Services.AddInfrastructureEstimates();
builder.Services.AddInfrastructureEmail(builder.Configuration);
builder.Services.AddInfrastructurePayments(builder.Configuration);
builder.Services.AddInfrastructurePurchasing();
builder.Services.AddInfrastructureDocuments();
// IG-311: registered here rather than in Infrastructure because the implementation needs the PDF
// renderer and the email message builder, which only the composition root may reference.
builder.Services.AddScoped<IInvoiceEmailDispatcher, InvoiceEmailDispatcher>();
builder.Services.AddInfrastructureDashboard();
builder.Services.AddReportingServices();
builder.Services.AddInfrastructureRateLimiting(builder.Configuration);
builder.Services.AddInfrastructureHealthChecks();
builder.Services.AddProxyHeaders();

// IG-39: the templates endpoint is this app's first browser-based frontend-to-backend call, so no
// CORS policy existed until now. Matches the frontend's own default dev origin
// (NEXT_PUBLIC_SITE_URL in frontend/app/layout.tsx).
// IG-43: Content-Disposition must be explicitly exposed - it isn't in the CORS safelist browsers
// grant JS by default, so frontend/lib/invoicePdf.ts's fetch() couldn't read the filename from it
// without this, silently falling back to a generic name.
// IG-26: AllowCredentials() is required now that the frontend login/signup pages send
// credentials: "include" - without it the browser strips the Set-Cookie response header on
// cross-origin auth calls and the session cookie never persists, even though the login call
// itself still returns 200. Only compatible with an explicit allow-list of origins, never
// AllowAnyOrigin().
// IG-305: a single hardcoded "http://localhost:3000" broke every fetch whenever the frontend dev
// server landed on a different port (Next.js auto-increments past 3000 when it's already taken).
// In Development, allow any localhost/127.0.0.1 origin regardless of port instead of guessing a
// fixed port list - still safe with AllowCredentials() because SetIsOriginAllowed reflects back
// only the specific requesting origin, never a wildcard. Non-Development environments keep an
// explicit configured allow-list (Cors:AllowedOrigins, falling back to Frontend:BaseUrl).
const string FrontendCorsPolicy = "Frontend";
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? new[] { builder.Configuration["Frontend:BaseUrl"] ?? "http://localhost:3000" };
builder.Services.AddCors(options =>
{
    options.AddPolicy(FrontendCorsPolicy, policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.SetIsOriginAllowed(origin =>
                Uri.TryCreate(origin, UriKind.Absolute, out var uri) && uri.Host is "localhost" or "127.0.0.1");
        }
        else
        {
            policy.WithOrigins(configuredOrigins);
        }

        policy.AllowAnyHeader().AllowAnyMethod().AllowCredentials().WithExposedHeaders("Content-Disposition");
    });
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

// IG-72 / FSD section 124 (Monitoring): GlobalExceptionHandler already logs every *failed*
// request with full detail, but nothing previously logged successful requests at all - meaning
// "login success/failure trends" and "PDF generation success" (both explicitly named in the FSD)
// had no success side to compare failures against. Fields are deliberately minimal - method, path,
// status, duration only - explicitly excluding headers/request-response bodies/cookies, which
// ASP.NET Core's HttpLogging defaults would otherwise include and which would leak the session
// cookie and register/login's own password fields straight into the log (FSD section 123: "Do not
// log: Passwords ... sensitive credentials").
builder.Services.AddHttpLogging(options =>
{
    options.LoggingFields = HttpLoggingFields.RequestMethod | HttpLoggingFields.RequestPath
        | HttpLoggingFields.ResponseStatusCode | HttpLoggingFields.Duration;
});

// Serializes enums (e.g. DiscountType, TaxCalculationMethod on the invoice calculation endpoint)
// as their string name rather than the default numeric ordinal - readable JSON, and a reordered
// enum can't silently change what a client sends/receives.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

// Before anything that reads the client address, scheme or host.
app.UseForwardedHeaders();

// CorrelationIdMiddleware first (outermost): UseExceptionHandler still catches everything
// downstream regardless of this order, but registering it second means a caught exception is
// handled (and logged) *inside* the correlation logging scope rather than after it has already
// unwound past that scope and been disposed - otherwise GlobalExceptionHandler's own log entry
// would be missing the CorrelationId enrichment that every other log statement gets.
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseHttpLogging();
app.UseExceptionHandler();

app.UseCors(FrontendCorsPolicy);

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapAuthEndpoints();
app.MapInvoiceEndpoints();
app.MapRecurringScheduleEndpoints();
app.MapReminderRuleEndpoints();
app.MapReminderFailureEndpoints();
app.MapRecurringGenerationFailureEndpoints();
app.MapCreditNoteEndpoints();
app.MapEstimateEndpoints();
app.MapPublicInvoiceEndpoints();
app.MapPublicEstimateEndpoints();
app.MapTemplateEndpoints();
app.MapDocumentEndpoints();
app.MapCustomerEndpoints();
app.MapCatalogEndpoints();
app.MapPaymentEndpoints();
app.MapReceiptEndpoints();
app.MapPurchaseOrderEndpoints();
app.MapDashboardEndpoints();
app.MapBusinessEndpoints();
app.MapBusinessInvitationEndpoints();
app.MapStripeWebhookEndpoints();
app.MapJobEndpoints();

// Liveness: the process is running. No dependency checks - a dependency outage must not make the
// app look like it needs to be restarted.
app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = _ => false,
    ResponseWriter = HealthCheckResponseWriter.Write,
});

// Readiness: dependencies required to serve requests are available (docs/SAD.md section 80).
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains(InfrastructureHealthChecksExtensions.ReadyTag),
    ResponseWriter = HealthCheckResponseWriter.Write,
});

app.Run();

// Exposes the top-level-statement-generated Program class so WebApplicationFactory<Program> in
// InvoiceApp.Api.Tests can host this app in-process for real HTTP-pipeline authorization tests.
public partial class Program;
