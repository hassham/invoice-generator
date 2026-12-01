using System.Globalization;
using System.Text.Json;
using InvoiceApp.Application.Documents;
using InvoiceApp.Application.Formatting;
using InvoiceApp.Application.Invoicing;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Domain.Invoicing;
using InvoiceApp.Infrastructure.Businesses;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace InvoiceApp.Infrastructure.Invoicing;

public sealed class CreditNoteService(ApplicationDbContext dbContext) : ICreditNoteService
{
    public async Task<CreditNoteDto> CreateAsync(
        Guid userId,
        Guid businessId,
        CreateCreditNoteCommand command,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var invoice = await dbContext.Invoices
            .FirstOrDefaultAsync(i => i.Id == command.InvoiceId && i.BusinessId == businessId && !i.IsDeleted, cancellationToken);

        if (invoice == null)
            throw new InvalidOperationException("Invoice not found.");

        // IG-309 / IG-234 AC 3. Two thresholds, deliberately different in kind:
        //
        // - Above the invoice's remaining amount due is *allowed with explicit confirmation*. This
        //   is a real case, not an error: an invoice paid in full has nothing due, and refunding
        //   it needs a credit note for the full amount.
        // - Above the invoice's original total is *always refused*. Product decision 2026-10-09:
        //   confirmation should let someone credit more than is outstanding, never more than the
        //   document was ever worth. Without that ceiling a mistyped 10,000 against a 500 invoice
        //   becomes a valid accounting document and the dialog is the only thing standing in the
        //   way.
        if (command.Amount <= 0)
            throw new ArgumentException("Credit note amount must be greater than zero.");

        if (command.Amount > invoice.TotalAmount)
            throw new ArgumentException(
                $"Credit note amount cannot exceed the invoice total of {DisplayFormat.Money(invoice.TotalAmount, invoice.Currency)}.");

        if (command.Amount > invoice.AmountDue && !command.ConfirmedOverAmountDue)
            throw new ArgumentException(
                $"Credit note amount exceeds the invoice amount due of {DisplayFormat.Money(invoice.AmountDue, invoice.Currency)}. Confirm to credit more than is outstanding.");

        var creditNoteNumber = await GenerateNextCreditNoteNumberAsync(dbContext, business, cancellationToken);

        var creditNote = new CreditNote
        {
            Id = Guid.NewGuid(),
            BusinessId = businessId,
            InvoiceId = command.InvoiceId,
            CustomerId = invoice.CustomerId,
            CreditNoteNumber = creditNoteNumber,
            IssueDate = DateOnly.FromDateTime(DateTime.UtcNow),
            Reason = command.Reason,
            Currency = invoice.Currency,
            Amount = command.Amount,
            Notes = command.Notes ?? string.Empty,
            SellerSnapshot = invoice.SellerSnapshot,
            CustomerSnapshot = invoice.CustomerSnapshot,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        dbContext.CreditNotes.Add(creditNote);
        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToDto(creditNote);
    }

    public async Task<List<CreditNoteDto>> ListByInvoiceAsync(
        Guid userId,
        Guid businessId,
        Guid invoiceId,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var creditNotes = await dbContext.CreditNotes
            .Where(cn => cn.InvoiceId == invoiceId && cn.BusinessId == businessId && !cn.IsDeleted)
            .OrderByDescending(cn => cn.CreatedAt)
            .ToListAsync(cancellationToken);

        return creditNotes.Select(MapToDto).ToList();
    }

    public async Task<List<CreditNoteDto>> ListByBusinessAsync(
        Guid userId,
        Guid businessId,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var creditNotes = await dbContext.CreditNotes
            .Where(cn => cn.BusinessId == businessId && !cn.IsDeleted)
            .OrderByDescending(cn => cn.CreatedAt)
            .ToListAsync(cancellationToken);

        return creditNotes.Select(MapToDto).ToList();
    }

    public async Task<CreditNoteDto> GetAsync(
        Guid userId,
        Guid businessId,
        Guid creditNoteId,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var creditNote = await dbContext.CreditNotes
            .FirstOrDefaultAsync(cn => cn.Id == creditNoteId && cn.BusinessId == businessId && !cn.IsDeleted, cancellationToken);

        if (creditNote == null)
            throw new InvalidOperationException("Credit note not found.");

        return MapToDto(creditNote);
    }

    public async Task DeleteAsync(
        Guid userId,
        Guid businessId,
        Guid creditNoteId,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var creditNote = await dbContext.CreditNotes
            .FirstOrDefaultAsync(cn => cn.Id == creditNoteId && cn.BusinessId == businessId && !cn.IsDeleted, cancellationToken);

        if (creditNote == null)
            throw new InvalidOperationException("Credit note not found.");

        creditNote.IsDeleted = true;
        creditNote.DeletedAt = DateTimeOffset.UtcNow;
        creditNote.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// IG-308 / IG-234 AC 1 ("reuses the existing document editor/template engine"): a credit note
    /// renders through the very same <c>InvoicePdfDocument</c> as invoices, estimates and purchase
    /// orders, distinguished only by its DocumentTypeLabel - the IG-220/IG-306 precedent.
    ///
    /// Two things make a credit note the odd one out, and both are handled here rather than by
    /// bending the shared document:
    /// - It has no line items, only an Amount and a Reason, so it renders as a single line. This is
    ///   the first document type to use the shared engine without a real line-item collection.
    /// - It has no due date, so the due-date line is suppressed rather than filled with a stand-in.
    ///
    /// CounterpartyLabel stays at its "Bill to" default on purpose: unlike a purchase order, a
    /// credit note really is addressed to the customer.
    /// </summary>
    public async Task<InvoicePdfRequest> GetPdfRequestAsync(
        Guid userId,
        Guid businessId,
        Guid creditNoteId,
        CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId)
            .FirstOrDefaultAsync(b => b.Id == businessId, cancellationToken);

        if (business == null)
            throw new InvalidOperationException("Business not found or access denied.");

        var creditNote = await dbContext.CreditNotes
            .FirstOrDefaultAsync(cn => cn.Id == creditNoteId && cn.BusinessId == businessId && !cn.IsDeleted, cancellationToken);

        if (creditNote == null)
            throw new InvalidOperationException("Credit note not found.");

        // The snapshots were copied from the invoice at creation, so they carry the invoice's own
        // payload shape. Declared privately here for the same reason InvoiceService and
        // EstimateService each declare their own copy rather than sharing one.
        var seller = JsonSerializer.Deserialize<SellerSnapshotPayload>(creditNote.SellerSnapshot);
        var customer = JsonSerializer.Deserialize<CustomerSnapshotPayload>(creditNote.CustomerSnapshot);

        return new InvoicePdfRequest(
            creditNote.CreditNoteNumber,
            creditNote.IssueDate,
            // Never rendered - ShowDueDate is false below - but the parameter is positional and
            // non-nullable, so it has to be something. The issue date is the least surprising
            // value for anything that reads the request object itself.
            creditNote.IssueDate,
            null,
            creditNote.Currency,
            seller?.Text ?? string.Empty,
            customer?.Text ?? string.Empty,
            null,
            // The reason the credit was issued is the only description a credit note has, so it
            // becomes the single line's description and the amount becomes its unit price.
            [new InvoicePdfLineItem(creditNote.Reason, 1, null, creditNote.Amount, 0, 0)],
            DiscountType.None,
            null,
            TaxCalculationMethod.Exclusive,
            string.IsNullOrWhiteSpace(creditNote.Notes) ? null : creditNote.Notes,
            null,
            null,
            null,
            null,
            null,
            null,
            "Credit Note",
            "Bill to",
            ShowDueDate: false);
    }

    private sealed record SellerSnapshotPayload(string Text);

    private sealed record CustomerSnapshotPayload(string Text, string? ShipTo);

    private async Task<string> GenerateNextCreditNoteNumberAsync(
        ApplicationDbContext dbContext,
        Business business,
        CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // IG-310: `CN-{yyyyMMdd}-{seq:D3}`, the same shape as `RCP-` and `PO-`. The old format
        // embedded the business's 32-character guid, making the number 46 characters long and
        // unreadable - and, once the credit note PDF existed (IG-308), it wrapped across three
        // lines in the document-number slot. The guid carried no information for the reader
        // either: the number is already scoped to one business by the unique index below.
        //
        // Numbers already issued are deliberately left as they are. An accounting reference should
        // not change under someone, and old numbers simply do not match this prefix, so they are
        // excluded from the sequence rather than colliding with it. The two formats coexist; only
        // new credit notes get the short one.
        var prefix = $"CN-{today.ToString("yyyyMMdd", CultureInfo.InvariantCulture)}-";

        // Read the sequence back from the numbers already issued, including soft-deleted ones,
        // rather than counting live rows: a count that filters out IsDeleted hands the next credit
        // note a number a deleted one already used, so one accounting number would point at two
        // documents. Backed by the unique (business_id, credit_note_number) index so a genuine
        // concurrent collision fails loudly instead of duplicating (IG-234).
        var issued = await dbContext.CreditNotes
            .Where(cn => cn.BusinessId == business.Id && cn.CreditNoteNumber.StartsWith(prefix))
            .Select(cn => cn.CreditNoteNumber)
            .ToListAsync(cancellationToken);

        var nextSequence = issued
            .Select(number => int.TryParse(number[prefix.Length..], NumberStyles.None, CultureInfo.InvariantCulture, out var sequence) ? sequence : 0)
            .DefaultIfEmpty(0)
            .Max() + 1;

        return $"{prefix}{nextSequence:D3}";
    }

    private static CreditNoteDto MapToDto(CreditNote creditNote)
    {
        return new CreditNoteDto(
            creditNote.Id,
            creditNote.InvoiceId,
            creditNote.CustomerId,
            creditNote.CreditNoteNumber,
            creditNote.IssueDate,
            creditNote.Reason,
            creditNote.Currency,
            creditNote.Amount,
            creditNote.Notes,
            creditNote.CreatedAt);
    }
}
