using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Stripe;

namespace LightNovel.Services.Payments
{
    public class StripePaymentService : IPaymentService
    {
        private readonly string _apiKey;
        private readonly string _webhookSecret;
        private readonly ILogger<StripePaymentService> _logger;

        public StripePaymentService(IConfiguration configuration, ILogger<StripePaymentService> logger)
        {
            _logger = logger;

            // Get configuration with proper error handling
            _apiKey = configuration["Payment:Stripe:SecretKey"] ??
                throw new InvalidOperationException("Stripe SecretKey is not configured");

            _webhookSecret = configuration["Payment:Stripe:WebhookSecret"];

            // Configure Stripe globally
            StripeConfiguration.ApiKey = _apiKey;

            _logger.LogInformation("Stripe payment service initialized");
        }

        public async Task<PaymentResult> ProcessPaymentAsync(PaymentRequest request)
        {
            try
            {
                _logger.LogInformation($"Processing Stripe payment for user: {request.UserId}, Amount: {request.Amount}");

                // Create a payment intent
                var options = new PaymentIntentCreateOptions
                {
                    Amount = (long)request.Amount,
                    Currency = request.Currency.ToLower(),
                    Description = request.Description,
                    ReceiptEmail = request.Email,
                    Metadata = new Dictionary<string, string>
                    {
                        { "UserId", request.UserId },
                        { "CoinsAmount", request.CoinsAmount.ToString() }
                    }
                };

                var service = new PaymentIntentService();
                var intent = await service.CreateAsync(options);

                _logger.LogInformation($"Created payment intent: {intent.Id}");

                return new PaymentResult
                {
                    Success = true,
                    TransactionId = intent.Id,
                    ClientSecret = intent.ClientSecret,
                    RedirectUrl = null // With Stripe Elements, no redirect is needed
                };
            }
            catch (StripeException e)
            {
                _logger.LogError($"Stripe payment failed: {e.Message}");
                return new PaymentResult
                {
                    Success = false,
                    Message = $"Payment processing failed: {e.Message}"
                };
            }
            catch (Exception e)
            {
                _logger.LogError($"Unexpected error in Stripe payment: {e.Message}");
                return new PaymentResult
                {
                    Success = false,
                    Message = "An unexpected error occurred during payment processing."
                };
            }
        }
    }
}