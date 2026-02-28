using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using Microsoft.Extensions.Configuration;
using System;
using System.IO;
using System.Threading.Tasks;

namespace LightNovel.Services
{
    public class EmailService
    {
        private readonly IConfiguration _configuration;

        public EmailService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public async Task SendEmailAsync(string to, string subject, string body)
        {
            var email = new MimeMessage();
            email.From.Add(new MailboxAddress("LightNovel", _configuration["EmailServer:UserName"]));
            email.To.Add(new MailboxAddress("", to));
            email.Subject = subject;

            // Create simple plain text body
            var bodyBuilder = new BodyBuilder
            {
                TextBody = body,
                HtmlBody = $"<html><body>{body.Replace(Environment.NewLine, "<br>")}</body></html>"
            };

            email.Body = bodyBuilder.ToMessageBody();

            try
            {
                using var smtp = new SmtpClient();

                // Connect to SMTP server
                await smtp.ConnectAsync(
                    _configuration["EmailServer:Host"],
                    int.Parse(_configuration["EmailServer:Port"]),
                    bool.Parse(_configuration["EmailServer:EnableSSL"]) ?
                        SecureSocketOptions.StartTls :
                        SecureSocketOptions.Auto);

                // Authenticate if credentials are provided
                if (!string.IsNullOrEmpty(_configuration["EmailServer:UserName"]) &&
                    !string.IsNullOrEmpty(_configuration["EmailServer:Password"]))
                {
                    await smtp.AuthenticateAsync(
                        _configuration["EmailServer:UserName"],
                        _configuration["EmailServer:Password"]);
                }

                // Send email
                await smtp.SendAsync(email);
                await smtp.DisconnectAsync(true);
            }
            catch (Exception ex)
            {
                // Log the exception or rethrow as needed
                throw new InvalidOperationException($"Failed to send email: {ex.Message}", ex);
            }
        }

        public async Task SendEmailWithTemplateAsync(string to, string subject, string templatePath,
            Dictionary<string, string> replacements)
        {
            // Read template file
            string template;
            try
            {
                template = await File.ReadAllTextAsync(templatePath);
            }
            catch (Exception ex)
            {
                throw new InvalidOperationException($"Failed to read email template: {ex.Message}", ex);
            }

            // Replace placeholders
            foreach (var replacement in replacements)
            {
                template = template.Replace($"{{{{{replacement.Key}}}}}", replacement.Value);
            }

            // Send the email with the processed template
            await SendEmailAsync(to, subject, template);
        }

    }
}