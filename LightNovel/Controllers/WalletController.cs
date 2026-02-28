using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LightNovel.Controllers
{
    [Authorize]
    public class WalletController : Controller
    {

        public WalletController() { }

        // GET: Wallet/Index
        public IActionResult Index() => View();

        // GET: Wallet/PurchaseCoins
        public IActionResult PurchaseCoins() => View();

        // GET: Wallet/MyLibrary
        public IActionResult MyLibrary() => View();

        // GET: Wallet/CoinHistory
        public IActionResult CoinHistory() => View();

        // GET: Wallet/GiftCoins
        public IActionResult GiftCoins() => View();

        // --- Views for Payment Flow Steps (still returned by API/JS handling) ---
        // These views will be populated by JS after API calls, or JS will handle Stripe Elements directly.
        // Or, if WalletApiController.InitiateCoinPurchase directly returns a View for some flows (like BankTransfer),
        // then these actions in WalletController are not strictly needed to serve the initial empty page.
        // However, having them allows direct navigation for testing/debugging if needed.

        // GET: Wallet/ConfirmCreditCardPayment (View structure, JS handles Stripe)
        public IActionResult ConfirmCreditCardPayment()
        {
            // This view should be mostly a placeholder for Stripe Elements,
            // client secret will be passed to JS from WalletApiController.InitiateCoinPurchase
            // If API returns data needed for this view's structure, JS would fetch that.
            // If API returns the view itself (less common for API controller), then this isn't hit via JS.
            ViewData["TotalPrice"] = TempData["TotalPrice"]; // Example of passing data if still using TempData (less ideal with API)
            ViewData["ClientSecret"] = TempData["StripeClientSecret"]; // Example
            ViewData["Amount"] = TempData["Amount"];
            return View();
        }

        // GET: Wallet/BankTransferInstructions (View structure, data from API)
        public IActionResult BankTransferInstructions()
        {
            // JS will call WalletApiController.InitiateCoinPurchase,
            // get BankDetails, and populate this view's structure.
            // This controller action just serves the empty shell.
            return View();
        }

        // GET: Wallet/VerifyBankTransfer (View structure, data from API if needed for form)
        public IActionResult VerifyBankTransfer(string reference)
        {
            ViewData["ReferenceCode"] = reference; // JS will set this
            return View();
        }
    }
}