using System.Security.Claims;

namespace KiloWatch.Helpers;

public static class ClaimsPrincipalExtensions
{
    /// <summary>The signed-in user's database id, or 0 when there is none.</summary>
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
}
