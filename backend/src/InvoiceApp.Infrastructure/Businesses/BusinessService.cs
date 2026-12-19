using InvoiceApp.Application.Businesses;
using InvoiceApp.Application.Exceptions;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace InvoiceApp.Infrastructure.Businesses;

public sealed class BusinessService(ApplicationDbContext dbContext, IBusinessLogoStorage logoStorage) : IBusinessService
{
    public async Task<BusinessProfileDto> GetAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, cancellationToken);
        return ToDto(business);
    }

    public async Task<BusinessProfileDto> GetAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);
        return ToDto(business);
    }

    public async Task<List<BusinessProfileDto>> ListAsync(Guid userId, CancellationToken cancellationToken)
    {
        var businesses = await dbContext.AccessibleBusinesses(userId)
            .OrderBy(b => b.CreatedAt)
            .ToListAsync(cancellationToken);

        return businesses.Select(ToDto).ToList();
    }

    public async Task<BusinessProfileDto> CreateAsync(Guid userId, CreateBusinessRequest request, CancellationToken cancellationToken)
    {
        var business = new Business
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            BusinessName = request.BusinessName.Trim(),
            Country = request.Country.Trim().ToUpperInvariant(),
            DefaultCurrency = request.DefaultCurrency.Trim().ToUpperInvariant(),
            DefaultTaxRate = request.DefaultTaxRate,
            TaxCalculationMethod = request.TaxCalculationMethod,
            DefaultPaymentTerms = request.DefaultPaymentTerms,
            DefaultPaymentTermsDays = request.DefaultPaymentTerms == PaymentTermsOption.Custom ? request.DefaultPaymentTermsDays : null,
            InvoicePrefix = request.InvoicePrefix.Trim(),
            NextInvoiceNumber = 1,
            InvoiceNumberPadding = request.InvoiceNumberPadding,
            EstimatePrefix = request.EstimatePrefix.Trim(),
            NextEstimateNumber = 1,
            EstimateNumberPadding = request.EstimateNumberPadding,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        dbContext.Businesses.Add(business);
        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    public async Task<BusinessProfileDto> UpdateAsync(Guid userId, BusinessProfileRequest request, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, cancellationToken);
        return await UpdateCoreAsync(business, request, cancellationToken);
    }

    public async Task<BusinessProfileDto> UpdateAsync(Guid userId, Guid businessId, BusinessProfileRequest request, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);

        // IG-240: bank details are payment settings. Changing them needs the owner or an admin; a
        // restricted member may still edit the rest of the profile. Only an actual change is refused,
        // so a restricted member re-saving the form with the bank details untouched still succeeds.
        if (ChangesBankDetails(business, request))
        {
            await EnsurePaymentAdministratorAsync(userId, businessId, cancellationToken);
        }

        return await UpdateCoreAsync(business, request, cancellationToken);
    }

    /// <summary>IG-240: a business's payment settings may be changed only by its owner or an Admin member.
    /// A business the caller cannot access is 404 (same as every other route); one they can access but
    /// may not administer is 403.</summary>
    public async Task EnsurePaymentAdministratorAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var accessible = await dbContext.AccessibleBusinesses(userId).AnyAsync(b => b.Id == businessId, cancellationToken);
        if (!accessible)
        {
            throw new NotFoundException("Business not found.");
        }

        var administers = await dbContext.AdministeredBusinesses(userId).AnyAsync(b => b.Id == businessId, cancellationToken);
        if (!administers)
        {
            throw new ForbiddenException("Only the business owner or an admin can change payment settings.");
        }
    }

    private static bool ChangesBankDetails(Business business, BusinessProfileRequest request) =>
        business.BankName != NullIfEmpty(request.BankName)
        || business.BankAccountName != NullIfEmpty(request.BankAccountName)
        || business.BankAccountNumber != NullIfEmpty(request.BankAccountNumber)
        || business.BankRoutingCode != NullIfEmpty(request.BankRoutingCode);

    private async Task<BusinessProfileDto> UpdateCoreAsync(Business business, BusinessProfileRequest request, CancellationToken cancellationToken)
    {
        // IG-54 AC: "conflicting settings are rejected clearly" - a config change that would make
        // the *next* generated number collide with one that already exists for this business is
        // rejected outright, not silently left to surface as a save-time conflict much later.
        var trimmedPrefix = request.InvoicePrefix.Trim();
        var nextFormatted = FormatInvoiceNumber(trimmedPrefix, request.NextInvoiceNumber, request.InvoiceNumberPadding);
        var numberAlreadyExists = await dbContext.Invoices.AnyAsync(
            invoice => invoice.BusinessId == business.Id && invoice.InvoiceNumber == nextFormatted && !invoice.IsDeleted,
            cancellationToken);
        if (numberAlreadyExists)
        {
            throw new ConflictException($"An invoice numbered \"{nextFormatted}\" already exists - choose a different prefix or next number.");
        }

        business.BusinessName = request.BusinessName.Trim();
        business.LegalName = NullIfEmpty(request.LegalName);
        business.Email = NullIfEmpty(request.Email);
        business.Phone = NullIfEmpty(request.Phone);
        business.Website = NullIfEmpty(request.Website);
        business.AddressLine1 = NullIfEmpty(request.AddressLine1);
        business.AddressLine2 = NullIfEmpty(request.AddressLine2);
        business.City = NullIfEmpty(request.City);
        business.State = NullIfEmpty(request.State);
        business.PostalCode = NullIfEmpty(request.PostalCode);
        business.Country = request.Country.Trim().ToUpperInvariant();
        business.RegistrationNumber = NullIfEmpty(request.RegistrationNumber);
        business.TaxNumber = NullIfEmpty(request.TaxNumber);
        business.BankName = NullIfEmpty(request.BankName);
        business.BankAccountName = NullIfEmpty(request.BankAccountName);
        business.BankAccountNumber = NullIfEmpty(request.BankAccountNumber);
        business.BankRoutingCode = NullIfEmpty(request.BankRoutingCode);
        business.DefaultCurrency = request.DefaultCurrency.Trim().ToUpperInvariant();
        business.DefaultTaxRate = request.DefaultTaxRate;
        business.TaxCalculationMethod = request.TaxCalculationMethod;
        business.DefaultPaymentTerms = request.DefaultPaymentTerms;
        // "used when default_payment_terms = Custom" (docs/DATABASE_SCHEMA.md) - cleared for
        // every other option so a stale day count can't linger from a prior Custom selection.
        business.DefaultPaymentTermsDays = request.DefaultPaymentTerms == PaymentTermsOption.Custom ? request.DefaultPaymentTermsDays : null;
        business.DefaultInvoiceNotes = NullIfEmpty(request.DefaultInvoiceNotes);
        business.DefaultTermsAndConditions = NullIfEmpty(request.DefaultTermsAndConditions);
        business.DefaultTemplateId = request.DefaultTemplateId;
        business.InvoicePrefix = trimmedPrefix;
        business.NextInvoiceNumber = request.NextInvoiceNumber;
        business.InvoiceNumberPadding = request.InvoiceNumberPadding;
        // IG-320: null means "leave as it is" (see BusinessProfileRequest.OpenTrackingEnabled).
        if (request.OpenTrackingEnabled is { } openTrackingEnabled)
        {
            business.OpenTrackingEnabled = openTrackingEnabled;
        }
        business.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    public async Task<GeneratedInvoiceNumberDto> GenerateNextInvoiceNumberAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, cancellationToken);

        // IG-46 AC: "concurrent creation cannot produce duplicate numbers." A plain read-then-write
        // (read NextInvoiceNumber, increment in memory, SaveChanges) races under concurrent
        // requests - two callers can both read the same value before either commits. Verified this
        // is a real race, not a theoretical one: with the old read-then-write code, 30 concurrent
        // calls in BusinessServiceConcurrencyTests produced only 5 distinct numbers.
        //
        // A single UPDATE ... RETURNING statement is atomic by construction: Postgres serializes
        // concurrent UPDATEs against the same row via ordinary row-level locking, so each
        // concurrent caller gets a distinct, correctly-incremented value in one round trip, with no
        // explicit transaction or app-level locking needed. Bypasses the change tracker/SaveChanges
        // deliberately - this is the only write this method performs.
        //
        // .ToListAsync(), not .SingleAsync() - EF tries to translate SingleAsync's row-limit onto
        // the raw SQL as a composed subquery, which fails because UPDATE ... RETURNING isn't
        // composable the way a SELECT is ("non-composable SQL", confirmed by actually running this
        // against Postgres, not assumed).
        var allocatedNumbers = await dbContext.Database.SqlQueryRaw<int>(
            """
            UPDATE business.businesses
            SET next_invoice_number = next_invoice_number + 1, updated_at = {1}
            WHERE id = {0}
            RETURNING next_invoice_number - 1
            """,
            business.Id, DateTimeOffset.UtcNow)
            .ToListAsync(cancellationToken);
        var allocatedNumber = allocatedNumbers.Single();

        var formatted = FormatInvoiceNumber(business.InvoicePrefix, allocatedNumber, business.InvoiceNumberPadding);

        return new GeneratedInvoiceNumberDto(formatted);
    }

    /// <summary>IG-220: same atomic UPDATE...RETURNING reasoning as GenerateNextInvoiceNumberAsync
    /// above, against the independent Estimate* columns instead.</summary>
    public async Task<GeneratedEstimateNumberDto> GenerateNextEstimateNumberAsync(Guid userId, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, cancellationToken);

        var allocatedNumbers = await dbContext.Database.SqlQueryRaw<int>(
            """
            UPDATE business.businesses
            SET next_estimate_number = next_estimate_number + 1, updated_at = {1}
            WHERE id = {0}
            RETURNING next_estimate_number - 1
            """,
            business.Id, DateTimeOffset.UtcNow)
            .ToListAsync(cancellationToken);
        var allocatedNumber = allocatedNumbers.Single();

        var formatted = FormatInvoiceNumber(business.EstimatePrefix, allocatedNumber, business.EstimateNumberPadding);

        return new GeneratedEstimateNumberDto(formatted);
    }

    public async Task<BusinessProfileDto> UploadLogoAsync(Guid userId, Guid businessId, Stream content, string contentType, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);

        await logoStorage.SaveAsync(business.Id, content, contentType, cancellationToken);
        business.LogoUrl = $"/api/v1/business/logo/{business.Id}";
        business.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    public async Task<BusinessProfileDto> RemoveLogoAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);

        await logoStorage.DeleteAsync(business.Id, cancellationToken);
        business.LogoUrl = null;
        business.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    public async Task<BusinessProfileDto> ConnectStripeAsync(Guid userId, Guid businessId, string stripeAccountId, CancellationToken cancellationToken)
    {
        await EnsurePaymentAdministratorAsync(userId, businessId, cancellationToken);
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);

        business.StripeAccountId = stripeAccountId;
        business.StripeConnectedAt = DateTimeOffset.UtcNow;
        business.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    public async Task<BusinessProfileDto> DisconnectStripeAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        await EnsurePaymentAdministratorAsync(userId, businessId, cancellationToken);
        var business = await FindOwnedAsync(userId, businessId, cancellationToken);

        business.StripeAccountId = null;
        business.StripeConnectedAt = null;
        business.UpdatedAt = DateTimeOffset.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return ToDto(business);
    }

    private async Task<Business> FindOwnedAsync(Guid userId, CancellationToken cancellationToken) =>
        await dbContext.Businesses
            .Where(business => business.UserId == userId)
            .OrderBy(business => business.CreatedAt)
            .FirstAsync(cancellationToken);

    // IG-295: an id that exists but belongs to another account is reported exactly like one that
    // doesn't exist at all, so the API never confirms another account's business ids.
    private async Task<Business> FindOwnedAsync(Guid userId, Guid businessId, CancellationToken cancellationToken)
    {
        var business = await dbContext.AccessibleBusinesses(userId).FirstOrDefaultAsync(
            b => b.Id == businessId,
            cancellationToken);

        return business ?? throw new NotFoundException("Business not found.");
    }

    private static string? NullIfEmpty(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    /// <summary>FSD section 64: prefix + next number zero-padded to the configured width (e.g.
    /// "INV-" + 1001 padded to 4 -> "INV-1001").</summary>
    private static string FormatInvoiceNumber(string prefix, int nextNumber, int padding) =>
        $"{prefix}{nextNumber.ToString().PadLeft(padding, '0')}";

    private static BusinessProfileDto ToDto(Business business) => new(
        business.Id,
        business.BusinessName,
        business.LegalName,
        business.Email,
        business.Phone,
        business.Website,
        business.AddressLine1,
        business.AddressLine2,
        business.City,
        business.State,
        business.PostalCode,
        business.Country,
        business.RegistrationNumber,
        business.TaxNumber,
        business.BankName,
        business.BankAccountName,
        business.BankAccountNumber,
        business.BankRoutingCode,
        business.DefaultCurrency,
        business.DefaultTaxRate,
        business.TaxCalculationMethod,
        business.DefaultPaymentTerms,
        business.DefaultPaymentTermsDays,
        business.DefaultInvoiceNotes,
        business.DefaultTermsAndConditions,
        business.DefaultTemplateId,
        business.InvoicePrefix,
        business.NextInvoiceNumber,
        business.InvoiceNumberPadding,
        business.LogoUrl,
        business.StripeAccountId,
        business.CreatedAt,
        business.UpdatedAt,
        business.OpenTrackingEnabled);
}
