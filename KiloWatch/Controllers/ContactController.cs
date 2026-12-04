using KiloWatch.Models.ViewModels;
using KiloWatch.Services;
using Microsoft.AspNetCore.Mvc;

namespace KiloWatch.Controllers;

public class ContactController : Controller
{
    private readonly IContactService _contact;

    public ContactController(IContactService contact)
    {
        _contact = contact;
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Submit(ContactFormViewModel form)
    {
        // Honeypot: bots fill the hidden field, so pretend it worked and save nothing
        if (!string.IsNullOrEmpty(form.Website))
        {
            return Json(new { success = true });
        }

        if (!ModelState.IsValid)
        {
            var errors = ModelState
                .Where(e => e.Value?.Errors.Count > 0)
                .ToDictionary(e => e.Key, e => e.Value!.Errors.First().ErrorMessage);
            return BadRequest(new { success = false, errors });
        }

        await _contact.SubmitAsync(form);
        return Json(new { success = true, message = "Thanks! Your message has been sent." });
    }
}