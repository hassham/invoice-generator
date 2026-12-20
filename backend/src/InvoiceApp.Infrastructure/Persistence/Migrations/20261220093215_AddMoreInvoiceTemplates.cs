using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace InvoiceApp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddMoreInvoiceTemplates : Migration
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
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000007"), true, false, "Bold", null, 7, "bold" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000008"), true, false, "Grid", null, 8, "grid" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000009"), true, false, "Bookends", null, 9, "bookends" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000010"), true, false, "Masthead", null, 10, "masthead" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000011"), true, false, "Margin", null, 11, "margin" },
                    { new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000012"), true, false, "Typewriter", null, 12, "typewriter" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000007"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000008"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000009"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000010"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000011"));

            migrationBuilder.DeleteData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000012"));
        }
    }
}
