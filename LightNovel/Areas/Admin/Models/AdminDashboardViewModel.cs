using LightNovel.Models;
using System.Collections.Generic;

namespace LightNovel.Areas.Admin.Models
{
    public class AdminDashboardViewModel
    {
        public int TotalUserReviews { get; set; }
        public int TotalNovels { get; set; }
        public int TotalChapters { get; set; }
        public int TotalUsers { get; set; }
        public long TotalViews { get; set; }
        public int TotalNovelComments { get; set; }
        public int TotalChapterComments { get; set; }
        public double AverageRating { get; set; }

        public List<TopNovelViewModel> TopNovels { get; set; } = new List<TopNovelViewModel>();
        public List<MonthlyStatistic> MonthlyData { get; set; }

        // New coin economy properties
        public int TotalCoinsInCirculation { get; set; }
        public int TotalCoinsPurchased { get; set; }
        public int TotalCoinsSpent { get; set; }
        public int TotalCoinsFromPromotions { get; set; }
        public decimal TotalRevenue { get; set; }
        public List<ChartDataPoint> CoinTransactionData { get; set; }
        //public List<CoinTransactionSummary> RecentTransactions { get; set; }
    }
    // Add this class for transaction summary
    public class CoinTransactionSummary
    {
        public string UserName { get; set; }
        public int Amount { get; set; }
        public TransactionType Type { get; set; }
        public DateTime CreatedAt { get; set; }
        public string Description { get; set; }
    } 
    public class TopNovelViewModel
    {
        public int Id { get; set; }
        public string Title { get; set; }
        public int Views { get; set; }
        public double Rating { get; set; }
        public int ChapterCount { get; set; }
    }
    // Add this class for the chart data
    public class ChartDataPoint
    {
        public string Name { get; set; }
        public int Views { get; set; } // Existing property
        public int Purchased { get; set; } // New property
        public int Spent { get; set; } // New property
    }
    public class MonthlyStatistic
    {
        public string Name { get; set; }
        public int Views { get; set; }
    }
}