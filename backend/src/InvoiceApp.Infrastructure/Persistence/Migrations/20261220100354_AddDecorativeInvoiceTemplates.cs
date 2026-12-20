using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace InvoiceApp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDecorativeInvoiceTemplates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                schema: "document",
                table: "templates",
                columns: new[] { "id", "is_active", "is_premium", "name", "preview_image", "sort_order", "template_code" },
                values: new object[,]
                {
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000013"), true, false, "Wave", null, 13, "wave" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000014"), true, false, "Heritage", null, 14, "heritage" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000015"), true, false, "Orbit", null, 15, "orbit" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000016"), true, false, "Bloom", null, 16, "bloom" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000013"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000014"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000015"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000016"));
        }
    }
}
