using KiloWatch.Data;
using KiloWatch.Models;
using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public class ContactService : IContactService
{
    private readonly ApplicationDbContext _db;

    public ContactService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task SubmitAsync(ContactFormViewModel form)
    {
        var entry = new ContactMessage
        {
            FullName = form.FullName.Trim(),
            Email = form.Email.Trim(),
            Subject = form.Subject.Trim(),
            Message = form.Message.Trim()
        };

        _db.ContactMessages.Add(entry);
        await _db.SaveChangesAsync();
    }
}