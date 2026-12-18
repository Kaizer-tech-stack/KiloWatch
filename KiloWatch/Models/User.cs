using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models
{
    public class User
    {
        [Key]
        public int UserId { get; set; }

        [Required, StringLength(120)]
        public string FullName { get; set; } = string.Empty;

        [Required, StringLength(150), EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required, StringLength(255)]
        public string PasswordHash { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<MeralcoAccount> MeralcoAccounts { get; set; } = new List<MeralcoAccount>();
    }
}
