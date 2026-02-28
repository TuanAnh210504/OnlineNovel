using System.Threading.Tasks;

namespace LightNovel.Services.Payments
{
    public interface IPaymentService
    {
        Task<PaymentResult> ProcessPaymentAsync(PaymentRequest request);
    }

    public class PaymentRequest
    {
        public string OrderId { get; set; }
        public string UserId { get; set; }
        public int Amount { get; set; }  // Amount in VND
        public string Currency { get; set; } = "VND";
        public string ReturnUrl { get; set; }
        public string Description { get; set; }
        public PaymentMethod PaymentMethod { get; set; }
        public string Email { get; set; }
        public int CoinsAmount { get; set; }
    }

    public class PaymentResult
    {
        public bool Success { get; set; }
        public string TransactionId { get; set; }
        public string Message { get; set; }
        public string RedirectUrl { get; set; }  // For redirecting to payment gateway if needed
        public string ClientSecret { get; set; }
        public BankDetails BankDetails { get; set; }
    }

    public enum PaymentMethod
    {
        CreditCard,
        BankTransfer,
        MobilePayment,
        EWallet
    }
}