using System;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Newtonsoft.Json;

namespace LightNovel.Services.Payments
{
    public class MoMoPaymentService : IPaymentService
    {
        private readonly string _partnerCode;
        private readonly string _accessKey;
        private readonly string _secretKey;
        private readonly string _apiEndpoint;
        private readonly HttpClient _httpClient;
        private readonly ILogger<MoMoPaymentService> _logger;

        public MoMoPaymentService(IConfiguration configuration, HttpClient httpClient, ILogger<MoMoPaymentService> logger)
        {
            _logger = logger;
            _httpClient = httpClient;

            // Get configuration with proper error handling
            _partnerCode = configuration["Payment:MoMo:PartnerCode"] ??
                throw new InvalidOperationException("MoMo PartnerCode is not configured");

            _accessKey = configuration["Payment:MoMo:AccessKey"] ??
                throw new InvalidOperationException("MoMo AccessKey is not configured");

            _secretKey = configuration["Payment:MoMo:SecretKey"] ??
                throw new InvalidOperationException("MoMo SecretKey is not configured");

            _apiEndpoint = configuration["Payment:MoMo:ApiEndpoint"] ??
                throw new InvalidOperationException("MoMo ApiEndpoint is not configured");

            _logger.LogInformation("MoMo payment service initialized");
        }

        public async Task<PaymentResult> ProcessPaymentAsync(PaymentRequest request)
        {
            try
            {
                // Validate request
                if (string.IsNullOrEmpty(request.UserId))
                    throw new ArgumentNullException(nameof(request.UserId));

                if (string.IsNullOrEmpty(request.ReturnUrl))
                    throw new ArgumentNullException(nameof(request.ReturnUrl));

                if (string.IsNullOrEmpty(request.Description))
                    request.Description = $"Purchase {request.CoinsAmount} NovelCoins";

                _logger.LogInformation($"Processing MoMo payment for user: {request.UserId}, Amount: {request.Amount}");

                string orderId = DateTime.UtcNow.Ticks.ToString();
                string requestId = Guid.NewGuid().ToString();

                // Create signature
                string rawHash = $"accessKey={_accessKey}&amount={request.Amount}&extraData=&ipnUrl={request.ReturnUrl}&orderId={orderId}&orderInfo={request.Description}&partnerCode={_partnerCode}&redirectUrl={request.ReturnUrl}&requestId={requestId}&requestType=captureWallet";
                string signature = ComputeHmacSha256(rawHash, _secretKey);

                // Create request body
                var requestBody = new
                {
                    partnerCode = _partnerCode,
                    accessKey = _accessKey,
                    requestId = requestId,
                    amount = request.Amount,
                    orderId = orderId,
                    orderInfo = request.Description,
                    redirectUrl = request.ReturnUrl,
                    ipnUrl = request.ReturnUrl,
                    requestType = "captureWallet",
                    extraData = "",
                    signature = signature
                };

                // Send request to MoMo
                var content = new StringContent(JsonConvert.SerializeObject(requestBody), Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync(_apiEndpoint, content);

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogError($"MoMo API call failed with status: {response.StatusCode}");
                    return new PaymentResult
                    {
                        Success = false,
                        Message = $"Payment gateway error: {response.StatusCode}"
                    };
                }

                var responseString = await response.Content.ReadAsStringAsync();
                var result = JsonConvert.DeserializeObject<MoMoResponse>(responseString);

                if (result.ResultCode == 0)
                {
                    _logger.LogInformation($"MoMo payment created: {result.OrderId}, PayUrl: {result.PayUrl}");
                    return new PaymentResult
                    {
                        Success = true,
                        TransactionId = result.OrderId,
                        RedirectUrl = result.PayUrl
                    };
                }
                else
                {
                    _logger.LogWarning($"MoMo payment failed: {result.Message}, Code: {result.ResultCode}");
                    return new PaymentResult
                    {
                        Success = false,
                        Message = result.Message
                    };
                }
            }
            catch (ArgumentNullException ex)
            {
                _logger.LogError($"MoMo payment parameter error: {ex.Message}");
                return new PaymentResult
                {
                    Success = false,
                    Message = $"Payment processing failed: Missing required data - {ex.ParamName}"
                };
            }
            catch (Exception ex)
            {
                _logger.LogError($"Unexpected error in MoMo payment: {ex.Message}");
                return new PaymentResult
                {
                    Success = false,
                    Message = "An unexpected error occurred during payment processing."
                };
            }
        }

        private string ComputeHmacSha256(string message, string secretKey)
        {
            if (string.IsNullOrEmpty(message))
                throw new ArgumentNullException(nameof(message));

            if (string.IsNullOrEmpty(secretKey))
                throw new ArgumentNullException(nameof(secretKey));

            var keyBytes = Encoding.UTF8.GetBytes(secretKey);
            var messageBytes = Encoding.UTF8.GetBytes(message);

            using (var hmac = new HMACSHA256(keyBytes))
            {
                var hashBytes = hmac.ComputeHash(messageBytes);
                return BitConverter.ToString(hashBytes).Replace("-", "").ToLower();
            }
        }
    }

    public class MoMoResponse
    {
        public string PartnerCode { get; set; }
        public string OrderId { get; set; }
        public string RequestId { get; set; }
        public int Amount { get; set; }
        public int ResultCode { get; set; }
        public string Message { get; set; }
        public string PayUrl { get; set; }
    }
}