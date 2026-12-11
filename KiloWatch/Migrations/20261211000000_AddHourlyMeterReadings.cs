using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace KiloWatch.Migrations;

public partial class AddHourlyMeterReadings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.RenameColumn(
            name: "DailyKwh",
            table: "MeterReadings",
            newName: "IntervalKwh");

        migrationBuilder.AlterColumn<DateTime>(
            name: "ReadingDate",
            table: "MeterReadings",
            type: "datetime2",
            nullable: false,
            oldClrType: typeof(DateTime),
            oldType: "date");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AlterColumn<DateTime>(
            name: "ReadingDate",
            table: "MeterReadings",
            type: "date",
            nullable: false,
            oldClrType: typeof(DateTime),
            oldType: "datetime2");

        migrationBuilder.RenameColumn(
            name: "IntervalKwh",
            table: "MeterReadings",
            newName: "DailyKwh");
    }
}
