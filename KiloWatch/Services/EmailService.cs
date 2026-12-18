using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;

namespace KiloWatch.Services
{
    // Settings from the "Email" section (appsettings.json / user-secrets).
    // Never commit a real password here: use `dotnet user-secrets` instead.
    public class EmailSettings
    {
        public string Host { get; set; } = string.Empty;      // e.g. smtp.gmail.com
        public int Port { get; set; } = 587;
        public bool EnableSsl { get; set; } = true;
        public string UserName { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;  // Gmail: an App Password
        public string FromAddress { get; set; } = string.Empty;
        public string FromName { get; set; } = "KiloWatch";

        public bool IsConfigured => !string.IsNullOrWhiteSpace(Host) && !string.IsNullOrWhiteSpace(FromAddress);
    }

    public interface IEmailService
    {
        bool IsConfigured { get; }
        Task SendAsync(string toAddress, string subject, string htmlBody);
    }

    // Sends mail through any SMTP server (Gmail, Brevo, SendGrid, Mailtrap, Outlook...).
    // When nothing is configured it only writes the message to the log, so the
    // app still works on a laptop without an email account.
    public class SmtpEmailService : IEmailService
    {
        private readonly EmailSettings _settings;
        private readonly ILogger<SmtpEmailService> _logger;

        public SmtpEmailService(IOptions<EmailSettings> settings, ILogger<SmtpEmailService> logger)
        {
            _settings = settings.Value;
            _logger = logger;
        }

        public bool IsConfigured => _settings.IsConfigured;

        public async Task SendAsync(string toAddress, string subject, string htmlBody)
        {
            if (!IsConfigured)
            {
                _logger.LogWarning("Email is not configured; message to {To} was not sent. Subject: {Subject}", toAddress, subject);
                return;
            }

            using var message = new MailMessage
            {
                From = new MailAddress(_settings.FromAddress, _settings.FromName),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true
            };
            message.To.Add(toAddress);

            using var client = new SmtpClient(_settings.Host, _settings.Port)
            {
                EnableSsl = _settings.EnableSsl,
                DeliveryMethod = SmtpDeliveryMethod.Network
            };
            if (!string.IsNullOrEmpty(_settings.UserName))
                client.Credentials = new NetworkCredential(_settings.UserName, _settings.Password);

            await client.SendMailAsync(message);
        }
    }
}
