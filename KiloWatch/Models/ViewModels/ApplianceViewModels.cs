using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models.ViewModels
{
    /// <summary>One appliance row sent to the browser.</summary>
    public class ApplianceDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public int Watts { get; set; }
        public int Quantity { get; set; }
        public decimal Hours { get; set; }

        public static ApplianceDto From(Appliance a) => new()
        {
            Id = a.ApplianceId,
            Name = a.Name,
            Category = a.Category,
            Watts = a.Watts,
            Quantity = a.Quantity,
            Hours = a.HoursPerDay
        };
    }

    /// <summary>Data received from the Add / Edit appliance form.</summary>
    public class ApplianceInputModel
    {
        [Required(ErrorMessage = "Enter an appliance name.")]
        [StringLength(50, ErrorMessage = "Name must be 50 characters or fewer.")]
        public string Name { get; set; } = string.Empty;

        [Required(ErrorMessage = "Select a category.")]
        [RegularExpression("^(Cooling|Kitchen|Entertainment|Lighting|Laundry|Other)$",
            ErrorMessage = "Select a valid category.")]
        public string Category { get; set; } = string.Empty;

        [Range(1, 100000, ErrorMessage = "Power rating must be between 1 and 100,000 watts.")]
        public int Watts { get; set; }

        [Range(1, 100, ErrorMessage = "Quantity must be between 1 and 100.")]
        public int Quantity { get; set; } = 1;

        [Range(typeof(decimal), "0.1", "24", ErrorMessage = "Hours per day must be between 0.1 and 24.")]
        public decimal Hours { get; set; }
    }

    public class ApplianceIndexViewModel
    {
        public bool HasAccount { get; set; }
        public int AccountId { get; set; }
        public string AccountLabel { get; set; } = string.Empty;
        public decimal RatePerKwh { get; set; } = 12.00m;
        public List<ApplianceDto> Appliances { get; set; } = new();
    }
}