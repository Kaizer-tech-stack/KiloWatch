using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

[AllowAnonymous]
public class LegalController : Controller
{
    [HttpGet]
    public IActionResult Terms() => View();

    [HttpGet]
    public IActionResult Privacy() => View();
}
