namespace InvoiceApp.Domain.Invoicing;

/// <summary>
/// The stored status of an unpaid invoice is Draft whether or not it was sent: Invoice.IssuedAt
/// records that (IG-315). Sent and Overdue are computed from the stored values when an invoice is
/// read (InvoiceStatusRules) and are never written to the Status column.
/// </summary>
public enum InvoiceStatus
{
    Draft,
    PartiallyPaid,
    Paid,
    Overdue,
    Cancelled,
    Sent,
}
