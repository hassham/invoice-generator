using InvoiceApp.Domain.Documents;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace InvoiceApp.Infrastructure.Persistence.Configurations;

public sealed class TemplateConfiguration : IEntityTypeConfiguration<Template>
{
    public void Configure(EntityTypeBuilder<Template> builder)
    {
        builder.ToTable("templates", "document");

        builder.HasKey(template => template.Id);

        builder.Property(template => template.Name).HasMaxLength(100).IsRequired();
        builder.Property(template => template.TemplateCode).HasMaxLength(50).IsRequired();
        builder.Property(template => template.PreviewImage).HasMaxLength(500);
        builder.Property(template => template.IsPremium).IsRequired();
        builder.Property(template => template.IsActive).IsRequired();
        builder.Property(template => template.SortOrder).IsRequired();

        builder.HasIndex(template => template.TemplateCode).IsUnique();

        // Seeded via migration HasData (docs/DATABASE_SCHEMA.md section 9): the Templates page and
        // Business.DefaultTemplateId/Invoice.TemplateId both assume at least one template exists.
        // Ids are fixed literals, not Guid.NewGuid(), because HasData snapshots must be stable
        // across migration regenerations.
        // Classic, Modern and Minimal are retired (inactive, not deleted): no picker offers them, but
        // documents already saved with one still resolve it.
        builder.HasData(
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000001"),
                Name = "Classic",
                TemplateCode = "classic",
                IsPremium = false,
                IsActive = false,
                SortOrder = 1,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000002"),
                Name = "Modern",
                TemplateCode = "modern",
                IsPremium = false,
                IsActive = false,
                SortOrder = 2,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000003"),
                Name = "Minimal",
                TemplateCode = "minimal",
                IsPremium = false,
                IsActive = false,
                SortOrder = 3,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000004"),
                Name = "Studio",
                TemplateCode = "studio",
                IsPremium = false,
                IsActive = true,
                SortOrder = 4,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000005"),
                Name = "Ledger",
                TemplateCode = "ledger",
                IsPremium = false,
                IsActive = true,
                SortOrder = 5,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000006"),
                Name = "Horizon",
                TemplateCode = "horizon",
                IsPremium = false,
                IsActive = true,
                SortOrder = 6,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000007"),
                Name = "Bold",
                TemplateCode = "bold",
                IsPremium = false,
                IsActive = true,
                SortOrder = 7,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000008"),
                Name = "Grid",
                TemplateCode = "grid",
                IsPremium = false,
                IsActive = true,
                SortOrder = 8,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000009"),
                Name = "Bookends",
                TemplateCode = "bookends",
                IsPremium = false,
                IsActive = true,
                SortOrder = 9,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000010"),
                Name = "Masthead",
                TemplateCode = "masthead",
                IsPremium = false,
                IsActive = true,
                SortOrder = 10,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000011"),
                Name = "Margin",
                TemplateCode = "margin",
                IsPremium = false,
                IsActive = true,
                SortOrder = 11,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000012"),
                Name = "Typewriter",
                TemplateCode = "typewriter",
                IsPremium = false,
                IsActive = true,
                SortOrder = 12,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000013"),
                Name = "Wave",
                TemplateCode = "wave",
                IsPremium = false,
                IsActive = true,
                SortOrder = 13,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000014"),
                Name = "Heritage",
                TemplateCode = "heritage",
                IsPremium = false,
                IsActive = true,
                SortOrder = 14,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000015"),
                Name = "Orbit",
                TemplateCode = "orbit",
                IsPremium = false,
                IsActive = true,
                SortOrder = 15,
            },
            new Template
            {
                Id = Guid.Parse("8f6a1f2e-3b6f-4b8f-8f0a-000000000016"),
                Name = "Bloom",
                TemplateCode = "bloom",
                IsPremium = false,
                IsActive = true,
                SortOrder = 16,
            });
    }
}
