using LightNovel.Utilities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    // Base models from the first file
    public class NovelDetailViewModel
    {
        public Novel Novel { get; set; }
        public List<Chapter> LatestChapters { get; set; }
        public bool IsBookmarked { get; set; }
        public int ReviewCount { get; set; }
        public double AverageRating { get; set; }
        public NovelCommentFormViewModel CommentForm { get; set; } = new NovelCommentFormViewModel();
        public PagedList<NovelComment> Comments { get; set; }
    }

    public class UserReviewsViewModel
    {
        public List<NovelReview> Reviews { get; set; }
        public X.PagedList.IPagedList<NovelReview> ReviewsPage { get; set; }
        public int CurrentPage { get; set; }
    }

    public class NovelChaptersViewModel
    {
        public Novel Novel { get; set; }
        public PagedList<Chapter> Chapters { get; set; }
        public string SearchTerm { get; set; }
        public bool HasAccess { get; set; }
        public NovelPurchase ActivePurchase { get; set; }
        public UserWallet UserWallet { get; set; }
    }
    public class ChapterReadViewModel
    {
        public Chapter Chapter { get; set; }
        public int? PreviousChapterId { get; set; }
        public int? NextChapterId { get; set; }
        public PagedList<ChapterComment> Comments { get; set; }
        public bool HasAccess { get; set; }
        public NovelPurchase ActivePurchase { get; set; }
        public UserWallet UserWallet { get; set; }
    }

    public class NovelReviewsViewModel
    {
        public Novel Novel { get; set; }
        public PagedList<NovelReview> Reviews { get; set; }
        public NovelReviewFormViewModel ReviewForm { get; set; } = new NovelReviewFormViewModel();
        public bool HasUserReviewed { get; set; }
        public NovelReview UserReview { get; set; }
    }

    public class NovelReviewFormViewModel
    {
        public int NovelId { get; set; }

        [Required(ErrorMessage = "Please enter your review content")]
        [StringLength(1000, MinimumLength = 1, ErrorMessage = "Your review must be between 1 and 1000 characters")]
        public string Content { get; set; }

        [Required(ErrorMessage = "Please select a rating")]
        [Range(1, 5, ErrorMessage = "Rating must be between 1 and 5 stars")]
        public int Rating { get; set; }
    }

    public class NovelCommentFormViewModel
    {
        public int NovelId { get; set; }

        [Required(ErrorMessage = "Please enter your comment")]
        [StringLength(1000, MinimumLength = 1, ErrorMessage = "Your comment must be between 1 and 1000 characters")]
        public string Content { get; set; }
    }

    public class ChapterCommentFormViewModel
    {
        public int ChapterId { get; set; }

        [Required(ErrorMessage = "Comment content is required")]
        [StringLength(1000, MinimumLength = 1, ErrorMessage = "Your comment must be between 1 and 1000 characters")]
        public string Content { get; set; }
    }
}

// Access-related models from the second file in a separate namespace
namespace LightNovel.Models.ViewModels
{
    public class NovelAccessDetailViewModel
    {
        public Novel Novel { get; set; }
        public List<Chapter> LatestChapters { get; set; }
        public PagedList<NovelComment> Comments { get; set; } // Ensure PagedList is correctly referenced
        public int ReviewCount { get; set; }
        public bool IsBookmarked { get; set; }
        public bool HasAccess { get; set; }
        public TimeSpan RemainingTime { get; set; }
        public int UserCoins { get; set; }
    }

    public class ChapterViewModel
    {
        public Chapter Chapter { get; set; }
        public string Content { get; set; }
        public bool HasAccess { get; set; }
        public TimeSpan RemainingTime { get; set; }
        public int UserCoins { get; set; }
    }

    public class WalletViewModel
    {
        public UserWallet Wallet { get; set; }
        public List<CoinTransaction> RecentTransactions { get; set; }
        public List<NovelPurchase> ActivePurchases { get; set; }
    }

    public class CoinPurchaseViewModel
    {
        public int Amount { get; set; }
        public int Price { get; set; }
        public int Discount { get; set; }
        public int TotalPrice { get; set; }
        public List<CoinPricingTier> PricingTiers { get; set; } = new List<CoinPricingTier>();
    }
}