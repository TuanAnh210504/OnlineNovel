using System;
using Microsoft.Extensions.DependencyInjection;

namespace LightNovel.Services.Payments
{
    public class PaymentServiceFactory
    {
        private readonly IServiceProvider _serviceProvider;

        public PaymentServiceFactory(IServiceProvider serviceProvider)
        {
            _serviceProvider = serviceProvider;
        }

        public IPaymentService GetPaymentService(PaymentMethod paymentMethod)
        {
            return paymentMethod switch
            {
                PaymentMethod.CreditCard => _serviceProvider.GetRequiredService<StripePaymentService>(),
                PaymentMethod.BankTransfer => _serviceProvider.GetRequiredService<BankTransferPaymentService>(),
                PaymentMethod.MobilePayment => _serviceProvider.GetRequiredService<MoMoPaymentService>(),
                _ => throw new ArgumentException($"Unsupported payment method: {paymentMethod}")
            };
        }
    }
}