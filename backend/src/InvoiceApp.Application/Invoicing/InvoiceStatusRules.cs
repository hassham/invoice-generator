using InvoiceApp.Domain.Invoicing;

namespace InvoiceApp.Application.Invoicing;

/// <summary>
/// FSD sections 54/108: Overdue and Sent are computed conditions, never values written to the
/// stored Status column. Overdue: not Paid/Cancelled, due date passed and a balance remains.
/// Sent: an otherwise Draft invoice that has been emailed or marked as issued (Invoice.IssuedAt).
/// Overdue wins over Sent. Used wherever a caller-facing status is read. The EF Core LINQ
/// projections in InvoiceService.ListAsync, DashboardService and DocumentListService can't call
/// this method directly (arbitrary method calls don't translate to SQL), so they inline the same
/// conditions - keep them in sync if these rules ever change.
/// </summary>
public static class InvoiceStatusRules
{
    public static bool IsEffectivelyOverdue(InvoiceStatus status, DateOnly dueDate, decimal amountDue, DateOnly today) =>
        status != InvoiceStatus.Paid && status != InvoiceStatus.Cancelled && dueDate < today && amountDue > 0;

    public static InvoiceStatus DetermineEffectiveStatus(InvoiceStatus status, DateOnly dueDate, decimal amountDue, DateTimeOffset? issuedAt, DateOnly today)
    {
        if (IsEffectivelyOverdue(status, dueDate, amountDue, today))
        {
            return InvoiceStatus.Overdue;
        }

        return status == InvoiceStatus.Draft && issuedAt is not null ? InvoiceStatus.Sent : status;
    }
}
