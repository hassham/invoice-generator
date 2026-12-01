using InvoiceApp.Application.Audit;
using InvoiceApp.Application.Email;
using InvoiceApp.Application.Exceptions;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Application.Payments;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Domain.Invoicing;
using InvoiceApp.Domain.Payments;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace InvoiceApp.Infrastructure.Payments;

/// <summary>
/// IG-216: touches Invoice, Business and Payment directly via dbContext from within the Payments
/// module, same cross-entity precedent PaymentService.RecordAsync already established (loads and
/// updates Invoice despite living in Payments, not Invoicing).
/// </summary>
public sealed class HostedCheckoutService(
    ApplicationDbContext dbContext,
    IStripeCheckoutService stripeCheckoutService,
    IAuditLogService auditLogService,
    IEmailSender emailSender,
    ILogger<HostedCheckoutService> logger) : IHostedCheckoutService
{
    public async Task<CheckoutSessionDto> CreateSessionAsync(string token, string successUrl, string cancelUrl, CancellationToken cancellationToken)
    {
        var invoice = await LoadByPublicTokenAsync(token, cancellationToken);
        var business = await dbContext.Businesses.SingleAsync(b => b.Id == invoice.BusinessId, cancellationToken);

        if (business.StripeAccountId is not { } stripeAccountId)
        {
            throw new ConflictException("Online payment is not available for this invoice.");
        }

        // Same guard PaymentService.RecordAsync applies to a manually-recorded payment - a
        // Cancelled invoice never accepts a new payment, and a fully-paid one has nothing left to
        // charge for.
        if (invoice.Status == InvoiceStatus.Cancelled)
        {
            throw new ConflictException("This invoice has been cancelled and cannot be paid.");
        }

        if (invoice.AmountDue <= 0)
        {
            throw new ConflictException("This invoice has already been paid in full.");
        }

        var result = await stripeCheckoutService.CreateSessionAsync(
            new StripeCheckoutSessionRequest(
                stripeAccountId,
                invoice.Id,
                token,
                invoice.InvoiceNumber,
                invoice.Currency,
                invoice.AmountDue,
                successUrl,
                cancelUrl),
            cancellationToken);

        return new CheckoutSessionDto(result.Url);
    }

    public async Task<CheckoutConfirmationDto> ConfirmSessionAsync(string token, string sessionId, CancellationToken cancellationToken)
    {
        var invoice = await LoadByPublicTokenAsync(token, cancellationToken);
        var business = await dbContext.Businesses.SingleAsync(b => b.Id == invoice.BusinessId, cancellationToken);

        if (business.StripeAccountId is not { } stripeAccountId)
        {
            throw new ConflictException("Online payment is not available for this invoice.");
        }

        // Idempotent: a customer reloading the post-payment redirect must never record the same
        // Stripe payment twice - checked before calling Stripe at all, so a repeat confirmation is
        // just a cache hit against this invoice's own payment history.
        var alreadyRecorded = await dbContext.Payments.AnyAsync(p => p.StripeCheckoutSessionId == sessionId, cancellationToken);
        if (alreadyRecorded)
        {
            return new CheckoutConfirmationDto(true, ToHostedDto(invoice, business));
        }

        var status = await stripeCheckoutService.GetSessionStatusAsync(stripeAccountId, sessionId, cancellationToken);

        // The session must be both genuinely paid and bound to this exact invoice (metadata set at
        // creation - IStripeCheckoutService's own doc comment) - a session id for a different
        // invoice, even under the same connected account, must never confirm this one.
        if (!status.IsPaid || status.PublicTokenMetadata != token)
        {
            return new CheckoutConfirmationDto(false, ToHostedDto(invoice, business));
        }

        await RecordPaymentIfNewAsync(invoice, business, sessionId, status.AmountTotal, status.PayerEmail, cancellationToken);

        return new CheckoutConfirmationDto(true, ToHostedDto(invoice, business));
    }

    /// <summary>IG-217: the webhook handler has already verified the event's signature and
    /// extracted publicToken from the session's own Stripe-held metadata before calling this - so,
    /// unlike ConfirmSessionAsync, there's no caller-supplied token to cross-check the session
    /// against (the token itself came from the trusted event). A webhook for a token that no
    /// longer resolves to a real invoice (stale/deleted) is silently ignored rather than throwing -
    /// Stripe would otherwise retry indefinitely for something this app can never resolve.</summary>
    public async Task HandleWebhookPaymentAsync(string publicToken, string sessionId, decimal? amountTotal, bool isPaid, string? payerEmail, CancellationToken cancellationToken)
    {
        if (!isPaid)
        {
            return;
        }

        var invoice = await dbContext.Invoices.SingleOrDefaultAsync(i => i.PublicToken == publicToken && !i.IsDeleted, cancellationToken);
        if (invoice is null)
        {
            return;
        }

        var business = await dbContext.Businesses.SingleAsync(b => b.Id == invoice.BusinessId, cancellationToken);

        await RecordPaymentIfNewAsync(invoice, business, sessionId, amountTotal, payerEmail, cancellationToken);
    }

    /// <summary>Shared by both the redirect-based confirmation and the webhook - the single place
    /// idempotency (unique StripeCheckoutSessionId) and the overpayment-safe amount clamp are
    /// enforced, regardless of which path a given payment gets reconciled through first. Also the
    /// single place IG-218's receipt email fires from, so a payment recorded via either path always
    /// gets one.</summary>
    private async Task RecordPaymentIfNewAsync(Invoice invoice, Business business, string sessionId, decimal? verifiedAmountTotal, string? payerEmail, CancellationToken cancellationToken)
    {
        var alreadyRecorded = await dbContext.Payments.AnyAsync(p => p.StripeCheckoutSessionId == sessionId, cancellationToken);
        if (alreadyRecorded || invoice.AmountDue <= 0)
        {
            return;
        }

        // Clamped to the invoice's own outstanding balance, not trusted verbatim from Stripe - the
        // balance could have shifted (e.g. a manual payment recorded concurrently, or the other of
        // the confirm/webhook paths racing this one) between Checkout session creation and this
        // reconciliation, and this must never push AmountDue negative, mirroring
        // PaymentService.RecordAsync's own overpayment invariant.
        var amount = Math.Min(verifiedAmountTotal ?? invoice.AmountDue, invoice.AmountDue);

        var payment = new Payment
        {
            Id = Guid.NewGuid(),
            InvoiceId = invoice.Id,
            PaymentDate = DateOnly.FromDateTime(DateTimeOffset.UtcNow.Date),
            Amount = amount,
            PaymentMethod = PaymentMethod.Card,
            Reference = null,
            Notes = null,
            CreatedAt = DateTimeOffset.UtcNow,
            CreatedBy = null,
            StripeCheckoutSessionId = sessionId,
        };
        dbContext.Payments.Add(payment);

        invoice.AmountPaid += amount;
        invoice.AmountDue = invoice.TotalAmount - invoice.AmountPaid;
        invoice.Status = invoice.AmountDue <= 0 ? InvoiceStatus.Paid : InvoiceStatus.PartiallyPaid;
        invoice.UpdatedAt = DateTimeOffset.UtcNow;

        await auditLogService.RecordAsync(
            null,
            invoice.BusinessId,
            "Payment",
            payment.Id,
            "Payment received via Stripe Checkout",
            new { invoice.InvoiceNumber, payment.Amount },
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        // IG-218 AC: a failed receipt send must never affect the already-recorded payment above -
        // deliberately the one place in this codebase that logs and swallows rather than following
        // InvoiceEndpoints.SendEmailAsync's rethrow precedent, since that precedent exists so an
        // account owner can see/retry a failed send in their own email history UI, which has no
        // equivalent here (no user is waiting on this HTTP response for a receipt).
        if (payerEmail is not null)
        {
            try
            {
                var message = PaymentReceiptEmailMessageBuilder.Build(payerEmail, business.BusinessName, invoice.InvoiceNumber, amount, invoice.Currency, business.Email);
                await emailSender.SendAsync(message, cancellationToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Failed to send payment receipt email for invoice {InvoiceNumber}", invoice.InvoiceNumber);
            }
        }
    }

    private async Task<Invoice> LoadByPublicTokenAsync(string token, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            throw new NotFoundException("Invoice not found.");
        }

        var invoice = await dbContext.Invoices.SingleOrDefaultAsync(i => i.PublicToken == token && !i.IsDeleted, cancellationToken);
        return invoice ?? throw new NotFoundException("Invoice not found.");
    }

    private static HostedInvoiceDto ToHostedDto(Invoice invoice, Business business) => new(
        business.BusinessName,
        business.LogoUrl,
        invoice.InvoiceNumber,
        InvoiceStatusRules.DetermineEffectiveStatus(invoice.Status, invoice.DueDate, invoice.AmountDue, invoice.IssuedAt, DateOnly.FromDateTime(DateTimeOffset.UtcNow.Date)),
        invoice.IssueDate,
        invoice.DueDate,
        invoice.Currency,
        invoice.TotalAmount,
        invoice.AmountDue,
        true);
}
