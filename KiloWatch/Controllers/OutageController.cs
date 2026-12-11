using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using KiloWatch.Data;
using KiloWatch.Models;
using System.Security.Claims;

namespace KiloWatch.Controllers;

[Authorize]
public class OutageController : Controller
{
    private readonly ApplicationDbContext _db;
    public OutageController(ApplicationDbContext db) => _db = db;

    public IActionResult Index()
    {
        ViewData["Title"] = "Outage Advisories"; 
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var reports = _db.AnomalyReports.Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                id = r.AnomalyReportId,
                date = r.ObservedAt.ToString("MMM dd, yyyy · h:mm tt"),
                duration = "Pending",
                type = "Reported",
                area = r.AffectedArea,
                note = r.Description,
                status = "Saved locally",
                incidentType = r.IncidentType,
                attachment = (object?)null
            }).ToList();
        ViewBag.SavedAnomalyReports = reports;
        return View();
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> SubmitAnomaly(AnomalySubmission form)
    {
        var allowedTypes = new[] { "Unscheduled", "Scheduled", "Flickering", "VoltageConcern", "Other" };
        if (string.IsNullOrWhiteSpace(form.Area) || form.Area.Length > 100
            || string.IsNullOrWhiteSpace(form.Description) || form.Description.Length > 300
            || !allowedTypes.Contains(form.IncidentType)
            || !DateTime.TryParse($"{form.Date} {form.Time}", out var observedAt))
            return BadRequest(new { success = false, message = "Check the affected area, incident type, date, time, and description." });

        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var report = new AnomalyReport
        {
            UserId = userId,
            AffectedArea = form.Area.Trim(),
            IncidentType = form.IncidentType,
            Description = form.Description.Trim(),
            ObservedAt = DateTime.SpecifyKind(observedAt, DateTimeKind.Unspecified),
            CreatedAt = DateTime.UtcNow
        };
        _db.AnomalyReports.Add(report);
        await _db.SaveChangesAsync();

        return Json(new
        {
            success = true,
            report = new
            {
                id = report.AnomalyReportId,
                date = report.ObservedAt.ToString("MMM dd, yyyy · h:mm tt"),
                duration = "Pending",
                type = "Reported",
                area = report.AffectedArea,
                note = report.Description,
                status = "Saved locally",
                incidentType = report.IncidentType,
                attachment = (object?)null
            }
        });
    }

    public sealed class AnomalySubmission
    {
        public string Area { get; set; } = "";
        public string Date { get; set; } = "";
        public string Time { get; set; } = "";
        public string IncidentType { get; set; } = "";
        public string Description { get; set; } = "";
    }
}
