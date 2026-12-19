using System.Security.Cryptography;
using System.Text;
using InvoiceApp.Infrastructure.Configuration;
using InvoiceApp.Infrastructure.Invoicing;
using Microsoft.Extensions.Options;

namespace InvoiceApp.Api.Endpoints;

/// <summary>
/// Lets an external scheduler run the daily jobs (see <see cref="JobOptions"/>). Not for browsers:
/// there is no session, only the shared secret in the X-Job-Secret header.
/// </summary>
public static class JobEndpoints
{
    private const string SecretHeader = "X-Job-Secret";

    // A scheduler may retry while the first call is still running; two passes at once would email
    // the same reminder twice. Per instance only, so the host must run a single instance.
    private static readonly SemaphoreSlim ReminderGate = new(1, 1);
    private static readonly SemaphoreSlim RecurringGate = new(1, 1);

    public static void MapJobEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/jobs/reminders", (HttpContext context, IOptions<JobOptions> options, ReminderSendingService job) =>
            RunAsync(context, options.Value, ReminderGate, job.ProcessRemindersAsync));

        app.MapPost("/api/v1/jobs/recurring-invoices", (HttpContext context, IOptions<JobOptions> options, RecurringInvoiceGenerationService job) =>
            RunAsync(context, options.Value, RecurringGate, job.ProcessRecurringSchedulesAsync));
    }

    private static async Task<IResult> RunAsync(
        HttpContext context,
        JobOptions options,
        SemaphoreSlim gate,
        Func<CancellationToken, Task> job)
    {
        if (string.IsNullOrWhiteSpace(options.Secret))
        {
            return Results.NotFound();
        }

        if (!CryptographicOperations.FixedTimeEquals(Hash(context.Request.Headers[SecretHeader].ToString()), Hash(options.Secret)))
        {
            return Results.Unauthorized();
        }

        await gate.WaitAsync(context.RequestAborted);
        try
        {
            // Deliberately not the request's token: a scheduler that gives up waiting must not
            // cancel a pass after emails have gone out but before that is recorded.
            await job(CancellationToken.None);
        }
        finally
        {
            gate.Release();
        }

        return Results.NoContent();
    }

    private static byte[] Hash(string value) => SHA256.HashData(Encoding.UTF8.GetBytes(value));
}
