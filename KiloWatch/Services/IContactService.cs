using KiloWatch.Models.ViewModels;

namespace KiloWatch.Services;

public interface IContactService
{
    Task SubmitAsync(ContactFormViewModel form);
}