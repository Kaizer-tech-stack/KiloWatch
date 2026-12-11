using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KiloWatch.Migrations;

[DbContext(typeof(KiloWatch.Data.ApplicationDbContext))]
[Migration("20261212000000_IncreaseMeterReadingPrecision")]
public partial class IncreaseMeterReadingPrecision : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<decimal>(name: "CumulativeKwh", table: "MeterReadings", type: "decimal(18,8)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(10,2)");
        migrationBuilder.AlterColumn<decimal>(name: "IntervalKwh", table: "MeterReadings", type: "decimal(18,8)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(10,2)");
        migrationBuilder.AlterColumn<decimal>(name: "EstimatedCost", table: "MeterReadings", type: "decimal(18,8)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(10,2)");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<decimal>(name: "CumulativeKwh", table: "MeterReadings", type: "decimal(10,2)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(18,8)");
        migrationBuilder.AlterColumn<decimal>(name: "IntervalKwh", table: "MeterReadings", type: "decimal(10,2)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(18,8)");
        migrationBuilder.AlterColumn<decimal>(name: "EstimatedCost", table: "MeterReadings", type: "decimal(10,2)", nullable: false, oldClrType: typeof(decimal), oldType: "decimal(18,8)");
    }
}
