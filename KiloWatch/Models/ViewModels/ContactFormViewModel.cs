using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models.ViewModels
{
    public class ContactFormViewModel
    {
        [Required(ErrorMessage = "Please enter your name."), StringLength(120)]
        public string FullName { get; set; } = string.Empty;

        [Required(ErrorMessage = "Please enter your email."),
         EmailAddress(ErrorMessage = "Please enter a valid email address."),
         StringLength(150)]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "Please enter a subject."), StringLength(150)]
        public string Subject { get; set; } = string.Empty;

        [Required(ErrorMessage = "Please write a message."),
         StringLength(2000, MinimumLength = 10, ErrorMessage = "Your message must be 10 to 2000 characters.")]
        public string Message { get; set; } = string.Empty;

        // Honeypot: hidden field that real visitors never fill in
        public string? Website { get; set; }
    }
}