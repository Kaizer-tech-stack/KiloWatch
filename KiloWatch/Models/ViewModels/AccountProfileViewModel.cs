using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models.ViewModels;

public sealed class AccountProfileViewModel
{
    [Required, StringLength(120)]
    public string FullName { get; set; } = string.Empty;

    [Required, StringLength(150), EmailAddress]
    public string Email { get; set; } = string.Empty;

}
