using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace KiloWatch.Models.ViewModels;

public class MeterReadingFormViewModel
{
    public int Id { get; set; }
    public int MeralcoAccountId { get; set; }

    [BindNever]   // display only, filled by the controller
    public string? AccountLabel { get; set; }

    [Required, DataType(DataType.Date), Display(Name = "Reading date")]
    public DateOnly ReadingDate { get; set; }

    [Required, Display(Name = "Cumulative reading (kWh)")]
    [Range(typeof(decimal), "0", "9999999999.99", ErrorMessage = "Enter a reading of 0 or more kWh.")]
    public decimal CumulativeKwh { get; set; }

    public static MeterReadingFormViewModel FromEntity(MeterReading r) => new()
    {
        Id = r.Id,
        MeralcoAccountId = r.MeralcoAccountId,
        AccountLabel = r.MeralcoAccount?.Label,
        ReadingDate = r.ReadingDate,
        CumulativeKwh = r.CumulativeKwh
    };
}
