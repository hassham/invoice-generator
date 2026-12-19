using InvoiceApp.Domain.Audit;
using InvoiceApp.Domain.Businesses;
using InvoiceApp.Domain.Catalog;
using InvoiceApp.Domain.Customers;
using InvoiceApp.Domain.Documents;
using InvoiceApp.Domain.Estimates;
using InvoiceApp.Domain.Invoicing;
using InvoiceApp.Domain.Payments;
using InvoiceApp.Domain.Purchasing;
using InvoiceApp.Infrastructure.Identity;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace InvoiceApp.Infrastructure.Persistence;

public sealed class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options), IDataProtectionKeyContext
{
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    public DbSet<Business> Businesses => Set<Business>();

    public DbSet<BusinessMembership> BusinessMemberships => Set<BusinessMembership>();

    public DbSet<BusinessInvitation> BusinessInvitations => Set<BusinessInvitation>();

    public DbSet<Customer> Customers => Set<Customer>();

    public DbSet<CatalogItem> CatalogItems => Set<CatalogItem>();

    public DbSet<Invoice> Invoices => Set<Invoice>();

    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();

    public DbSet<InvoiceEmailLog> InvoiceEmailLogs => Set<InvoiceEmailLog>();

    public DbSet<Estimate> Estimates => Set<Estimate>();

    public DbSet<EstimateItem> EstimateItems => Set<EstimateItem>();

    public DbSet<EstimateEmailLog> EstimateEmailLogs => Set<EstimateEmailLog>();

    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<Template> Templates => Set<Template>();

    public DbSet<GeneratedDocument> GeneratedDocuments => Set<GeneratedDocument>();

    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    public DbSet<RecurringSchedule> RecurringSchedules => Set<RecurringSchedule>();

    public DbSet<ReminderRule> ReminderRules => Set<ReminderRule>();

    public DbSet<ReminderSent> RemindersSent => Set<ReminderSent>();

    public DbSet<ReminderFailure> ReminderFailures => Set<ReminderFailure>();

    public DbSet<RecurringGenerationFailure> RecurringGenerationFailures => Set<RecurringGenerationFailure>();

    public DbSet<CreditNote> CreditNotes => Set<CreditNote>();

    public DbSet<Receipt> Receipts => Set<Receipt>();

    public DbSet<PurchaseOrder> PurchaseOrders => Set<PurchaseOrder>();

    public DbSet<PurchaseOrderItem> PurchaseOrderItems => Set<PurchaseOrderItem>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.ApplyConfigurationsFromAssembly(typeof(ApplicationDbContext).Assembly);

        RenameIdentityTables(builder);
        builder.Entity<DataProtectionKey>().ToTable("data_protection_keys", "identity");
    }

    private static void RenameIdentityTables(ModelBuilder builder)
    {
        builder.Entity<ApplicationUser>().ToTable("users", "identity");
        builder.Entity<IdentityRole<Guid>>().ToTable("roles", "identity");
        builder.Entity<IdentityUserRole<Guid>>().ToTable("user_roles", "identity");
        builder.Entity<IdentityUserClaim<Guid>>().ToTable("user_claims", "identity");
        builder.Entity<IdentityUserLogin<Guid>>().ToTable("user_logins", "identity");
        builder.Entity<IdentityUserToken<Guid>>().ToTable("user_tokens", "identity");
        builder.Entity<IdentityRoleClaim<Guid>>().ToTable("role_claims", "identity");
    }
}
