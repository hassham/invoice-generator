namespace InvoiceApp.Application.Invoicing;

/// <summary>IG-212: the fields docs/PRD.md section 11 lists - "User enters: Recipient, CC,
/// Subject, Message." The PDF attachment and hosted invoice link are added automatically, not
/// supplied by the caller. A request that leaves out "to" or "cc" (or sends null) arrives with an
/// empty list, so the validator answers with a 400 and nothing downstream sees a null list.</summary>
public sealed record InvoiceEmailRequest(
    IReadOnlyList<string> To,
    IReadOnlyList<string> Cc,
    string Subject,
    string Message)
{
    public IReadOnlyList<string> To { get; init; } = To ?? [];

    public IReadOnlyList<string> Cc { get; init; } = Cc ?? [];
}
