using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace InvoiceApp.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RetireOriginalTemplates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000001"),
                column: "is_active",
                value: false);

            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000002"),
                column: "is_active",
                value: false);

            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000003"),
                column: "is_active",
                value: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000001"),
                column: "is_active",
                value: true);

            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000002"),
                column: "is_active",
                value: true);

            migrationBuilder.UpdateData(
                schema: "document",
                table: "templates",
                keyColumn: "id",
                keyValue: new Guid("8f6a1f2e-3b6f-4b8f-8f0a-000000000003"),
                column: "is_active",
                value: true);
        }
    }
}
