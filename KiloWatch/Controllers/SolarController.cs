using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;

namespace KiloWatch.Controllers;

[Authorize]
public class SolarController : Controller
{
    public IActionResult Index()
    {
        ViewData["Title"] = "Solar & Net Metering";
        return View();
    }
}
