using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KiloWatch.Migrations
{
    /// <inheritdoc />
    public partial class AddMeralcoTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "MeralcoAccounts",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    AccountNumber = table.Column<string>(type: "varchar(10)", unicode: false, maxLength: 10, nullable: false),
                    Label = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    RegisteredName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    ServiceArea = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: true),
                    RatePerKwh = table.Column<decimal>(type: "decimal(10,4)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MeralcoAccounts", x => x.Id);
                    table.CheckConstraint("CK_MeralcoAccounts_AccountNumber", "[AccountNumber] LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'");
                    table.CheckConstraint("CK_MeralcoAccounts_Rate", "[RatePerKwh] > 0");
                    table.ForeignKey(
                        name: "FK_MeralcoAccounts_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MeterReadings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MeralcoAccountId = table.Column<int>(type: "int", nullable: false),
                    ReadingDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CumulativeKwh = table.Column<decimal>(type: "decimal(12,2)", nullable: false),
                    DailyKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    EstimatedCost = table.Column<decimal>(type: "decimal(12,2)", nullable: false),
                    RateApplied = table.Column<decimal>(type: "decimal(10,4)", nullable: false),
                    SyncedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MeterReadings", x => x.Id);
                    table.CheckConstraint("CK_MeterReadings_Cumulative", "[CumulativeKwh] >= 0");
                    table.ForeignKey(
                        name: "FK_MeterReadings_MeralcoAccounts_MeralcoAccountId",
                        column: x => x.MeralcoAccountId,
                        principalTable: "MeralcoAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MonthlySummaries",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MeralcoAccountId = table.Column<int>(type: "int", nullable: false),
                    BillingMonth = table.Column<DateOnly>(type: "date", nullable: false),
                    PeriodStart = table.Column<DateOnly>(type: "date", nullable: false),
                    PeriodEnd = table.Column<DateOnly>(type: "date", nullable: false),
                    TotalKwh = table.Column<decimal>(type: "decimal(12,2)", nullable: false),
                    AverageDailyKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    EstimatedTotalCost = table.Column<decimal>(type: "decimal(12,2)", nullable: false),
                    GeneratedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MonthlySummaries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MonthlySummaries_MeralcoAccounts_MeralcoAccountId",
                        column: x => x.MeralcoAccountId,
                        principalTable: "MeralcoAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MeralcoAccounts_UserId_AccountNumber",
                table: "MeralcoAccounts",
                columns: new[] { "UserId", "AccountNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MeterReadings_MeralcoAccountId_ReadingDate",
                table: "MeterReadings",
                columns: new[] { "MeralcoAccountId", "ReadingDate" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MonthlySummaries_MeralcoAccountId_BillingMonth",
                table: "MonthlySummaries",
                columns: new[] { "MeralcoAccountId", "BillingMonth" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MeterReadings");

            migrationBuilder.DropTable(
                name: "MonthlySummaries");

            migrationBuilder.DropTable(
                name: "MeralcoAccounts");
        }
    }
}
