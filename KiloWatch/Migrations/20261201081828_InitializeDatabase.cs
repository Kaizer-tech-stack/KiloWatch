using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KiloWatch.Migrations
{
    /// <inheritdoc />
    public partial class InitializeDatabase : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    UserId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    FullName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.UserId);
                });

            migrationBuilder.CreateTable(
                name: "MeralcoAccounts",
                columns: table => new
                {
                    MeralcoAccountId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    AccountNumber = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    AccountLabel = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    RegisteredName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                    ServiceArea = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: true),
                    RatePerKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MeralcoAccounts", x => x.MeralcoAccountId);
                    table.ForeignKey(
                        name: "FK_MeralcoAccounts_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "UserId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MeterReadings",
                columns: table => new
                {
                    ReadingId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MeralcoAccountId = table.Column<int>(type: "int", nullable: false),
                    ReadingDate = table.Column<DateTime>(type: "date", nullable: false),
                    CumulativeKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    DailyKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    EstimatedCost = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    SyncedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MeterReadings", x => x.ReadingId);
                    table.ForeignKey(
                        name: "FK_MeterReadings_MeralcoAccounts_MeralcoAccountId",
                        column: x => x.MeralcoAccountId,
                        principalTable: "MeralcoAccounts",
                        principalColumn: "MeralcoAccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "MonthlySummaries",
                columns: table => new
                {
                    SummaryId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    MeralcoAccountId = table.Column<int>(type: "int", nullable: false),
                    BillingMonth = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    TotalKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    AverageDailyKwh = table.Column<decimal>(type: "decimal(10,2)", nullable: false),
                    EstimatedTotalCost = table.Column<decimal>(type: "decimal(10,2)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MonthlySummaries", x => x.SummaryId);
                    table.ForeignKey(
                        name: "FK_MonthlySummaries_MeralcoAccounts_MeralcoAccountId",
                        column: x => x.MeralcoAccountId,
                        principalTable: "MeralcoAccounts",
                        principalColumn: "MeralcoAccountId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_MeralcoAccounts_AccountNumber",
                table: "MeralcoAccounts",
                column: "AccountNumber",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MeralcoAccounts_UserId",
                table: "MeralcoAccounts",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_MeterReadings_MeralcoAccountId",
                table: "MeterReadings",
                column: "MeralcoAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_MonthlySummaries_MeralcoAccountId",
                table: "MonthlySummaries",
                column: "MeralcoAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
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

            migrationBuilder.DropTable(
                name: "Users");
        }
    }
}
