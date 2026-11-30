using System.Security.Claims;
using KiloWatch.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

/// <summary>Base for every controller that needs a logged-in user. Inheriting it applies [Authorize] to all actions.</summary>
[Authorize]
public abstract class AuthorizedControllerBase : Controller
{
    /// <summary>The logged-in user's id, taken from the auth cookie (never from a form field or URL).</summary>
    protected string UserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("Authenticated user has no NameIdentifier claim.");

    protected void AddErrors(Result result) =>
        ModelState.AddModelError(result.Field ?? string.Empty, result.Message ?? "The operation failed.");
}
