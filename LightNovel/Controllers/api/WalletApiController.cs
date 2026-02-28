using LightNovel.Models;
using LightNovel.Models.ViewModels;
using LightNovel.Utilities;
using LightNovel.Services.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Controllers.api
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class WalletApiController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly PaymentServiceFactory _paymentServiceFactory;
        private const int DefaultPageSize = 10; // For lists on Wallet Index
        private const int LibraryPageSize = 3   ; // e.g., 3 items per row for 3 rows
        private const int HistoryPageSize = 10;
        private const int IndexSubPageSize = 3;
        public WalletApiController(
            ApplicationDbContext context,
            UserManager<ApplicationUser> userManager,
            PaymentServiceFactory paymentServiceFactory)
        {
            _context = context;
            _userManager = userManager;
            _paymentServiceFactory = paymentServiceFactory;
        }

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier);

        // --- DTOs ---
        public class WalletIndexPayload
        {
            public UserWalletDto Wallet { get; set; }
            // Recent transactions will be a separate paginated call
            // Active purchases will be a separate paginated call
        }
        public class UserWalletDto
        {
            public int Id { get; set; }
            public string UserId { get; set; }
            public int NovelCoins { get; set; }
            public DateTime LastUpdated { get; set; }
        }

        public class CoinTransactionDto
        {
            public int Id { get; set; }
            public DateTime CreatedAt { get; set; }
            public TransactionType Type { get; set; }
            public int Amount { get; set; }
            public string Description { get; set; }
            public int? NovelId { get; set; }
            public string NovelTitle { get; set; }
        }
        public class NovelPurchaseDto
        {
            public int Id { get; set; }
            public int NovelId { get; set; }
            public string NovelTitle { get; set; }
            public string NovelCoverImage { get; set; }
            public DateTime ExpiryDate { get; set; }
            public int CoinsSpent { get; set; }
            public double DaysRemaining { get; set; }
        }
        public class CoinPurchaseOptionsPayload
        {
            public int DefaultAmount { get; set; } = 10;
            public List<CoinPricingTier> PricingTiers { get; set; }
            public int CurrentUserCoins { get; set; }
        }
        public class InitiateCoinPurchaseRequest
        {  
            [Required][Range(1, 10000)] public int Amount { get; set; }
            [Required] public PaymentMethod PaymentMethod { get; set; }
        }
        public class InitiateCoinPurchaseResponse
        {  
            public bool Success { get; set; }
            public string Message { get; set; }
            public string RedirectUrl { get; set; }
            public string ClientSecret { get; set; }
            public Services.Payments.BankDetails BankDetails { get; set; }
            public string TransactionReference { get; set; }
            public int CoinsToPurchase { get; set; }
            public int TotalPrice { get; set; }
            public ApiPendingPayment PendingPaymentDetails { get; set; } // Send this to client
        }
        public class ApiPendingPayment
        {
            public string TransactionId { get; set; }
            public string UserId { get; set; }
            public int CoinsAmount { get; set; }
            public int TotalPrice { get; set; }
            public PaymentMethod PaymentMethod { get; set; }
            public string ValidationToken { get; set; }
            public Services.Payments.BankDetails BankDetails { get; set; }
            public string? ClientSecret { get; set; }
        }
        public class NovelPurchaseRequest
        {  
            [Required] public int NovelId { get; set; }
            [Range(1, 365)] public int Days { get; set; } = 1;
        }
        public class PromoCodeRedeemRequest
        {  
            [Required] public string PromoCode { get; set; }
        }
        public class GiftCoinsRequest
        {
            [Required]
            [EmailAddress] // Add email validation
            public string RecipientEmail { get; set; } // Changed from RecipientUsername

            [Required]
            [Range(1, int.MaxValue, ErrorMessage = "Amount must be greater than 0.")]
            public int Amount { get; set; }
        }

        public class RefundPurchaseRequest
        {
            [Required]
            public int PurchaseId { get; set; }
        }

        // --- Wallet Data Endpoints ---
        [HttpGet("GetWalletSummary")] // For the main wallet balance part of Index
        public async Task<IActionResult> GetWalletSummary()
        {
            var userId = GetUserId();
            var wallet = await _context.UserWallets.AsNoTracking().FirstOrDefaultAsync(w => w.UserId == userId);

            if (wallet == null)
            {
                // In an API-first approach, if the wallet doesn't exist, the client might prompt creation
                // or it's created on user registration. For now, return a default or an error.
                // Let's return a default for display, assuming creation happens elsewhere or on first transaction.
                return Ok(new { success = true, data = new UserWalletDto { UserId = userId, NovelCoins = 0, LastUpdated = DateTime.UtcNow } });
            }
            return Ok(new { success = true, data = new UserWalletDto { Id = wallet.Id, UserId = wallet.UserId, NovelCoins = wallet.NovelCoins, LastUpdated = wallet.LastUpdated } });
        }

        [HttpGet("GetRecentTransactions")] // For Wallet Index - Paginated
        public async Task<IActionResult> GetRecentTransactions(int page = 1)
        {
            var userId = GetUserId();
            var wallet = await _context.UserWallets.AsNoTracking().Select(w => new { w.Id, w.UserId }).FirstOrDefaultAsync(w => w.UserId == userId);
            if (wallet == null) return Ok(new { success = true, data = PagedList<CoinTransactionDto>.Create(new List<CoinTransactionDto>(), 1, DefaultPageSize) });

            var query = _context.CoinTransactions
                .Where(t => t.WalletId == wallet.Id)
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new CoinTransactionDto
                { /* ... map ... */
                    Id = t.Id,
                    CreatedAt = t.CreatedAt,
                    Type = t.Type,
                    Amount = t.Amount,
                    Description = t.Description,
                    NovelId = t.NovelId,
                    NovelTitle = t.Novel.Title
                });
            var pagedResult = await PagedList<CoinTransactionDto>.CreateAsync(query.AsNoTracking(), page, DefaultPageSize);
            return Ok(new { success = true, data = pagedResult });
        }

        [HttpGet("GetActiveSubscriptions")] // For Wallet Index - Paginated
        public async Task<IActionResult> GetActiveSubscriptions(int page = 1)
        {
            var userId = GetUserId();
            var query = _context.NovelPurchases
                .Where(p => p.UserId == userId && p.ExpiryDate > DateTime.UtcNow)
                .Include(p => p.Novel)
                .OrderByDescending(p => p.ExpiryDate)
                .Select(p => new NovelPurchaseDto
                { /* ... map ... */
                    Id = p.Id,
                    NovelId = p.NovelId,
                    NovelTitle = p.Novel.Title,
                    NovelCoverImage = p.Novel.CoverImage,
                    ExpiryDate = p.ExpiryDate,
                    CoinsSpent = p.CoinsSpent,
                    DaysRemaining = EF.Functions.DateDiffDay(DateTime.UtcNow, p.ExpiryDate) // SQL Server specific, or calculate in C#
                });
            var pagedResult = await PagedList<NovelPurchaseDto>.CreateAsync(query.AsNoTracking(), page, IndexSubPageSize);
            // Manual calculation for DaysRemaining if EF.Functions is not suitable for all DBs or for DTO
            foreach (var item in pagedResult.Items)
            {
                item.DaysRemaining = (item.ExpiryDate - DateTime.UtcNow).TotalDays > 0 ? Math.Ceiling((item.ExpiryDate - DateTime.UtcNow).TotalDays) : 0;
            }
            return Ok(new { success = true, data = pagedResult });
        }


        [HttpGet("GetCoinPurchaseOptions")]
        public async Task<IActionResult> GetCoinPurchaseOptions()
        {  
            var userId = GetUserId();
            var userWallet = await _context.UserWallets.AsNoTracking().FirstOrDefaultAsync(w => w.UserId == userId);

            var pricingTiers = await _context.CoinPricingTiers
                .Where(t => t.IsActive).OrderBy(t => t.MinimumAmount)
                .AsNoTracking().ToListAsync();

            return Ok(new { success = true, data = new CoinPurchaseOptionsPayload { DefaultAmount = 10, PricingTiers = pricingTiers, CurrentUserCoins = userWallet?.NovelCoins ?? 0 } });
        }
        [HttpGet("GetMyLibrary")]
        public async Task<IActionResult> GetMyLibrary(int page = 1, string sortOrder = "expiry_desc", string searchString = "")
        {
            var userId = GetUserId();
            if (string.IsNullOrEmpty(userId)) return Unauthorized(new { success = false, message = "User not authenticated." });

            IQueryable<NovelPurchase> purchasesQuerySource = _context.NovelPurchases
                .Where(p => p.UserId == userId && p.ExpiryDate > DateTime.UtcNow)
                .Include(p => p.Novel); // Include before custom projection if Novel properties are used in Where/OrderBy

            // Apply Search Filter (on entity properties)
            if (!string.IsNullOrEmpty(searchString))
            {
                purchasesQuerySource = purchasesQuerySource.Where(p => p.Novel.Title.Contains(searchString));
            }

            // Apply Sorting (on entity properties)
            switch (sortOrder?.ToLower())
            {
                case "days_asc":
                    purchasesQuerySource = purchasesQuerySource.OrderBy(p => p.ExpiryDate);
                    break;
                case "title_asc":
                    purchasesQuerySource = purchasesQuerySource.OrderBy(p => p.Novel.Title);
                    break;
                case "title_desc":
                    purchasesQuerySource = purchasesQuerySource.OrderByDescending(p => p.Novel.Title);
                    break;
                case "expiry_asc":
                    purchasesQuerySource = purchasesQuerySource.OrderBy(p => p.ExpiryDate);
                    break;
                case "expiry_desc":
                default:
                    purchasesQuerySource = purchasesQuerySource.OrderByDescending(p => p.ExpiryDate);
                    break;
            }

            // Now, create a PagedList of the DTOs by projecting *after* filtering and sorting the entities.
            // The PagedList.CreateAsync will handle pagination on the projected DTOs query.
            // However, the DaysRemaining calculation involving DateTime.UtcNow cannot be translated by EF Core.
            // So, we paginate the entities, then map to DTOs and calculate DaysRemaining.

            var pagedEntities = await PagedList<NovelPurchase>.CreateAsync(purchasesQuerySource, page, LibraryPageSize);

            var dtoList = pagedEntities.Items.Select(p => new NovelPurchaseDto
            {
                Id = p.Id,
                NovelId = p.NovelId,
                NovelTitle = p.Novel.Title,
                NovelCoverImage = p.Novel.CoverImage,
                ExpiryDate = p.ExpiryDate,
                CoinsSpent = p.CoinsSpent,
                // PurchaseDate = p.PurchaseDate, // Include if NovelPurchase entity has it
                DaysRemaining = (p.ExpiryDate - DateTime.UtcNow).TotalDays > 0
                                    ? Math.Ceiling((p.ExpiryDate - DateTime.UtcNow).TotalDays)
                                    : 0
            }).ToList();

            // Create a new PagedList for the DTOs, using the pagination data from the entity query
            var pagedDtos = new PagedList<NovelPurchaseDto>(
                dtoList, // The items for the current page
                pagedEntities.TotalCount,
                pagedEntities.PageNumber,
                pagedEntities.PageSize
            );
            return Ok(new { success = true, data = pagedDtos });
        }

        [HttpGet("GetCoinHistory")]
        public async Task<IActionResult> GetCoinHistory(int page = 1, string searchString = null, string searchType = null) // Added search params
        {
            var userId = GetUserId();
            if (string.IsNullOrEmpty(userId)) return Unauthorized(new { success = false, message = "User not authenticated." });

            var wallet = await _context.UserWallets.AsNoTracking().Select(w => new { w.Id, w.UserId }).FirstOrDefaultAsync(w => w.UserId == userId);
            if (wallet == null) return Ok(new { success = true, data = PagedList<CoinTransactionDto>.Create(new List<CoinTransactionDto>(), 1, HistoryPageSize) });

            var transactionsQuery = _context.CoinTransactions
                .Where(t => t.WalletId == wallet.Id); // Link to wallet first

            // Apply Search Filter
            if (!string.IsNullOrEmpty(searchString))
            {
                if (searchType == "type")
                {
                    // Attempt to parse searchString as TransactionType enum
                    if (Enum.TryParse<TransactionType>(searchString, true, out var transactionType))
                    {
                        transactionsQuery = transactionsQuery.Where(t => t.Type == transactionType);
                    }
                    else
                    {
                        // Handle invalid type search string - maybe return no results or ignore
                        // For now, let's assume it might lead to no results if parsing fails.
                    }
                }
                else // Default to searching description
                {
                    transactionsQuery = transactionsQuery.Where(t => t.Description.Contains(searchString));
                }
            }

            // Include navigation properties for DTO mapping AFTER filtering if possible
            transactionsQuery = transactionsQuery.Include(t => t.Novel);

            var orderedQuery = transactionsQuery.OrderByDescending(t => t.CreatedAt)
                .Select(t => new CoinTransactionDto
                {
                    Id = t.Id,
                    CreatedAt = t.CreatedAt,
                    Type = t.Type,
                    Amount = t.Amount,
                    Description = t.Description,
                    NovelId = t.NovelId,
                    NovelTitle = t.Novel != null ? t.Novel.Title : null
                });

            var pagedTransactions = await PagedList<CoinTransactionDto>.CreateAsync(orderedQuery.AsNoTracking(), page, HistoryPageSize);
            return Ok(new { success = true, data = pagedTransactions });
        }

        [HttpPost("InitiateCoinPurchase")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> InitiateCoinPurchase([FromBody] InitiateCoinPurchaseRequest requestDto)
        { 
            if (!ModelState.IsValid) return BadRequest(new { success = false, message = "Invalid purchase request.", errors = ModelState });

            var user = await _userManager.GetUserAsync(User);
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);
            if (wallet == null)
            {
                wallet = new UserWallet { UserId = user.Id, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                _context.UserWallets.Add(wallet);
                await _context.SaveChangesAsync();
            }

            var pricingTier = await _context.CoinPricingTiers
                .Where(t => t.IsActive && t.MinimumAmount <= requestDto.Amount)
                .OrderByDescending(t => t.MinimumAmount)
                .AsNoTracking().FirstOrDefaultAsync();
            int pricePerCoin = pricingTier?.PricePerCoin ?? 1000;
            int totalPrice = requestDto.Amount * pricePerCoin;

            string orderId = $"LN_COIN_{Guid.NewGuid().ToString("N").Substring(0, 12)}_{DateTime.UtcNow.Ticks}";

            var paymentRequest = new Services.Payments.PaymentRequest
            {
                OrderId = orderId,
                UserId = user.Id,
                Amount = totalPrice, // Passed as int
                Currency = "VND",
                Description = $"Purchase {requestDto.Amount} NovelCoins",
                ReturnUrl = Url.ActionLink("PaymentCallback", "WalletApi", new { area = "" }), // Needs to be absolute for some gateways. Use Request.Scheme, Request.Host
                PaymentMethod = requestDto.PaymentMethod,
                CoinsAmount = requestDto.Amount,
                Email = user.Email
            };
            paymentRequest.ReturnUrl = $"{Request.Scheme}://{Request.Host}{Url.Action("PaymentCallback", "WalletApi", new { area = "" })}";


            IPaymentService paymentService;
            try { paymentService = _paymentServiceFactory.GetPaymentService(requestDto.PaymentMethod); }
            catch (ArgumentException ex) { return BadRequest(new { success = false, message = ex.Message }); }

            var paymentResult = await paymentService.ProcessPaymentAsync(paymentRequest);

            if (paymentResult.Success)
            {
                var pendingPaymentDetails = new ApiPendingPayment
                {
                    TransactionId = paymentResult.TransactionId ?? orderId,
                    UserId = user.Id,
                    CoinsAmount = requestDto.Amount,
                    TotalPrice = totalPrice,
                    PaymentMethod = requestDto.PaymentMethod,
                    ValidationToken = Guid.NewGuid().ToString("N"),
                    BankDetails = paymentResult.BankDetails, // Populate from paymentResult
                    ClientSecret = paymentResult.ClientSecret // Populate for Stripe
                };
                // TODO: Securely store pendingPaymentDetails (e.g., in a temporary DB table with expiry)
                // keyed by pendingPaymentDetails.TransactionId or pendingPaymentDetails.ValidationToken
                // For client to send back ValidationToken with TransactionId for ConfirmClientPayment.

                return Ok(new InitiateCoinPurchaseResponse
                {
                    Success = true,
                    Message = paymentResult.Message,
                    RedirectUrl = paymentResult.RedirectUrl,
                    ClientSecret = paymentResult.ClientSecret,
                    BankDetails = paymentResult.BankDetails,
                    TransactionReference = pendingPaymentDetails.TransactionId,
                    CoinsToPurchase = requestDto.Amount,
                    TotalPrice = totalPrice,
                    PendingPaymentDetails = pendingPaymentDetails // Send this to client to hold
                });
            }
            else
            {
                return BadRequest(new { success = false, message = paymentResult.Message ?? "Payment initiation failed." });
            }
        }

        [HttpPost("PaymentCallback")]
        [AllowAnonymous]
        public async Task<IActionResult> PaymentCallback([FromQuery] string orderId, [FromQuery] string resultCode, [FromQuery] string message, /* MoMo specific */
                                                         [FromQuery] string vnp_TxnRef, [FromQuery] string vnp_ResponseCode, /* VNPAY specific */
                                                         [FromQuery] string stripePaymentIntentId, [FromQuery] string stripeStatus /* Stripe-like manual callback */)
        {
            // THIS IS A SERVER-TO-SERVER IPN - VERY IMPORTANT TO VALIDATE SECURELY
            _context.ChangeTracker.QueryTrackingBehavior = QueryTrackingBehavior.TrackAll; // Ensure entities are tracked for update

            Console.WriteLine($"IPN Callback received. OrderId: {orderId}, ResultCode: {resultCode}, Message: {message}, VNP_TxnRef: {vnp_TxnRef}, VNP_Resp: {vnp_ResponseCode}");

            // TODO: Based on which parameters are present, determine gateway and validate the callback authenticity
            // (e.g., checksum for MoMo/VNPAY, webhook signature for Stripe).
            // This is a simplified placeholder.

            string relevantTransactionId = null;
            bool paymentOfficiallySucceeded = false;
            PaymentMethod methodUsed = PaymentMethod.CreditCard; // Determine this from stored pending transaction

            // Example: MoMo might use 'orderId' and 'resultCode == 0'
            if (!string.IsNullOrEmpty(orderId) && !string.IsNullOrEmpty(resultCode))
            {
                relevantTransactionId = orderId;
                if (resultCode == "0") paymentOfficiallySucceeded = true; // MoMo success
                methodUsed = PaymentMethod.MobilePayment; // Assuming MoMo
            }
            // Example: VNPAY
            else if (!string.IsNullOrEmpty(vnp_TxnRef) && !string.IsNullOrEmpty(vnp_ResponseCode))
            {
                relevantTransactionId = vnp_TxnRef;
                if (vnp_ResponseCode == "00") paymentOfficiallySucceeded = true; // VNPAY success
                // Determine methodUsed based on stored pending transaction if possible
            }
            // Example: Stripe (usually handled by webhooks, but if a manual callback parameter)
            else if (!string.IsNullOrEmpty(stripePaymentIntentId) && stripeStatus == "succeeded")
            {
                relevantTransactionId = stripePaymentIntentId;
                paymentOfficiallySucceeded = true;
                methodUsed = PaymentMethod.CreditCard;
            }


            if (paymentOfficiallySucceeded && !string.IsNullOrEmpty(relevantTransactionId))
            {
                // TODO: Find the *original* pending payment record from your DB using relevantTransactionId (which should be your OrderId)
                // For this example, we'll assume relevantTransactionId matches what would have been in ApiPendingPayment.TransactionId
                // and we directly find user and amount from it (which is not how a real IPN works without a DB lookup of the order).

                // THIS PART IS HIGHLY SIMPLIFIED AND NEEDS A PROPER PENDING ORDER SYSTEM
                // Let's assume we can find a temporary record or metadata from the payment intent if it was Stripe.
                // For now, we cannot reliably get CoinsAmount or UserId without a stored pending order.
                // This IPN endpoint should ideally only update a status, and coin crediting happens
                // when the user is redirected back and calls ConfirmClientPayment, OR if IPN is highly trusted.

                // Placeholder: If you stored metadata with Stripe (UserId, CoinsAmount)
                // var paymentIntentService = new Stripe.PaymentIntentService();
                // var paymentIntent = await paymentIntentService.GetAsync(relevantTransactionId);
                // string userIdFromMeta = paymentIntent.Metadata.TryGetValue("UserId", out var uid) ? uid : null;
                // int coinsFromMeta = paymentIntent.Metadata.TryGetValue("CoinsAmount", out var ca) && int.TryParse(ca, out int c) ? c : 0;

                // if(!string.IsNullOrEmpty(userIdFromMeta) && coinsFromMeta > 0) {
                //    // Proceed to credit coins like in ConfirmClientPayment
                // }

                Console.WriteLine($"IPN: Payment for {relevantTransactionId} succeeded. Coins would be credited here in a full system.");
                return Ok(new { message = "IPN Handled." });
            }
            Console.WriteLine($"IPN: Payment for {relevantTransactionId} did NOT succeed or was not fully processed by this simplified handler.");
            return BadRequest(new { message = "IPN received but not successfully processed." });
        }


        [HttpPost("ConfirmClientPayment")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> ConfirmClientPayment([FromBody] ApiPendingPayment clientPendingPayment)
        {  
            if (clientPendingPayment == null || string.IsNullOrEmpty(clientPendingPayment.TransactionId) || string.IsNullOrEmpty(clientPendingPayment.ValidationToken))
            {
                return BadRequest(new { success = false, message = "Invalid payment confirmation data." });
            }

            // TODO: Fetch the stored ValidationToken for clientPendingPayment.TransactionId from your temporary store (DB, Cache)
            // string storedToken = await GetStoredValidationTokenAsync(clientPendingPayment.TransactionId);
            // if(storedToken != clientPendingPayment.ValidationToken) {
            //    return BadRequest(new { success = false, message = "Payment validation failed." });
            // }
            // Once validated, remove the token from store to prevent reuse.


            var user = await _userManager.FindByIdAsync(clientPendingPayment.UserId);
            if (user == null || user.Id != GetUserId())
            {
                return Forbid(); // Or BadRequest if preferred over 403
            }
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);
            if (wallet == null) return NotFound(new { success = false, message = "Wallet not found." });

            if (await _context.CoinTransactions.AnyAsync(t => t.ReferenceId == clientPendingPayment.TransactionId && t.Type == TransactionType.Purchase))
            {
                return Ok(new { success = true, message = "Payment already processed." }); // Idempotency
            }

            wallet.NovelCoins += clientPendingPayment.CoinsAmount;
            wallet.LastUpdated = DateTime.UtcNow;

            _context.CoinTransactions.Add(new CoinTransaction
            {
                WalletId = wallet.Id,
                Amount = clientPendingPayment.CoinsAmount,
                Type = TransactionType.Purchase,
                Description = $"Purchased {clientPendingPayment.CoinsAmount} NovelCoins via {clientPendingPayment.PaymentMethod} (Client Confirmed)",
                ReferenceId = clientPendingPayment.TransactionId,
                CreatedAt = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
            // TODO: Remove the temporary pending payment record/token from your store.

            return Ok(new { success = true, message = $"Successfully purchased {clientPendingPayment.CoinsAmount} NovelCoins!" });
        }


        [HttpPost("PurchaseNovel")]
        //[ValidateAntiForgeryToken]
        public async Task<IActionResult> PurchaseNovel([FromBody] NovelPurchaseRequest request)
        {
            if (!ModelState.IsValid)
            {
                // This would typically return a 400 with model state errors, not a 415
                return BadRequest(new { success = false, errors = ModelState, message = "Invalid purchase request." });
            }

            var userId = GetUserId();
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == userId);
            int costInCoins = request.Days;

            if (wallet == null || wallet.NovelCoins < costInCoins)
            {
                return BadRequest(new { success = false, message = "Not enough NovelCoins." });
            }

            var novel = await _context.Novels.FindAsync(request.NovelId);
            if (novel == null) return NotFound(new { success = false, message = "Novel not found." });

            var existingPurchase = await _context.NovelPurchases
                .Where(p => p.UserId == userId && p.NovelId == request.NovelId && p.ExpiryDate > DateTime.UtcNow)
                .FirstOrDefaultAsync();

            DateTime newExpiryDate; string action = "purchased";
            if (existingPurchase != null)
            {
                newExpiryDate = existingPurchase.ExpiryDate.AddDays(request.Days);
                existingPurchase.ExpiryDate = newExpiryDate;
                existingPurchase.CoinsSpent += costInCoins; action = "extended";
            }
            else
            {
                newExpiryDate = DateTime.UtcNow.AddDays(request.Days);
                _context.NovelPurchases.Add(new NovelPurchase { UserId = userId, NovelId = request.NovelId, PurchaseDate = DateTime.UtcNow, ExpiryDate = newExpiryDate, CoinsSpent = costInCoins });
            }

            wallet.NovelCoins -= costInCoins;
            wallet.LastUpdated = DateTime.UtcNow;
            _context.CoinTransactions.Add(new CoinTransaction { WalletId = wallet.Id, Amount = costInCoins, Type = TransactionType.Spend, Description = $"{(action == "purchased" ? "Purchased" : "Extended")} {request.Days} day(s) access to '{novel.Title}'. New Expiry: {newExpiryDate:yyyy-MM-dd HH:mm}", NovelId = request.NovelId, CreatedAt = DateTime.UtcNow });

            await _context.SaveChangesAsync();
            return Ok(new { success = true, message = $"Successfully {action} {request.Days} day(s) access to '{novel.Title}'!" });
        }


        [HttpPost("RedeemPromoCode")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> RedeemPromoCode([FromBody] PromoCodeRedeemRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.PromoCode))
                return BadRequest(new { success = false, message = "Promo code cannot be empty." });

            var userId = GetUserId();
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == userId);
            if (wallet == null)
            {
                wallet = new UserWallet { UserId = userId, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                _context.UserWallets.Add(wallet);
            }

            string normalizedCode = request.PromoCode.Trim().ToUpper();
            if (await _context.PromoCodeRedemptions.AnyAsync(r => r.UserId == userId && r.PromoCode == normalizedCode))
                return BadRequest(new { success = false, message = "Code already redeemed." });

            var validPromoCode = await _context.PromoCodes.FirstOrDefaultAsync(p => p.Code == normalizedCode);
            // Stricter check
            if (validPromoCode == null) return BadRequest(new { success = false, message = "Invalid promo code." });
            if (!validPromoCode.IsActive) return BadRequest(new { success = false, message = "Promo code is not active." });
            if (validPromoCode.ExpiryDate < DateTime.UtcNow) return BadRequest(new { success = false, message = "Promo code has expired." });
            if (validPromoCode.MaxUses > 0 && validPromoCode.CurrentUses >= validPromoCode.MaxUses) return BadRequest(new { success = false, message = "Promo code usage limit reached." });


            validPromoCode.CurrentUses++;
            wallet.NovelCoins += validPromoCode.CoinsAmount;
            wallet.LastUpdated = DateTime.UtcNow;
            _context.CoinTransactions.Add(new CoinTransaction { WalletId = wallet.Id, Amount = validPromoCode.CoinsAmount, Type = TransactionType.Bonus, Description = $"Redeemed promo: {normalizedCode}", ReferenceId = $"PROMO_{normalizedCode}", CreatedAt = DateTime.UtcNow });
            _context.PromoCodeRedemptions.Add(new PromoCodeRedemption { UserId = userId, PromoCode = normalizedCode, RedeemedAt = DateTime.UtcNow });

            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = $"Code redeemed! +{validPromoCode.CoinsAmount} coins added." });
        }


        [HttpPost("GiftCoins")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> GiftCoins([FromBody] GiftCoinsRequest request)
        {
            if (!ModelState.IsValid) return BadRequest(new { success = false, errors = ModelState });

            var senderId = GetUserId();
            var sender = await _userManager.FindByIdAsync(senderId); // Get sender object for display name
            if (sender == null) return Unauthorized(new { success = false, message = "Sender not found." });


            var senderWallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == senderId);

            if (senderWallet == null || senderWallet.NovelCoins < request.Amount)
                return BadRequest(new { success = false, message = "Not enough coins." });

            var recipient = await _userManager.FindByEmailAsync(request.RecipientEmail); // Find by Email
            if (recipient == null) return NotFound(new { success = false, message = "Recipient email not found." });
            if (recipient.Id == senderId) return BadRequest(new { success = false, message = "Cannot gift to yourself." });

            var recipientWallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == recipient.Id);
            if (recipientWallet == null)
            {
                recipientWallet = new UserWallet { UserId = recipient.Id, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                _context.UserWallets.Add(recipientWallet);
            }

            senderWallet.NovelCoins -= request.Amount;
            senderWallet.LastUpdated = DateTime.UtcNow;
            recipientWallet.NovelCoins += request.Amount;
            recipientWallet.LastUpdated = DateTime.UtcNow;

            var senderTransaction = new CoinTransaction
            {
                WalletId = senderWallet.Id,
                Amount = request.Amount,
                Type = TransactionType.Spend,
                Description = $"Gifted {request.Amount} coins to {recipient.DisplayName ?? recipient.Email}.", // Use Email if DisplayName is null
                CreatedAt = DateTime.UtcNow
            };
            var recipientTransaction = new CoinTransaction
            {
                WalletId = recipientWallet.Id,
                Amount = request.Amount,
                Type = TransactionType.Bonus,
                Description = $"Received {request.Amount} coins gift from {sender.DisplayName ?? sender.Email}.", // Use Email if DisplayName is null
                CreatedAt = DateTime.UtcNow
            };
            _context.CoinTransactions.AddRange(senderTransaction, recipientTransaction);

            await _context.SaveChangesAsync();
            // Return a data object, even if it's just repeating the message or status
            return Ok(new
            {
                success = true,
                message = $"Successfully gifted {request.Amount} coins to {recipient.DisplayName ?? recipient.Email}.",
                data = new
                { // Add a data object
                    recipientName = recipient.DisplayName ?? recipient.Email,
                    amountGifted = request.Amount
                }
            });
        }

        [HttpPost("RefundPurchase")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> RefundPurchase([FromBody] RefundPurchaseRequest request)
        {
            if (!ModelState.IsValid) return BadRequest(new { success = false, errors = ModelState });

            var userId = GetUserId();
            var purchase = await _context.NovelPurchases
                .Include(p => p.Novel)
                .FirstOrDefaultAsync(p => p.Id == request.PurchaseId && p.UserId == userId);

            if (purchase == null) return NotFound(new { success = false, message = "Purchase not found or does not belong to user." });

            if (purchase.ExpiryDate <= DateTime.UtcNow)
                return BadRequest(new { success = false, message = "Cannot refund an expired purchase." });

            TimeSpan timeRemaining = purchase.ExpiryDate - DateTime.UtcNow;
            TimeSpan totalDuration = purchase.ExpiryDate - purchase.PurchaseDate;

            if (totalDuration.TotalMinutes <= 0)
                return BadRequest(new { success = false, message = "Invalid purchase duration." });
            if (totalDuration.TotalHours < 24 || timeRemaining.TotalHours < 1) // Your refund policy
                return BadRequest(new { success = false, message = "Not eligible for refund based on time." });

            double refundRatio = timeRemaining.TotalMinutes / totalDuration.TotalMinutes;
            int refundAmount = (int)Math.Floor(purchase.CoinsSpent * refundRatio * 0.7);
            if (refundAmount < 1 && purchase.CoinsSpent >= 1) refundAmount = 1;
            else if (refundAmount < 1) return BadRequest(new { success = false, message = "Refund amount too small." });

            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == userId);
            if (wallet == null) return StatusCode(500, new { success = false, message = "User wallet missing." });

            wallet.NovelCoins += refundAmount;
            wallet.LastUpdated = DateTime.UtcNow;
            _context.CoinTransactions.Add(new CoinTransaction { WalletId = wallet.Id, Amount = refundAmount, Type = TransactionType.Refund, Description = $"Refund for '{purchase.Novel.Title}'", NovelId = purchase.NovelId, CreatedAt = DateTime.UtcNow });
            _context.NovelPurchases.Remove(purchase);
            await _context.SaveChangesAsync();

            return Ok(new { success = true, message = $"Refund processed. {refundAmount} coins added." });
        }
        // In WalletApiController.cs

        [HttpGet("GetUserCoinBalance")]
        public async Task<IActionResult> GetUserCoinBalance()
        {
            var userId = GetUserId(); // Assumes user is authorized due to [Authorize] on controller
            if (string.IsNullOrEmpty(userId))
            {
                // Should not happen if [Authorize] is effective, but good practice
                return Ok(new { success = true, data = new { novelCoins = 0 } });
            }

            var wallet = await _context.UserWallets
                .AsNoTracking()
                .FirstOrDefaultAsync(w => w.UserId == userId);

            return Ok(new { success = true, data = new { novelCoins = wallet?.NovelCoins ?? 0 } });
        }
    }
}