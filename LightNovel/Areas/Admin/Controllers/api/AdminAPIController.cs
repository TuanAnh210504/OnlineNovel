using LightNovel.Areas.Admin.Models;
using LightNovel.Models; // Make sure TransactionType enum is accessible here
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
namespace LightNovel.Areas.Admin.Controllers.Api
{
    public class TransactionQueryParams
    {
        public string? SearchTerm { get; set; } = string.Empty; 
        public string SearchType { get; set; } = "UserName";
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 10;
    }

    public class PaginatedResult<T>
    {
        public List<T> Items { get; set; }
        public int CurrentPage { get; set; }
        public int PageSize { get; set; }
        public int TotalItems { get; set; }
        public int TotalPages => (int)Math.Ceiling((double)TotalItems / PageSize);
    }

    [Route("api/AdminAPI")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminAPIController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;

        public AdminAPIController(ApplicationDbContext context, UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _userManager = userManager;
        }

        [HttpGet("dashboard")]
        public async Task<IActionResult> GetDashboardData()
        {
            try
            {
                double averageRating = 0;
                var novelsWithRatings = await _context.Novels.Where(n => n.AverageRating > 0).ToListAsync();
                if (novelsWithRatings.Any())
                {
                    averageRating = novelsWithRatings.Average(n => n.AverageRating);
                }

                var dashboardVM = new AdminDashboardViewModel
                {
                    TotalUserReviews = await _context.NovelReviews.CountAsync(),
                    TotalNovels = await _context.Novels.CountAsync(),
                    TotalChapters = await _context.Chapters.CountAsync(),
                    TotalUsers = await _userManager.Users.CountAsync(),
                    TotalViews = await _context.Novels.SumAsync(n => (long)n.Views),
                    TotalNovelComments = await _context.NovelComments.CountAsync(),
                    TotalChapterComments = await _context.ChapterComments.CountAsync(),
                    AverageRating = (await _context.Novels.AnyAsync(n => n.AverageRating > 0)) ? await _context.Novels.Where(n => n.AverageRating > 0).AverageAsync(n => n.AverageRating) : 0,
                    TotalCoinsInCirculation = await _context.UserWallets.SumAsync(w => w.NovelCoins),
                    TotalCoinsPurchased = await _context.CoinTransactions
                        .Where(t => t.Type == TransactionType.Purchase)
                        .SumAsync(t => t.Amount),
                    TotalCoinsSpent = await _context.CoinTransactions
                        .Where(t => t.Type == TransactionType.Spend)
                        .SumAsync(t => t.Amount),
                    TotalCoinsFromPromotions = await _context.CoinTransactions
                        .Where(t => t.Type == TransactionType.Bonus)
                        .SumAsync(t => t.Amount),
                    TotalRevenue = await _context.CoinTransactions
                        .Where(t => t.Type == TransactionType.Purchase)
                        .Join(_context.CoinPricingTiers.Where(cpt => cpt.IsActive),
                              transaction => 1,
                              pricingTier => 1,
                              (transaction, pricingTier) => new { Transaction = transaction, PricingTier = pricingTier })
                        .Where(x => x.PricingTier.MinimumAmount <= x.Transaction.Amount)
                        .GroupBy(x => x.Transaction.Id)
                        .Select(g => g.OrderByDescending(x => x.PricingTier.MinimumAmount)
                                      .First().Transaction.Amount * g.OrderByDescending(x => x.PricingTier.MinimumAmount)
                                      .First().PricingTier.PricePerCoin)
                        .SumAsync(),
                    CoinTransactionData = await GetCoinTransactionDataAsyncInternal(DateTime.UtcNow.Year), // Fetch for current year
                    TopNovels = await _context.Novels
                        .OrderByDescending(n => n.Views)
                        .Take(5)
                        .Select(n => new TopNovelViewModel
                        {
                            Id = n.Id,
                            Title = n.Title,
                            Views = n.Views,
                            Rating = n.AverageRating,
                            ChapterCount = n.Chapters.Count()
                        })
                        .ToListAsync()
                };
                return Ok(dashboardVM);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error fetching dashboard data: {ex.ToString()}");
                return StatusCode(500, "Internal server error while fetching dashboard data.");
            }
        }

        [HttpGet("recent-transactions")]
        public async Task<IActionResult> GetRecentTransactions([FromQuery] TransactionQueryParams queryParams)
        {
            if (queryParams.Page <= 0) queryParams.Page = 1;
            if (queryParams.PageSize <= 0) queryParams.PageSize = 10;

            // If queryParams.SearchTerm is null due to binding issues, default it here.
            // Though ideally, model binding should handle the default from the class.
            //queryParams.SearchTerm ??= string.Empty; // C# 8.0+ null-coalescing assignment


            try
            {
                var query = _context.CoinTransactions
                    .Include(t => t.Wallet)
                    .ThenInclude(w => w.User)
                    .AsQueryable();

                // The IsNullOrEmpty check is correct for a SearchTerm that can be empty.
                if (!string.IsNullOrEmpty(queryParams.SearchTerm))
                {
                    string searchTermLower = queryParams.SearchTerm.ToLower().Trim();
                    switch (queryParams.SearchType?.ToLower())
                    {
                        case "username":
                            query = query.Where(t => t.Wallet.User.DisplayName.ToLower().Contains(searchTermLower));
                            break;
                        case "type":
                            if (Enum.TryParse<TransactionType>(queryParams.SearchTerm, true, out var searchTypeEnum))
                            {
                                query = query.Where(t => t.Type == searchTypeEnum);
                            }
                            else
                            {
                                query = query.Where(t => false);
                            }
                            break;
                        case "description":
                            query = query.Where(t => t.Description != null && t.Description.ToLower().Contains(searchTermLower));
                            break;
                    }
                }

                var totalItems = await query.CountAsync();

                var transactions = await query
                    .OrderByDescending(t => t.CreatedAt)
                    .Skip((queryParams.Page - 1) * queryParams.PageSize)
                    .Take(queryParams.PageSize)
                    .Select(t => new CoinTransactionSummary
                    {
                        UserName = t.Wallet.User.DisplayName,
                        Amount = t.Amount,
                        Type = t.Type,
                        CreatedAt = t.CreatedAt,
                        Description = t.Description
                    })
                    .ToListAsync();

                return Ok(new PaginatedResult<CoinTransactionSummary>
                {
                    Items = transactions,
                    CurrentPage = queryParams.Page,
                    PageSize = queryParams.PageSize,
                    TotalItems = totalItems
                });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error fetching recent transactions: {ex.ToString()}");
                return StatusCode(500, "Internal server error while fetching recent transactions.");
            }
        }

        private async Task<List<ChartDataPoint>> GetCoinTransactionDataAsyncInternal(int? year = null)
        {
            int targetYear = year ?? DateTime.UtcNow.Year;
            var startDate = new DateTime(targetYear, 1, 1);
            var endDate = startDate.AddYears(1);

            var transactionData = await _context.CoinTransactions
                .Where(t => t.CreatedAt >= startDate && t.CreatedAt < endDate)
                .GroupBy(t => new { Month = t.CreatedAt.Month, Type = t.Type })
                .Select(g => new
                {
                    Month = g.Key.Month,
                    Type = g.Key.Type,
                    TotalAmount = g.Sum(t => t.Amount)
                })
                .ToListAsync();

            var result = new List<ChartDataPoint>();
            for (int i = 1; i <= 12; i++)
            {
                var monthDate = new DateTime(targetYear, i, 1);
                var monthName = monthDate.ToString("MMM");

                var purchased = transactionData
                    .FirstOrDefault(d => d.Month == i && d.Type == TransactionType.Purchase)
                    ?.TotalAmount ?? 0;

                var spent = transactionData
                    .FirstOrDefault(d => d.Month == i && d.Type == TransactionType.Spend)
                    ?.TotalAmount ?? 0;

                result.Add(new ChartDataPoint
                {
                    Name = monthName,
                    Purchased = purchased,
                    Spent = spent,
                    Views = 0
                });
            }
            return result;
        }

        [HttpGet("coin-transactions-by-year")]
        public async Task<IActionResult> GetCoinTransactionsByYear([FromQuery] int year)
        {
            if (year <= 1900 || year > DateTime.UtcNow.Year + 5)
            {
                return BadRequest("Invalid year provided.");
            }
            try
            {
                var data = await GetCoinTransactionDataAsyncInternal(year);
                return Ok(data);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error fetching coin transaction data for year {year}: {ex.ToString()}");
                return StatusCode(500, "Internal server error.");
            }
        }
        //[HttpGet("statistics")]
        //public async Task<IActionResult> GetStatistics(string timeRange)
        //{
        //    try
        //    {
        //        object stats;
        //        switch (timeRange?.ToLower())
        //        {
        //            case "weekly":
        //                stats = await GetWeeklyStatsAsyncInternal();
        //                break;
        //            case "monthly":
        //                stats = await GetMonthlyStatsAsyncInternal();
        //                break;
        //            case "yearly":
        //                stats = await GetYearlyStatsAsyncInternal();
        //                break;
        //            default:
        //                stats = await GetWeeklyStatsAsyncInternal(); // Or your preferred default
        //                break;
        //        }
        //        return Ok(stats);
        //    }
        //    catch (Exception ex)
        //    {
        //        Console.WriteLine($"Error fetching statistics for timeRange {timeRange}: {ex}");
        //        return BadRequest(new { error = "Failed to load statistics: " + ex.Message });
        //    }
        //}
        //private async Task<List<object>> GetWeeklyStatsAsyncInternal()
        //{
        //    var today = DateTime.UtcNow.Date;
        //    // Calculate Monday of the current week
        //    int diff = (7 + (int)today.DayOfWeek - (int)DayOfWeek.Monday) % 7;
        //    var startOfWeek = today.AddDays(-1 * diff);

        //    var dailyStats = new List<object>();

        //    for (int i = 0; i < 7; i++) // For each day of the week
        //    {
        //        var dayPeriodStart = startOfWeek.AddDays(i);

        //        // Only process days up to and including today
        //        if (dayPeriodStart > today)
        //        {
        //            break;
        //        }

        //        var dayPeriodEnd = dayPeriodStart.AddDays(1); // Exclusive end for the query (covers the entire dayPeriodStart)

        //        var views = await _context.UserReadingHistories
        //            .Where(h => h.LastRead >= dayPeriodStart && h.LastRead < dayPeriodEnd)
        //            .CountAsync();

        //        dailyStats.Add(new
        //        {
        //            name = dayPeriodStart.ToString("ddd"), // "Mon", "Tue", etc.
        //            views = views // This 'views' is the count of UserReadingHistory records for that day
        //        });
        //    }
        //    return dailyStats;
        //}


        //// This method counts UserReadingHistory records for weekly blocks within the current month up to today.
        //private async Task<List<MonthlyStatistic>> GetMonthlyStatsAsyncInternal()
        //{
        //    var today = DateTime.UtcNow.Date;
        //    var currentMonthStart = new DateTime(today.Year, today.Month, 1);
        //    var stats = new List<MonthlyStatistic>();

        //    for (int weekNum = 0; weekNum < 5; weekNum++)
        //    {
        //        var weekPeriodStart = currentMonthStart.AddDays(weekNum * 7);

        //        if (weekPeriodStart.Month != currentMonthStart.Month || weekPeriodStart > today)
        //        {
        //            break; // Stop if this week block starts in the next month or is past today
        //        }

        //        var weekPeriodEnd = weekPeriodStart.AddDays(7); // Exclusive end for the 7-day period

        //        // Adjust end of period if it crosses month boundary or goes past today
        //        var endOfCurrentMonth = currentMonthStart.AddMonths(1);
        //        if (weekPeriodEnd > endOfCurrentMonth)
        //        {
        //            weekPeriodEnd = endOfCurrentMonth;
        //        }
        //        if (weekPeriodEnd > today.AddDays(1))
        //        {
        //            weekPeriodEnd = today.AddDays(1);
        //        }

        //        if (weekPeriodStart >= weekPeriodEnd) continue; // Skip if the period is invalid

        //        var views = await _context.UserReadingHistories
        //            .Where(h => h.LastRead >= weekPeriodStart && h.LastRead < weekPeriodEnd)
        //            .CountAsync();

        //        stats.Add(new MonthlyStatistic
        //        {
        //            Name = $"Week {weekNum + 1}",
        //            Views = views // This 'views' is the count of UserReadingHistory records for that week block
        //        });
        //    }
        //    return stats;
        //}

        //// This method counts UserReadingHistory records for each month of the current year up to the current month.
        //private async Task<List<object>> GetYearlyStatsAsyncInternal()
        //{
        //    var today = DateTime.UtcNow.Date;
        //    var currentYearStart = new DateTime(today.Year, 1, 1);
        //    var monthsData = new List<object>();

        //    for (int i = 0; i < 12; i++) // For each month of the year
        //    {
        //        var monthPeriodStart = currentYearStart.AddMonths(i);

        //        if (monthPeriodStart > today)
        //        {
        //            break; // Stop if this month is in the future
        //        }

        //        var monthPeriodEnd = monthPeriodStart.AddMonths(1); // Exclusive end

        //        if (monthPeriodEnd > today.AddDays(1) && monthPeriodStart.Month == today.Month && monthPeriodStart.Year == today.Year)
        //        {
        //            monthPeriodEnd = today.AddDays(1); // Adjust for the current, partial month
        //        }

        //        if (monthPeriodStart >= monthPeriodEnd) continue; // Skip if invalid period

        //        var views = await _context.UserReadingHistories
        //            .Where(h => h.LastRead >= monthPeriodStart && h.LastRead < monthPeriodEnd)
        //            .CountAsync();

        //        monthsData.Add(new
        //        {
        //            name = monthPeriodStart.ToString("MMM"), // "Jan", "Feb", etc.
        //            views = views // This 'views' is the count of UserReadingHistory records for that month
        //        });
        //    }
        //    return monthsData;
        //}
    }
}