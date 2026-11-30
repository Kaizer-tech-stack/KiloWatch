using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models.ViewModels;

/// <summary>Form model for linking/editing an account. Using a view model (not the entity) prevents over-posting.</summary>
public class MeralcoAccountFormViewModel
{
    public int Id { get; set; }

    [Required, Display(Name = "Customer Account Number (CAN)")]
    [RegularExpression(@"^\d{10}$", ErrorMessage = "The CAN must be exactly 10 digits.")]
    public string AccountNumber { get; set; } = string.Empty;

    [Required, StringLength(50)]
    public string Label { get; set; } = string.Empty;

    [Required, StringLength(100), Display(Name = "Registered name")]
    public string RegisteredName { get; set; } = string.Empty;

    [StringLength(100), Display(Name = "Service area")]
    public string? ServiceArea { get; set; }

    [Range(0.01, 100.00, ErrorMessage = "The rate must be between 0.01 and 100.00.")]
    [Display(Name = "Rate per kWh (₱)")]
    public decimal RatePerKwh { get; set; }

    public static MeralcoAccountFormViewModel FromEntity(MeralcoAccount a) => new()
    {
        Id = a.Id,
        AccountNumber = a.AccountNumber,
        Label = a.Label,
        RegisteredName = a.RegisteredName,
        ServiceArea = a.ServiceArea,
        RatePerKwh = a.RatePerKwh
    };
}
