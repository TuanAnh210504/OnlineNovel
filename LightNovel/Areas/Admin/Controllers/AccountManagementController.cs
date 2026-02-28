using LightNovel.Models; // For UserDataExportViewModel, etc. which might now be defined here
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore; // For Include in Export
using System;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic; // For List in Export
using System.Text.Json; // For System.Text.Json
using System.Text.Json.Serialization; // For ReferenceHandler
using System.ComponentModel.DataAnnotations; // For ViewModels


namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class AccountManagementController : Controller
    {
        private readonly UserManager<ApplicationUser> _userManager;
        // RoleManager is not strictly needed here anymore if all role logic is API-driven
        // private readonly RoleManager<IdentityRole> _roleManager; 
        private readonly ApplicationDbContext _context;

        public AccountManagementController(
            UserManager<ApplicationUser> userManager,
            // RoleManager<IdentityRole> roleManager,
            ApplicationDbContext context)
        {
            _userManager = userManager;
            // _roleManager = roleManager;
            _context = context;
        }

        public IActionResult Index() => View();
        public IActionResult Details(string id)
        {
            if (string.IsNullOrEmpty(id)) return NotFound();
            ViewBag.UserId = id;
            return View();
        }
        public IActionResult Create() => View();
        public IActionResult Edit(string id)
        {
            if (string.IsNullOrEmpty(id)) return NotFound();
            ViewBag.UserId = id;
            return View();
        }
        public IActionResult Delete(string id)
        {
            if (string.IsNullOrEmpty(id)) return NotFound();
            ViewBag.UserId = id;
            return View();
        }
        public IActionResult AddCoins(string id)
        {
            if (string.IsNullOrEmpty(id)) return NotFound();
            ViewBag.UserId = id;
            return View();
        }
        public IActionResult UserStats() => View();
        public IActionResult PromoCodeHistory() => View();
        public IActionResult PurchaseHistory() => View();
        public IActionResult BulkCoins() => View();
        public IActionResult ActivityLog(string id)
        {
            if (string.IsNullOrEmpty(id)) return NotFound();
            ViewBag.UserId = id;
            return View();
        }

        public async Task<IActionResult> ExportUserData(string id)
        {
            if (id == null) return NotFound();
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();

            var roles = await _userManager.GetRolesAsync(user);
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == id);

            // Eagerly load related entities for transactions if needed
            var coinTransactions = await _context.CoinTransactions
                .Where(t => t.Wallet.UserId == id) // Assuming Wallet navigation prop exists
                .OrderByDescending(t => t.CreatedAt)
                .ToListAsync();

            var bookmarks = await _context.UserBookmark.Where(b => b.UserId == id).Include(b => b.Novel).OrderByDescending(b => b.AddedDate).ToListAsync();
            var readingHistory = await _context.UserReadingHistories.Where(h => h.UserId == id).Include(h => h.Novel).Include(h => h.Chapter).OrderByDescending(h => h.LastRead).ToListAsync();
            var chapterComments = await _context.ChapterComments.Where(c => c.UserId == id).Include(c => c.Chapter).ThenInclude(ch => ch.Novel).OrderByDescending(c => c.CreatedAt).ToListAsync();
            var novelComments = await _context.NovelComments.Where(c => c.UserId == id).Include(c => c.Novel).OrderByDescending(c => c.CreatedAt).ToListAsync();
            var promoRedemptions = await _context.PromoCodeRedemptions.Where(p => p.UserId == id).OrderByDescending(p => p.RedeemedAt).ToListAsync();
            var novelPurchases = await _context.NovelPurchases.Where(p => p.UserId == id).Include(p => p.Novel).OrderByDescending(p => p.PurchaseDate).ToListAsync();

            var exportModel = new UserDataExportViewModel
            {
                User = user,
                Roles = roles.ToList(),
                Wallet = wallet,
                CoinTransactions = coinTransactions,
                Bookmarks = bookmarks,
                ReadingHistory = readingHistory,
                ChapterComments = chapterComments,
                NovelComments = novelComments,
                PromoRedemptions = promoRedemptions,
                NovelPurchases = novelPurchases,
                ExportDate = DateTime.UtcNow
            };

            var options = new JsonSerializerOptions { WriteIndented = true, ReferenceHandler = ReferenceHandler.Preserve };
            var json = System.Text.Json.JsonSerializer.Serialize(exportModel, options);
            return File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", $"user-{id}-data-export.json");
        }
    }

    // Keep ViewModel definitions here as per your original structure so API controller can find them in this namespace.
    // Helper class for user statistics view model
    public class UserStatsViewModel
    {
        public int TotalUsers { get; set; }
        public int NewUsersToday { get; set; }
        public int ActiveUsersToday { get; set; }
        public int TotalCoinsInSystem { get; set; }
        public int TotalCoinsPurchased { get; set; }
        public int TotalCoinsSpent { get; set; }
        public int TotalBookmarks { get; set; }
        public int TotalReadingHistoryEntries { get; set; }
        public int TotalComments { get; set; }
        public decimal TotalRevenue { get; set; }
        public List<UserSpendingInfo> TopSpenders { get; set; } = new List<UserSpendingInfo>();
        // Modified to match API DTO for recent transactions to avoid EF Core circular references
        public List<CoinTransactionDto> RecentTransactions { get; set; } = new List<CoinTransactionDto>();
    }

    public class CoinTransactionDto
    {
        public int Id { get; set; }
        public string FormattedDate { get; set; }
        public TransactionType Type { get; set; }
        public string TypeName { get; set; }
        public int Amount { get; set; }
        public string Description { get; set; }
    }


    public class UserSpendingInfo
    {
        public string UserId { get; set; }
        public string UserName { get; set; }
        public string DisplayName { get; set; }
        public int TotalCoinsPurchased { get; set; } // Renamed from TotalSpent for clarity (coins vs money)
        public decimal MoneySpent { get; set; }
    }

    public class BulkCoinOperationViewModel
    {
        [Required]
        [Display(Name = "User IDs (comma separated)")]
        public string UserIds { get; set; }

        [Required]
        [Range(1, 100000)] // Increased range
        [Display(Name = "Coins Amount")]
        public int CoinsAmount { get; set; }

        [Required]
        [Display(Name = "Transaction Type")]
        public TransactionType TransactionType { get; set; } = TransactionType.Bonus;

        [Required]
        [StringLength(255)]
        [Display(Name = "Description")]
        public string Description { get; set; } = "Bulk operation";
    }
    public class UserViewModel // This ViewModel was used in your original Admin Index and Delete pages
    {
        public ApplicationUser User { get; set; } // Might simplify this to avoid sending full EF object
        public string Roles { get; set; }
        public int BookmarkCount { get; set; }
        public int HistoryCount { get; set; }
        public int CurrentCoins { get; set; }
        public int TotalComments { get; set; }
        // Other properties like CoinsPurchased, MoneySpent were in the previous UserViewModel.
        // The API returns a simpler DTO for the index page. This might need adjustment
        // or removal if not used by Delete.cshtml JS anymore.
    }


    public class CreateUserViewModel
    {
        [Required][EmailAddress] public string Email { get; set; }
        [Required][StringLength(100, MinimumLength = 6)][DataType(DataType.Password)] public string Password { get; set; }
        [Required][StringLength(100)] public string DisplayName { get; set; }
        [StringLength(500)] public string About { get; set; }
        public string Role { get; set; }
        [Range(0, 10000)] public int InitialCoins { get; set; } = 0;
    }

    public class EditUserViewModel
    {
        [Required] public string Id { get; set; }
        [Required][EmailAddress] public string Email { get; set; }
        [Required][StringLength(100)] public string DisplayName { get; set; }
        [StringLength(500)] public string? About { get; set; }

        // For displaying the current image and for image upload logic
        [Display(Name = "Current Profile Image URL")]
        public string? ProfileImage { get; set; } // Path to current image, will be used if no new image uploaded

        [Display(Name = "Upload New Profile Image")]
        public IFormFile? NewProfileImageFile { get; set; } // For the uploaded file

        public string? Role { get; set; }
        [StringLength(100, MinimumLength = 6)]
        [DataType(DataType.Password)]
        [Display(Name = "New Password (leave empty to keep current)")]
        public string? NewPassword { get; set; }
        [Display(Name = "Current Coins")]
        [Range(0, 1000000)] public int CurrentCoins { get; set; }
    }

    public class AddCoinsViewModel
    {
        [Required] public string UserId { get; set; }

        // Make these nullable as they are not sent in the POST payload
        // They are primarily for display purposes on the GET request (GetAddCoinsInfo)
        [Display(Name = "Username")]
        public string? UserName { get; set; }

        [Display(Name = "Display Name")]
        public string? DisplayName { get; set; }

        [Display(Name = "Current Coins")]
        public int? CurrentCoins { get; set; } // int is a value type, so int? for nullable

        [Required][Range(1, 100000)] public int CoinsToAdd { get; set; }
        [Required] public TransactionType TransactionType { get; set; } = TransactionType.Bonus;
        [Required][StringLength(255)] public string Description { get; set; } = "Administrative adjustment";
    }
    public class PromoCodeRedemptionViewModel // Original from AccountManagementController
    {
        public string PromoCode { get; set; }
        public DateTime RedeemedAt { get; set; } // JS will use a formatted string from API
        public string UserId { get; set; }
        public string UserName { get; set; }
        public string DisplayName { get; set; }
        public string FormattedRedeemedAt { get; set; } // For JS to use directly
    }

    public class PurchaseViewModel // Original from AccountManagementController
    {
        public int TransactionId { get; set; }
        public int CoinsAmount { get; set; }
        public decimal MoneyAmount { get; set; }
        public DateTime PurchaseDate { get; set; } // JS will use a formatted string from API
        public string UserId { get; set; }
        public string UserName { get; set; }
        public string DisplayName { get; set; }
        public string FormattedPurchaseDate { get; set; } // For JS to use directly
    }

    // This UserDataExportViewModel seems correct to keep here as it's used by the MVC ExportUserData action.
    public class UserDataExportViewModel
    {
        public ApplicationUser User { get; set; }
        public List<string> Roles { get; set; }
        public UserWallet Wallet { get; set; }
        public List<CoinTransaction> CoinTransactions { get; set; }
        public List<UserBookmark> Bookmarks { get; set; }
        public List<UserReadingHistory> ReadingHistory { get; set; }
        public List<ChapterComment> ChapterComments { get; set; }
        public List<NovelComment> NovelComments { get; set; }
        public List<PromoCodeRedemption> PromoRedemptions { get; set; }
        public List<NovelPurchase> NovelPurchases { get; set; }
        public DateTime ExportDate { get; set; }
    }
}