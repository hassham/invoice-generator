using InvoiceApp.Domain.Customers;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace InvoiceApp.Infrastructure.Customers;

/// <summary>Who a saved invoice or estimate is billed to before the current save.</summary>
internal sealed record CurrentBilling(Guid CustomerId, string? BillTo);

/// <summary>
/// IG-193 replaced structured customer fields with one free-text block, but the DB's `customer_id`
/// FK needs a real Customer row (IG-55). Used when a save names no customer id: the block's first
/// line is treated as the customer's name and matched case-insensitively against this business's
/// customers, by business name, or by contact name for a customer who has no business name. With no
/// match a customer is created, and any remaining lines are kept as their Notes so nothing typed is
/// lost. An existing customer is never overwritten.
///
/// An already saved document keeps its customer unless the person changes who it is billed to: the
/// first line differs from the saved one and either names another customer or no longer mentions
/// the saved name at all. Its text is a snapshot, so it need not match the customer record any more.
/// </summary>
internal static class BillToCustomerResolver
{
    private const int MaxNameLength = 200;

    public static async Task<Guid> ResolveAsync(
        ApplicationDbContext dbContext,
        Guid businessId,
        string billTo,
        CurrentBilling? current,
        CancellationToken cancellationToken)
    {
        var lines = Lines(billTo);
        var name = Truncate(lines.Length > 0 ? lines[0] : billTo.Trim());
        var savedName = Lines(current?.BillTo ?? string.Empty).Select(Truncate).FirstOrDefault();

        if (current is not null && SameName(name, savedName))
        {
            return current.CustomerId;
        }

        var lowerName = name.ToLowerInvariant();
        var customers = dbContext.Customers.Where(customer => customer.BusinessId == businessId);
        var match =
            await customers.FirstOrDefaultAsync(
                customer => customer.BusinessName != null && customer.BusinessName.ToLower() == lowerName,
                cancellationToken)
            ?? await customers.FirstOrDefaultAsync(
                customer => (customer.BusinessName == null || customer.BusinessName == "")
                    && customer.ContactName != null && customer.ContactName.ToLower() == lowerName,
                cancellationToken);
        if (match is not null)
        {
            return match.Id;
        }

        // For example an "Attn:" line typed above the name.
        if (current is not null && lines.Any(line => SameName(Truncate(line), savedName)))
        {
            return current.CustomerId;
        }

        var now = DateTimeOffset.UtcNow;
        var created = new Customer
        {
            Id = Guid.NewGuid(),
            BusinessId = businessId,
            BusinessName = name,
            Notes = lines.Length > 1 ? string.Join("\n", lines.Skip(1)) : null,
            IsArchived = false,
            CreatedAt = now,
            UpdatedAt = now,
        };
        dbContext.Customers.Add(created);
        return created.Id;
    }

    private static string[] Lines(string text) =>
        text.Replace("\r\n", "\n").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    private static string Truncate(string name) => name.Length > MaxNameLength ? name[..MaxNameLength] : name;

    private static bool SameName(string name, string? other) => string.Equals(name, other, StringComparison.OrdinalIgnoreCase);
}
