using LightNovel.Models;
using LightNovel.Areas.Admin.Controllers; // For ViewModels like UserStatsViewModel, AddCoinsViewModel etc.
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic;
using LightNovel.Utilities; // For TimeZoneHelper

namespace LightNovel.Areas.Admin.Controllers.Api
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    [Route("api/admin/[controller]/[action]")]
    [ApiController]
    public class AccountManagementAPIController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _environment;


        public AccountManagementAPIController(
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            ApplicationDbContext context,
            IWebHostEnvironment environment) 
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _context = context;
            _environment = environment; 
        }
        private string FormatVietnamTime(DateTime dt)
        {
            // Check if DateTime is Unspecified and assume UTC if so
            // This is a common scenario if DateTimeKind was not set when reading from DB or creating new DateTime
            if (dt.Kind == DateTimeKind.Unspecified)
            {
                dt = DateTime.SpecifyKind(dt, DateTimeKind.Utc);
            }
            else if (dt.Kind == DateTimeKind.Local) // If it's local, convert to UTC first
            {
                dt = dt.ToUniversalTime();
            }
            // Now dt is definitely UTC or was assumed to be UTC
            return TimeZoneHelper.GetVietnamTime(dt).ToString("g");
        }

        private string FormatVietnamTimeDateOnly(DateTime dt)
        {
            // Same kind handling as above
            if (dt.Kind == DateTimeKind.Unspecified)
            {
                dt = DateTime.SpecifyKind(dt, DateTimeKind.Utc);
            }
            else if (dt.Kind == DateTimeKind.Local)
            {
                dt = dt.ToUniversalTime();
            }
            return TimeZoneHelper.GetVietnamTime(dt).ToString("d");
        }

        [HttpGet]
        public async Task<IActionResult> GetUsers(string? searchString, int page = 1, int pageSize = 10) // Page size is set in the JS file initUserIndexPage
        {
            var query = _userManager.Users.AsQueryable();
            if (!string.IsNullOrEmpty(searchString))
            {
                query = query.Where(u => u.UserName.Contains(searchString) || u.Email.Contains(searchString) || u.DisplayName.Contains(searchString));
            }

            var totalUsers = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalUsers / (double)pageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            var users = await query.OrderByDescending(u => u.LastActivity)
                                   .Skip((page - 1) * pageSize).Take(pageSize)
                                   .ToListAsync();

            var userViewModels = new List<object>();
            foreach (var user in users)
            {
                var roles = await _userManager.GetRolesAsync(user);
                var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);

                userViewModels.Add(new
                {
                    Id = user.Id,
                    DisplayName = user.DisplayName,
                    Email = user.Email,
                    Roles = string.Join(", ", roles),
                    CurrentCoins = wallet?.NovelCoins ?? 0,
                    LastActivity = FormatVietnamTime(user.LastActivity),         // Using descriptive name
                    Registered = FormatVietnamTimeDateOnly(user.Registered)    // Using descriptive name
                });
            }
            return Ok(new { Users = userViewModels, CurrentPage = page, TotalPages = totalPages, PageSize = pageSize, SearchString = searchString, TotalUsers = totalUsers });
        }


        [HttpGet("{id}")]
        public async Task<IActionResult> GetUserDetails(
                    string id,
                    int commentsPage = 1,
                    int promosPage = 1,
                    int transactionsPage = 1,
                    int pageSize = 5) // Default page size for these sub-sections
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();

            var roles = await _userManager.GetRolesAsync(user);
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);

            // --- Paginated Coin Transactions ---
            List<object> formattedCoinTransactions = new List<object>();
            int totalCoinTransactions = 0;
            int totalCoinTransactionPages = 0;
            if (wallet != null) // Only query if wallet exists
            {
                var coinTransactionsQuery = _context.CoinTransactions
                                                .Where(t => t.WalletId == wallet.Id)
                                                .OrderByDescending(t => t.CreatedAt);
                totalCoinTransactions = await coinTransactionsQuery.CountAsync();
                totalCoinTransactionPages = (int)Math.Ceiling(totalCoinTransactions / (double)pageSize);
                transactionsPage = Math.Max(1, Math.Min(transactionsPage, totalCoinTransactionPages > 0 ? totalCoinTransactionPages : 1));

                var rawCoinTransactions = await coinTransactionsQuery
                    .Skip((transactionsPage - 1) * pageSize)
                    .Take(pageSize)
                    .Select(t => new { t.Id, t.CreatedAt, t.Type, t.Amount, t.Description })
                    .ToListAsync();
                formattedCoinTransactions = rawCoinTransactions.Select(t => (object)new
                {
                    t.Id,
                    Date = FormatVietnamTime(t.CreatedAt),
                    t.Type,
                    TypeName = t.Type.ToString(),
                    t.Amount,
                    t.Description
                }).ToList();
            }
            var coinTransactionsPageData = new
            {
                Items = formattedCoinTransactions,
                CurrentPage = transactionsPage,
                PageSize = pageSize,
                TotalItems = totalCoinTransactions,
                TotalPages = totalCoinTransactionPages
            };
            // --- End Coin Transactions ---

            // --- Paginated Comments ---
            var novelCommentsQuery = _context.NovelComments.Where(c => c.UserId == user.Id)
                .Select(c => new { c.Id, Source = "Novel", NovelTitle = c.Novel.Title, ChapterTitle = (string)null, c.CreatedAt, c.Content });
            var chapterCommentsQuery = _context.ChapterComments.Where(c => c.UserId == user.Id)
                .Select(c => new {
                    c.Id,
                    Source = "Chapter",
                    NovelTitle = (c.Chapter != null && c.Chapter.Novel != null) ? c.Chapter.Novel.Title : "N/A",
                    ChapterTitle = (c.Chapter != null) ? ("Ch. " + c.Chapter.ChapterNumber + ": " + c.Chapter.Title) : "N/A",
                    c.CreatedAt,
                    c.Content
                });
            var combinedCommentsQuery = novelCommentsQuery.Union(chapterCommentsQuery).OrderByDescending(c => c.CreatedAt);

            var totalCombinedComments = await combinedCommentsQuery.CountAsync();
            var totalCombinedCommentPages = (int)Math.Ceiling(totalCombinedComments / (double)pageSize);
            commentsPage = Math.Max(1, Math.Min(commentsPage, totalCombinedCommentPages > 0 ? totalCombinedCommentPages : 1));

            var rawCombinedComments = await combinedCommentsQuery
                .Skip((commentsPage - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();
            var formattedCombinedComments = rawCombinedComments.Select(c => new {
                c.Id,
                c.Source,
                Title = c.Source == "Novel" ? c.NovelTitle : $"{c.NovelTitle} - {c.ChapterTitle}",
                FormattedDate = FormatVietnamTime(c.CreatedAt),
                c.Content
            }).ToList();
            var commentsPageData = new
            {
                Items = formattedCombinedComments,
                CurrentPage = commentsPage,
                PageSize = pageSize,
                TotalItems = totalCombinedComments,
                TotalPages = totalCombinedCommentPages
            };
            // --- End Comments ---

            // --- Paginated Promo Codes ---
            var promoCodesQuery = _context.PromoCodeRedemptions.Where(p => p.UserId == user.Id)
                                        .OrderByDescending(p => p.RedeemedAt);
            var totalPromoCodes = await promoCodesQuery.CountAsync();
            var totalPromoCodePages = (int)Math.Ceiling(totalPromoCodes / (double)pageSize);
            promosPage = Math.Max(1, Math.Min(promosPage, totalPromoCodePages > 0 ? totalPromoCodePages : 1));

            var rawUsedPromoCodes = await promoCodesQuery
                .Skip((promosPage - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new { p.PromoCode, p.RedeemedAt })
                .ToListAsync();
            var formattedUsedPromoCodes = rawUsedPromoCodes.Select(p => new {
                p.PromoCode,
                FormattedDate = FormatVietnamTime(p.RedeemedAt)
            }).ToList();
            var promosPageData = new
            {
                Items = formattedUsedPromoCodes,
                CurrentPage = promosPage,
                PageSize = pageSize,
                TotalItems = totalPromoCodes,
                TotalPages = totalPromoCodePages
            };
            // --- End Promo Codes ---

            var coinsPurchased = await _context.CoinTransactions
                                    .Where(t => wallet != null && t.WalletId == wallet.Id && t.Type == TransactionType.Purchase)
                                    .SumAsync(t => t.Amount);
            var coinsSpent = await _context.CoinTransactions
                                    .Where(t => wallet != null && t.WalletId == wallet.Id && t.Type == TransactionType.Spend)
                                    .SumAsync(t => t.Amount);

            var viewModel = new
            {
                User = new
                {
                    user.Id,
                    user.DisplayName,
                    user.Email,
                    user.ProfileImage,
                    Registered = FormatVietnamTime(user.Registered),
                    LastActivity = FormatVietnamTime(user.LastActivity),
                    user.About
                },
                Roles = string.Join(", ", roles),
                BookmarkCount = await _context.UserBookmark.CountAsync(b => b.UserId == user.Id),
                HistoryCount = await _context.UserReadingHistories.CountAsync(h => h.UserId == user.Id),
                CoinsPurchased = coinsPurchased,
                CoinsSpent = coinsSpent,
                CurrentCoins = wallet?.NovelCoins ?? 0,
                MoneySpent = await CalculateUserSpentMoney(user.Id),
                TotalCommentsCount = totalCombinedComments, // For display if needed outside paginated list
                // Paginated data:
                CommentsPageData = commentsPageData,
                UsedPromoCodesPageData = promosPageData,
                CoinTransactionsPageData = coinTransactionsPageData
            };
            return Ok(viewModel);
        }

        [HttpGet]
        public async Task<IActionResult> GetRoles() => Ok(await _roleManager.Roles.Select(r => new { r.Id, r.Name }).ToListAsync());

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<IActionResult> CreateUser([FromBody] CreateUserViewModel model)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);

            // Check for existing email
            var existingUserByEmail = await _userManager.FindByEmailAsync(model.Email);
            if (existingUserByEmail != null)
            {
                // Add a model error that will be returned to the client
                ModelState.AddModelError("Email", "This email address is already in use.");
                return BadRequest(ModelState); // Return 400 with the specific error
            }

            // Check for existing username (if UserName is different from Email or if you want to enforce unique UserNames specifically)
            // Identity typically uses Email for UserName by default if not set otherwise.
            // var existingUserByUserName = await _userManager.FindByNameAsync(model.Email); // Assuming UserName is set to Email
            // if (existingUserByUserName != null)
            // {
            //     ModelState.AddModelError("UserName", "This username is already in use."); // Or a generic message
            //     return BadRequest(ModelState);
            // }


            var user = new ApplicationUser
            {
                UserName = model.Email, // Typically, UserName is set to Email for Identity
                Email = model.Email,
                DisplayName = model.DisplayName,
                About = model.About,
                EmailConfirmed = true, // Or false, and require email confirmation
                Registered = DateTime.UtcNow,
                LastActivity = DateTime.UtcNow
            };

            var result = await _userManager.CreateAsync(user, model.Password);
            if (!result.Succeeded)
            {
                // Add Identity errors to ModelState to return to client
                foreach (var error in result.Errors)
                {
                    ModelState.AddModelError(string.Empty, error.Description); // Key is empty string
                }
                return BadRequest(ModelState); // This structure IS handled by `errorData.errors[""]`
            }

            // Add to role
            await _userManager.AddToRoleAsync(user, string.IsNullOrEmpty(model.Role) ? "User" : model.Role);

            // Create wallet
            var wallet = new UserWallet { UserId = user.Id, NovelCoins = model.InitialCoins, LastUpdated = DateTime.UtcNow };
            _context.UserWallets.Add(wallet);
            // await _context.SaveChangesAsync(); // Save wallet first if its ID is needed immediately for something else before the final save

            if (model.InitialCoins > 0)
            {
                // If wallet.Id is auto-generated, ensure wallet is saved or WalletId is explicitly set if CoinTransaction requires it before final save.
                // Here, we are associating via the navigation property 'Wallet' if CoinTransaction model has it, or WalletId.
                // Since UserWallet is added to context, and CoinTransaction is added, EF Core can link them up on SaveChanges.
                _context.CoinTransactions.Add(new CoinTransaction
                {
                    // Wallet = wallet, // If you have Wallet navigation property on CoinTransaction
                    WalletId = wallet.Id, // Requires wallet.Id to be set, which happens on SaveChanges.
                                          // This implies a need to SaveChanges for wallet first, or let EF Core handle it if all added to context.
                                          // For simplicity, let's assume we save all at once.
                    Amount = model.InitialCoins,
                    Type = TransactionType.Bonus,
                    Description = "Initial coins allocation",
                    CreatedAt = DateTime.UtcNow
                });
            }

            await _context.SaveChangesAsync(); // Single SaveChanges for user, role assignment, wallet, and transaction

            return Ok(new { success = true, userId = user.Id });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetEditUser(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();
            var roles = await _userManager.GetRolesAsync(user);
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);
            return Ok(new EditUserViewModel { Id = user.Id, Email = user.Email, DisplayName = user.DisplayName, About = user.About, ProfileImage = user.ProfileImage, Role = roles.FirstOrDefault(), CurrentCoins = wallet?.NovelCoins ?? 0 });
        }

        [HttpPut("{id}"), ValidateAntiForgeryToken]
        public async Task<IActionResult> EditUser(string id, [FromForm] EditUserViewModel model) // Change to [FromForm] for file upload
        {
            if (id != model.Id) return BadRequest(new { message = "ID mismatch." });
            // ModelState.IsValid will be checked, but IFormFile validation is tricky with [FromBody]
            // [FromForm] is necessary for IFormFile

            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound(new { message = "User not found." });

            // Handle profile image update
            if (model.NewProfileImageFile != null && model.NewProfileImageFile.Length > 0)
            {
                // Validate file type and size if needed here
                // e.g., if (!model.NewProfileImageFile.ContentType.StartsWith("image/")) { ModelState.AddModelError("NewProfileImageFile", "Invalid file type."); }
                // if (model.NewProfileImageFile.Length > 2 * 1024 * 1024) { ModelState.AddModelError("NewProfileImageFile", "File size exceeds 2MB."); }
                // if (!ModelState.IsValid) return BadRequest(ModelState);


                var uploadsFolder = Path.Combine(_environment.WebRootPath, "images", "profiles");
                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                // Delete old image if it exists and is not the default
                if (!string.IsNullOrEmpty(user.ProfileImage) &&
                    !user.ProfileImage.Contains("default") && // A simple check for default
                    System.IO.File.Exists(Path.Combine(_environment.WebRootPath, user.ProfileImage.TrimStart('/'))))
                {
                    try
                    {
                        System.IO.File.Delete(Path.Combine(_environment.WebRootPath, user.ProfileImage.TrimStart('/')));
                    }
                    catch (IOException ex)
                    {
                        // Log the error, but continue, as failing to delete old image isn't critical enough to stop update
                        Console.WriteLine($"Error deleting old profile image: {ex.Message}");
                    }
                }

                var uniqueFileName = Guid.NewGuid().ToString() + "_" + Path.GetFileName(model.NewProfileImageFile.FileName);
                var filePath = Path.Combine(uploadsFolder, uniqueFileName);
                using (var stream = new FileStream(filePath, FileMode.Create))
                {
                    await model.NewProfileImageFile.CopyToAsync(stream);
                }
                user.ProfileImage = "/images/profiles/" + uniqueFileName;
            }
            // If no new image is uploaded, user.ProfileImage retains its current value (which was loaded into the model
            // and should be posted back if you want to keep it, or handle "delete image" functionality).
            // The current EditUserViewModel doesn't explicitly post back the model.ProfileImage if unchanged.
            // If you want to allow "removing" an image to go back to default, you'd need a flag or specific value.
            // For now, if NewProfileImageFile is null, the existing user.ProfileImage is kept.

            user.Email = model.Email;
            user.UserName = model.Email; // Keep UserName in sync with Email for Identity
            user.DisplayName = model.DisplayName;
            user.About = model.About;
            // user.ProfileImage is set above if a new file is uploaded.
            user.LastActivity = DateTime.UtcNow;

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                foreach (var error in result.Errors) ModelState.AddModelError(string.Empty, error.Description);
                return BadRequest(ModelState);
            }

            // Role update logic
            var currentRoles = await _userManager.GetRolesAsync(user);
            if (!string.IsNullOrEmpty(model.Role) && !currentRoles.Contains(model.Role))
            {
                await _userManager.RemoveFromRolesAsync(user, currentRoles);
                await _userManager.AddToRoleAsync(user, model.Role);
            }

            // Coin update logic
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);
            int coinDifference = 0;
            bool newWalletCreated = false;

            if (wallet == null && model.CurrentCoins > 0)
            {
                wallet = new UserWallet { UserId = user.Id, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                _context.UserWallets.Add(wallet);
                await _context.SaveChangesAsync(); // Save wallet to get its ID
                newWalletCreated = true;
            }

            if (wallet != null) // Check again in case it was just created
            {
                coinDifference = newWalletCreated ? model.CurrentCoins : model.CurrentCoins - wallet.NovelCoins;
            }


            if (coinDifference != 0 && wallet != null)
            {
                wallet.NovelCoins = model.CurrentCoins;
                wallet.LastUpdated = DateTime.UtcNow;

                _context.CoinTransactions.Add(new CoinTransaction
                {
                    WalletId = wallet.Id,
                    Amount = Math.Abs(coinDifference),
                    Type = coinDifference > 0 ? TransactionType.Bonus : TransactionType.Expiration,
                    Description = $"Administrative coin {(coinDifference > 0 ? "addition" : "reduction")}",
                    CreatedAt = DateTime.UtcNow
                });
            }
            // Password update logic (should be AFTER userManager.UpdateAsync if it also touches security stamp)
            if (!string.IsNullOrEmpty(model.NewPassword))
            {
                var token = await _userManager.GeneratePasswordResetTokenAsync(user);
                var resetResult = await _userManager.ResetPasswordAsync(user, token, model.NewPassword);
                if (!resetResult.Succeeded)
                {
                    foreach (var error in resetResult.Errors) ModelState.AddModelError("NewPassword", error.Description);
                    // If other changes were successful but password failed, you might want to inform the user differently
                    // or not save other changes. For now, we return BadRequest with all errors.
                    await _context.SaveChangesAsync(); // Save other changes before returning bad request for password
                    return BadRequest(ModelState);
                }
            }

            await _context.SaveChangesAsync(); // Final save for wallet/transaction changes
            return Ok(new { success = true, message = "Profile updated successfully." });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetUserForDelete(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();
            var roles = await _userManager.GetRolesAsync(user);
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == user.Id);
            return Ok(new
            {
                User = new { user.Id, user.UserName, user.DisplayName, user.Email, Registered = FormatVietnamTime(user.Registered), LastActivity = FormatVietnamTime(user.LastActivity) }, // Usage
                Roles = string.Join(", ", roles),
                BookmarkCount = await _context.UserBookmark.CountAsync(b => b.UserId == user.Id),
                HistoryCount = await _context.UserReadingHistories.CountAsync(h => h.UserId == user.Id),
                CurrentCoins = wallet?.NovelCoins ?? 0,
                TotalComments = await _context.NovelComments.CountAsync(c => c.UserId == user.Id) + await _context.ChapterComments.CountAsync(c => c.UserId == user.Id)
            });
        }
        [HttpDelete("{id}"), ValidateAntiForgeryToken]
        public async Task<IActionResult> DeleteUser(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();
            var result = await _userManager.DeleteAsync(user);
            return result.Succeeded ? Ok(new { success = true }) : BadRequest(result.Errors);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetAddCoinsInfo(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();
            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == id);
            return Ok(new
            {
                UserId = id,
                user.UserName,
                user.DisplayName,
                CurrentCoins = wallet?.NovelCoins ?? 0,
                TransactionTypes = Enum.GetValues(typeof(TransactionType)).Cast<TransactionType>().Select(t => new { value = (int)t, name = t.ToString() }).ToList()
            });
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<IActionResult> UpdateCoins([FromBody] AddCoinsViewModel model)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var user = await _userManager.FindByIdAsync(model.UserId);
            if (user == null) return NotFound();

            var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == model.UserId);
            if (wallet == null)
            {
                wallet = new UserWallet { UserId = model.UserId, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                _context.UserWallets.Add(wallet);
                await _context.SaveChangesAsync(); // WalletId generated here
            }

            if ((model.TransactionType == TransactionType.Expiration || model.TransactionType == TransactionType.Spend))
            {
                if (wallet.NovelCoins < model.CoinsToAdd)
                {
                    return BadRequest(new { message = "Cannot subtract more coins than user currently has." });
                }
                wallet.NovelCoins -= model.CoinsToAdd; // Explicitly subtract for Spend/Expiration
            }
            // Check if it's an additive operation
            else if (model.TransactionType == TransactionType.Purchase ||
                     model.TransactionType == TransactionType.Bonus ||
                     model.TransactionType == TransactionType.Refund) // <<< ADD REFUND HERE
            {
                wallet.NovelCoins += model.CoinsToAdd; // Explicitly add for Purchase/Bonus/Refund
            }
            wallet.LastUpdated = DateTime.UtcNow;
            // EF Core tracks changes to 'wallet'
            _context.CoinTransactions.Add(new CoinTransaction { WalletId = wallet.Id, Amount = model.CoinsToAdd, Type = model.TransactionType, Description = model.Description, CreatedAt = DateTime.UtcNow });
            await _context.SaveChangesAsync();
            return Ok(new { success = true });
        }


        [HttpGet]
        public async Task<IActionResult> GetUserStats(int recentTransactionsPage = 1, int recentTransactionsPageSize = 10) // Added parameters
        {
            // --- Recent Transactions with Pagination ---
            var recentTransactionsQuery = _context.CoinTransactions.OrderByDescending(t => t.CreatedAt);

            var totalRecentTransactions = await recentTransactionsQuery.CountAsync();
            var recentTransactionsData = await recentTransactionsQuery
                .Skip((recentTransactionsPage - 1) * recentTransactionsPageSize)
                .Take(recentTransactionsPageSize)
                .Select(t => new // Select only the necessary raw data
                {
                    t.Id,
                    t.CreatedAt, // Keep as DateTime
                    t.Type,
                    t.Amount,
                    t.Description
                })
                .ToListAsync();

            var formattedRecentTransactions = recentTransactionsData.Select(t => new CoinTransactionDto
            {
                Id = t.Id,
                FormattedDate = FormatVietnamTime(t.CreatedAt),
                Type = t.Type,
                TypeName = t.Type.ToString(),
                Amount = t.Amount,
                Description = t.Description
            }).ToList();
            // --- End of Recent Transactions ---

            var stats = new UserStatsViewModel
            {
                TotalUsers = await _userManager.Users.CountAsync(),
                NewUsersToday = await _userManager.Users.CountAsync(u => u.Registered.Date == DateTime.UtcNow.Date),
                ActiveUsersToday = await _userManager.Users.CountAsync(u => u.LastActivity.Date == DateTime.UtcNow.Date),
                TotalCoinsInSystem = await _context.UserWallets.SumAsync(w => w.NovelCoins),
                TotalCoinsPurchased = await _context.CoinTransactions.Where(t => t.Type == TransactionType.Purchase).SumAsync(t => t.Amount),
                TotalCoinsSpent = await _context.CoinTransactions.Where(t => t.Type == TransactionType.Spend).SumAsync(t => t.Amount),
                TotalBookmarks = await _context.UserBookmark.CountAsync(),
                TotalReadingHistoryEntries = await _context.UserReadingHistories.CountAsync(),
                TotalComments = await _context.NovelComments.CountAsync() + await _context.ChapterComments.CountAsync(),
                TotalRevenue = await CalculateTotalRevenue(),
                // RecentTransactions will be part of a new structure for pagination
                // RecentTransactions = formattedRecentTransactions // Remove this direct assignment
            };

            // TopSpenders logic (remains top 10 for now)
            var topSpendersData = await _context.CoinTransactions
                               .Where(t => t.Type == TransactionType.Purchase && t.Wallet != null)
                               .GroupBy(t => t.Wallet.UserId)
                               .Select(g => new { UserId = g.Key, TotalCoins = g.Sum(t => t.Amount) })
                               .OrderByDescending(x => x.TotalCoins)
                               .Take(10) // Keep as Top 10 for simplicity
                               .ToListAsync();

            stats.TopSpenders = new List<UserSpendingInfo>();
            foreach (var spenderData in topSpendersData)
            {
                if (string.IsNullOrEmpty(spenderData.UserId)) continue;
                var user = await _userManager.FindByIdAsync(spenderData.UserId);
                if (user != null)
                {
                    stats.TopSpenders.Add(new UserSpendingInfo
                    {
                        UserId = user.Id,
                        UserName = user.UserName,
                        DisplayName = user.DisplayName,
                        TotalCoinsPurchased = spenderData.TotalCoins,
                        MoneySpent = await CalculateUserSpentMoney(user.Id)
                    });
                }
            }

            // Return stats AND paginated recent transactions separately
            return Ok(new
            {
                Stats = stats, // Contains all general stats including TopSpenders
                RecentTransactionsPageData = new
                {
                    Items = formattedRecentTransactions,
                    CurrentPage = recentTransactionsPage,
                    PageSize = recentTransactionsPageSize,
                    TotalItems = totalRecentTransactions,
                    TotalPages = (int)Math.Ceiling(totalRecentTransactions / (double)recentTransactionsPageSize)
                }
            });
        }

        [HttpGet]
        public async Task<IActionResult> GetPromoCodeHistory(int page = 1, int pageSize = 20)
        {
            var query = _context.PromoCodeRedemptions.Include(r => r.User);
            var totalItems = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            var redemptionsData = await query.OrderByDescending(r => r.RedeemedAt)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .Select(r => new {
                    r.PromoCode,
                    FormattedRedeemedAt = FormatVietnamTime(r.RedeemedAt), // Usage
                    r.UserId,
                    UserName = r.User.UserName,
                    DisplayName = r.User.DisplayName
                })
                .ToListAsync();

            return Ok(new { Items = redemptionsData, CurrentPage = page, TotalPages = totalPages, PageSize = pageSize, TotalItems = totalItems });
        }

        [HttpGet]
        public async Task<IActionResult> GetPurchaseHistory(int page = 1, int pageSize = 20)
        {
            var query = _context.CoinTransactions.Where(t => t.Type == TransactionType.Purchase).Include(t => t.Wallet.User);
            var totalItems = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            var purchases = await query.OrderByDescending(t => t.CreatedAt)
                .Skip((page - 1) * pageSize).Take(pageSize)
                .ToListAsync();

            var viewModels = new List<object>();
            var pricingTiers = await _context.CoinPricingTiers.Where(pt => pt.IsActive).OrderByDescending(pt => pt.MinimumAmount).ToListAsync();
            foreach (var p in purchases)
            {
                decimal money = 0;
                var tier = pricingTiers.FirstOrDefault(pt => pt.MinimumAmount <= p.Amount);
                if (tier != null) money = p.Amount * tier.PricePerCoin;
                viewModels.Add(new
                {
                    TransactionId = p.Id,
                    FormattedPurchaseDate = FormatVietnamTime(p.CreatedAt), // Usage
                    CoinsAmount = p.Amount,
                    MoneyAmount = money,
                    UserId = p.Wallet?.UserId,
                    UserName = p.Wallet?.User?.UserName,
                    DisplayName = p.Wallet?.User?.DisplayName
                });
            }
            return Ok(new { Items = viewModels, CurrentPage = page, TotalPages = totalPages, PageSize = pageSize, TotalItems = totalItems });
        }

        [HttpGet]
        public async Task<IActionResult> SearchUsersForSelect(string query)
        {
            if (string.IsNullOrEmpty(query) || query.Length < 2) return Ok(new List<object>());
            var users = await _userManager.Users
                .Where(u => u.UserName.Contains(query) || u.Email.Contains(query) || u.DisplayName.Contains(query))
                .Take(10).Select(u => new { id = u.Id, text = $"{u.DisplayName} ({u.Email})" }).ToListAsync();
            return Ok(users);
        }

        [HttpPost, ValidateAntiForgeryToken]
        public async Task<IActionResult> ProcessBulkCoins([FromBody] BulkCoinOperationViewModel model)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            var userIds = model.UserIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(id => id.Trim()).ToList();
            var successCount = 0; var failedOperations = new List<string>();

            foreach (var userId in userIds)
            {
                var user = await _userManager.FindByIdAsync(userId);
                if (user == null) { failedOperations.Add($"User ID {userId} not found"); continue; }
                var wallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == userId);
                if (wallet == null)
                {
                    wallet = new UserWallet { UserId = userId, NovelCoins = 0, LastUpdated = DateTime.UtcNow };
                    _context.UserWallets.Add(wallet);
                    await _context.SaveChangesAsync(); // Save to get wallet.Id
                }
                if ((model.TransactionType == TransactionType.Expiration || model.TransactionType == TransactionType.Spend) && wallet.NovelCoins < model.CoinsAmount)
                {
                    failedOperations.Add($"{user.DisplayName}: Not enough coins ({wallet.NovelCoins}) to remove {model.CoinsAmount}."); continue;
                }
                // If it's Expiration or Spend, it subtracts. Otherwise, it adds.
                // This means Purchase and Bonus will ADD.
                wallet.NovelCoins += (model.TransactionType == TransactionType.Bonus || model.TransactionType == TransactionType.Purchase) ? model.CoinsAmount : -model.CoinsAmount;
                try { await _context.SaveChangesAsync(); successCount++; }
                catch (Exception ex) { failedOperations.Add($"{user.DisplayName}: DB Error - {ex.Message}"); }
            }
            return Ok(new { success = true, successCount, failedOperations });
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetUserActivityLog(string id, int page = 1, int pageSize = 10)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound("User not found.");

            var query = _context.UserReadingHistories.Where(h => h.UserId == id);

            var totalItems = await query.CountAsync();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            // 1. Fetch raw data including the original DateTime
            var rawActivityLog = await query
                .Include(h => h.Novel)
                .Include(h => h.Chapter)
                .OrderByDescending(h => h.LastRead)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(e => new {
                    e.LastRead, // Keep as DateTime
                    NovelTitle = e.Novel.Title,
                    ChapterTitle = (e.Chapter != null ? "Ch. " + e.Chapter.ChapterNumber + ": " + e.Chapter.Title : "N/A")
                    // You might also want to include e.Novel.Id and e.Chapter.Id if needed by the client
                })
                .ToListAsync();

            // 2. Format the DateTime in memory
            var formattedActivityLog = rawActivityLog.Select(e => new {
                Date = FormatVietnamTime(e.LastRead), // Format here
                e.NovelTitle,
                e.ChapterTitle
            }).ToList();

            return Ok(new
            {
                Log = formattedActivityLog, // Send the formatted list
                User = new { user.Id, user.DisplayName },
                CurrentPage = page,
                TotalPages = totalPages,
                TotalItems = totalItems,
                PageSize = pageSize
            });
        }

        // Helper methods for complex calculations
        private async Task<decimal> CalculateUserSpentMoney(string userId)
        {
            var userWallet = await _context.UserWallets.FirstOrDefaultAsync(w => w.UserId == userId);
            if (userWallet == null) return 0;

            var purchaseTransactions = await _context.CoinTransactions
                .Where(t => t.WalletId == userWallet.Id && t.Type == TransactionType.Purchase).ToListAsync();
            if (!purchaseTransactions.Any()) return 0;
            var pricingTiers = await _context.CoinPricingTiers.Where(pt => pt.IsActive).OrderByDescending(pt => pt.MinimumAmount).ToListAsync();
            decimal totalSpent = 0;
            foreach (var transaction in purchaseTransactions)
            {
                var applicableTier = pricingTiers.FirstOrDefault(pt => pt.MinimumAmount <= transaction.Amount);
                if (applicableTier != null) totalSpent += transaction.Amount * applicableTier.PricePerCoin;
            }
            return totalSpent;
        }
        private async Task<decimal> CalculateTotalRevenue()
        {
            var allPurchaseTransactions = await _context.CoinTransactions.Where(t => t.Type == TransactionType.Purchase).ToListAsync();
            if (!allPurchaseTransactions.Any()) return 0;
            var pricingTiers = await _context.CoinPricingTiers.Where(pt => pt.IsActive).OrderByDescending(pt => pt.MinimumAmount).ToListAsync();
            decimal totalRevenue = 0;
            foreach (var transaction in allPurchaseTransactions)
            {
                var applicableTier = pricingTiers.FirstOrDefault(pt => pt.MinimumAmount <= transaction.Amount);
                if (applicableTier != null) totalRevenue += transaction.Amount * applicableTier.PricePerCoin;
            }
            return totalRevenue;
        }
    }
}