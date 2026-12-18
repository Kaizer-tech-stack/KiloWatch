using System.ComponentModel.DataAnnotations;

namespace KiloWatch.Models
{
    // One "forgot password" request. Only a SHA-256 hash of the token is stored,
    // so a leaked database cannot be used to reset anyone's password.
    public class PasswordResetToken
    {
        public int PasswordResetTokenId { get; set; }

        public int UserId { get; set; }
        public User User { get; set; } = null!;

        [Required, StringLength(64)]
        public string TokenHash { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime ExpiresAt { get; set; }

        // Set once the link has been used (or replaced by a newer request).
        public DateTime? UsedAt { get; set; }
    }
}
