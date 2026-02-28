using System;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;

namespace LightNovel.Services.Payments
{
    public class BankTransferPaymentService : IPaymentService
    {
        private readonly IConfiguration _configuration;
        private readonly ILogger<BankTransferPaymentService> _logger;

        public BankTransferPaymentService(IConfiguration configuration, ILogger<BankTransferPaymentService> logger)
        {
            _configuration = configuration;
            _logger = logger;

            // Validate configuration exists
            if (string.IsNullOrEmpty(_configuration["Payment:BankTransfer:BankName"]) ||
                string.IsNullOrEmpty(_configuration["Payment:BankTransfer:AccountName"]) ||
                string.IsNullOrEmpty(_configuration["Payment:BankTransfer:AccountNumber"]) ||
                string.IsNullOrEmpty(_configuration["Payment:BankTransfer:Branch"]))
            {
                _logger.LogWarning("Bank transfer payment configuration is incomplete");
            }
            else
            {
                _logger.LogInformation("Bank transfer payment service initialized");
            }
        }

        public async Task<PaymentResult> ProcessPaymentAsync(PaymentRequest request)
        {
            try
            {
                // Validate request
                if (string.IsNullOrEmpty(request.UserId))
                    throw new ArgumentNullException(nameof(request.UserId));

                _logger.LogInformation($"Processing bank transfer for user: {request.UserId}, Amount: {request.Amount}");

                // For bank transfers, we generate a unique reference code
                string referenceCode = $"LNLT-{DateTime.UtcNow.Ticks}-{request.UserId.Substring(0, Math.Min(5, request.UserId.Length))}";

                // In a real implementation, you might store this pending transaction in the database
                // Here we would typically create a pending transaction record

                _logger.LogInformation($"Generated bank transfer reference: {referenceCode}");

                return new PaymentResult
                {
                    Success = true,
                    TransactionId = referenceCode,
                    Message = "Please complete your bank transfer using the provided reference code.",
                    BankDetails = new BankDetails
                    {
                        BankName = _configuration["Payment:BankTransfer:BankName"] ?? "Bank Not Configured",
                        AccountName = _configuration["Payment:BankTransfer:AccountName"] ?? "Account Not Configured",
                        AccountNumber = _configuration["Payment:BankTransfer:AccountNumber"] ?? "Account Number Not Configured",
                        Branch = _configuration["Payment:BankTransfer:Branch"] ?? "Branch Not Configured",
                        ReferenceCode = referenceCode
                    }
                };
            }
            catch (Exception ex)
            {
                _logger.LogError($"Bank transfer processing error: {ex.Message}");
                return new PaymentResult
                {
                    Success = false,
                    Message = "An error occurred while processing your bank transfer request."
                };
            }
        }
    }

    public class BankDetails
    {
        public string BankName { get; set; }
        public string AccountName { get; set; }
        public string AccountNumber { get; set; }
        public string ReferenceCode { get; set; }
        public string Branch { get; set; } // Add this property
    }
}