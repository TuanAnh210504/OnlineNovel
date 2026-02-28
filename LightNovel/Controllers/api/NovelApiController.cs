
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;
using LightNovel.Utilities; // For PagedList and TimeZoneHelper
using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using System.Collections.Generic; // Required for List

namespace LightNovel.Controllers.api
{
    [Route("api/[controller]")]
    [ApiController]
    public class NovelApiController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        private const int DefaultPageSize = 10;
        private const int ChaptersPageSize = 20; // For chapters list, can be adjusted as needed
        private const int TestPageSize = 1; //Test

        public NovelApiController(ApplicationDbContext context, UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _userManager = userManager;
        }

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier);
        private bool IsUserAdmin() => User.IsInRole("Admin");

        // --- DTOs structured like old ViewModels ---
        public class NovelDetailPayload
        {
            public Novel Novel { get; set; }
            public List<ChapterExcerptDto> LatestChapters { get; set; } // Chapter without Content
            public bool IsBookmarked { get; set; }
            public int ReviewCount { get; set; }
            public double AverageRating { get; set; }
            public PagedList<NovelCommentDto> Comments { get; set; }
            public bool IsAdmin { get; set; } // To show/hide admin section
        }

        public class ChapterExcerptDto // For lists of chapters without full content
        {
            public int Id { get; set; }
            public int NovelId { get; set; }
            public int ChapterNumber { get; set; }
            public string Title { get; set; }
            public DateTime ReleaseDate { get; set; }
        }
        public class NovelCommentDto
        {
            public int Id { get; set; }
            public string Content { get; set; }
            public DateTime CreatedAt { get; set; }
            public UserStubDto User { get; set; }
        }
        public class ChapterCommentDto
        {
            public int Id { get; set; }
            public string Content { get; set; }
            public DateTime CreatedAt { get; set; }
            public UserStubDto User { get; set; }
        }
        public class UserStubDto
        {
            public string UserId { get; set; } // if needed
            public string DisplayName { get; set; }
            public string ProfileImage { get; set; }
        }

        public class NovelChaptersPayload
        {
            public Novel Novel { get; set; } // Basic novel info: Id, Title
            public PagedList<ChapterExcerptDto> Chapters { get; set; }
            public bool HasAccess { get; set; }
            public NovelPurchase ActivePurchase { get; set; }
            public UserWallet UserWallet { get; set; }
        }

        public class ChapterReadPayload
        {
            public Chapter Chapter { get; set; } // Full chapter with content
            public int? PreviousChapterId { get; set; }
            public int? NextChapterId { get; set; }
            public PagedList<ChapterCommentDto> Comments { get; set; }
            public bool HasAccess { get; set; }
            public UserWallet UserWallet { get; set; }
            // ActivePurchase might be useful too for display
            public NovelPurchase ActivePurchase { get; set; }
        }

        public class NovelReviewsPayload
        {
            public Novel Novel { get; set; } // Basic novel info: Id, Title, AuthorName, CoverImage, AverageRating
            public PagedList<NovelReviewDto> Reviews { get; set; }
            public bool HasUserReviewed { get; set; }
            public NovelReviewDto UserReview { get; set; } // The current user's review, if any
        }
        public class NovelReviewDto // For displaying reviews
        {
            public int Id { get; set; }
            public string Content { get; set; }
            public int Rating { get; set; }
            public DateTime CreatedAt { get; set; }
            public UserStubDto User { get; set; }
        }


        // --- API Endpoints ---

        // Corresponds to NovelController.Index
        [HttpGet("GetNovelDetail/{id}")]
        public async Task<IActionResult> GetNovelDetail(int id, int commentPage = 1)
        {
            var novel = await _context.Novels
                .Include(n => n.LightNovelGenres).ThenInclude(lng => lng.Genre)
                // Comments and reviews will be loaded separately for pagination or if part of DTO
                .AsNoTracking()
                .FirstOrDefaultAsync(n => n.Id == id);

            if (novel == null) return NotFound(new { success = false, message = "Novel not found" });

            // Increment view count (original logic)
            var novelToUpdateViews = await _context.Novels.FindAsync(id);
            if (novelToUpdateViews != null)
            {
                novelToUpdateViews.Views++;
                await _context.SaveChangesAsync();
                novel.Views = novelToUpdateViews.Views; // Reflect updated views in the DTO
            }

            bool isBookmarked = false;
            string currentUserId = GetUserId();
            if (!string.IsNullOrEmpty(currentUserId))
            {
                isBookmarked = await _context.UserBookmark
                    .AnyAsync(b => b.NovelId == id && b.UserId == currentUserId);
            }

            var latestChapters = await _context.Chapters
                .Where(c => c.NovelId == id)
                .OrderByDescending(c => c.ReleaseDate)
                .Take(5)
                .Select(c => new ChapterExcerptDto { Id = c.Id, NovelId = c.NovelId, ChapterNumber = c.ChapterNumber, Title = c.Title, ReleaseDate = c.ReleaseDate })
                .AsNoTracking()
                .ToListAsync();

            var reviewsForCountAndRating = await _context.NovelReviews
                .Where(r => r.NovelId == id)
                .AsNoTracking()
                .ToListAsync();
            int reviewCount = reviewsForCountAndRating.Count;
            double avgRating = reviewsForCountAndRating.Any() ? Math.Round(reviewsForCountAndRating.Average(r => r.Rating), 1) : 0;
            novel.AverageRating = avgRating; // Update novel object for DTO

            var commentQuery = _context.NovelComments
                .Where(c => c.NovelId == id)
                .Include(c => c.User)
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => new NovelCommentDto
                {
                    Id = c.Id,
                    Content = c.Content,
                    CreatedAt = c.CreatedAt,
                    User = new UserStubDto { DisplayName = c.User.DisplayName, ProfileImage = c.User.ProfileImage }
                });
            var pagedComments = await PagedList<NovelCommentDto>.CreateAsync(commentQuery.AsNoTracking(), commentPage, DefaultPageSize);

            var payload = new NovelDetailPayload
            {
                Novel = novel,
                LatestChapters = latestChapters,
                IsBookmarked = isBookmarked,
                ReviewCount = reviewCount,
                AverageRating = avgRating,
                Comments = pagedComments,
                IsAdmin = IsUserAdmin()
            };
            return Ok(new { success = true, data = payload });
        }

        // Corresponds to NovelController.Chapters
        [HttpGet("GetNovelChapters/{id}")]
        public async Task<IActionResult> GetNovelChapters(int id, int page = 1, string searchTerm = "")
        {
            var novelData = await _context.Novels
                .AsNoTracking()
                .Select(n => new Novel { Id = n.Id, Title = n.Title }) // Only fetch basic info
                .FirstOrDefaultAsync(n => n.Id == id);

            if (novelData == null) return NotFound(new { success = false, message = "Novel not found" });

            // Increment view count (original logic) - might be redundant if Novel/Index is always hit first
            // var novelToUpdateViews = await _context.Novels.FindAsync(id);
            // if (novelToUpdateViews != null) {
            //     novelToUpdateViews.Views++;
            //     await _context.SaveChangesAsync();
            // }


            var chaptersQuery = _context.Chapters
                .Where(c => c.NovelId == id)
                .Select(c => new ChapterExcerptDto { Id = c.Id, NovelId = c.NovelId, ChapterNumber = c.ChapterNumber, Title = c.Title, ReleaseDate = c.ReleaseDate });

            if (!string.IsNullOrEmpty(searchTerm))
            {
                chaptersQuery = chaptersQuery.Where(c => c.Title.Contains(searchTerm) || c.ChapterNumber.ToString().Contains(searchTerm));
            }
            var pagedChapters = await PagedList<ChapterExcerptDto>.CreateAsync(chaptersQuery.OrderBy(c => c.ChapterNumber).AsNoTracking(), page, ChaptersPageSize);

            bool hasAccess = false;
            NovelPurchase activePurchase = null;
            UserWallet userWallet = null;
            string currentUserId = GetUserId();

            if (!string.IsNullOrEmpty(currentUserId))
            {
                activePurchase = await _context.NovelPurchases
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.NovelId == id && p.UserId == currentUserId && p.ExpiryDate > DateTime.UtcNow);
                hasAccess = activePurchase != null || IsUserAdmin();
                userWallet = await _context.UserWallets.AsNoTracking().FirstOrDefaultAsync(w => w.UserId == currentUserId);
            }

            var payload = new NovelChaptersPayload
            {
                Novel = novelData,
                Chapters = pagedChapters,
                HasAccess = hasAccess,
                ActivePurchase = activePurchase,
                UserWallet = userWallet
            };
            return Ok(new { success = true, data = payload });
        }

        // Corresponds to NovelController.Read
        [HttpGet("GetChapterForRead/{id}")]
        public async Task<IActionResult> GetChapterForRead(int id, int commentPage = 1)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Novel) // NovelId, Novel.Title needed for breadcrumbs etc.
                .AsNoTracking() // Content will be loaded
                .FirstOrDefaultAsync(c => c.Id == id);

            if (chapter == null) return NotFound(new { success = false, message = "Chapter not found" });

            bool hasAccess = false;
            NovelPurchase activePurchase = null;
            UserWallet userWallet = null;
            string currentUserId = GetUserId();

            if (!string.IsNullOrEmpty(currentUserId))
            {
                activePurchase = await _context.NovelPurchases
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.NovelId == chapter.NovelId && p.UserId == currentUserId && p.ExpiryDate > DateTime.UtcNow);
                hasAccess = activePurchase != null || IsUserAdmin();
                userWallet = await _context.UserWallets.AsNoTracking().FirstOrDefaultAsync(w => w.UserId == currentUserId);

                if (hasAccess)
                {
                    var vietnamTime = TimeZoneHelper.GetVietnamTime(DateTime.UtcNow);
                    var existingHistory = await _context.UserReadingHistories
                        .FirstOrDefaultAsync(h => h.NovelId == chapter.NovelId && h.UserId == currentUserId);
                    if (existingHistory != null)
                    {
                        existingHistory.ChapterId = chapter.Id; existingHistory.LastRead = vietnamTime;
                    }
                    else
                    {
                        _context.UserReadingHistories.Add(new UserReadingHistory { UserId = currentUserId, NovelId = chapter.NovelId, ChapterId = chapter.Id, LastRead = vietnamTime });
                    }

                    var novelToUpdateViews = await _context.Novels.FindAsync(chapter.NovelId);
                    if (novelToUpdateViews != null) novelToUpdateViews.Views++; // Increment novel views

                    await _context.SaveChangesAsync();
                }
            }

            if (!hasAccess)
            { // Don't send content if no access
                chapter.Content = "ACCESS_DENIED_PLACEHOLDER"; // JS will handle this
            }

            var prevChapter = await _context.Chapters.AsNoTracking().Where(c => c.NovelId == chapter.NovelId && c.ChapterNumber < chapter.ChapterNumber).OrderByDescending(c => c.ChapterNumber).Select(c => c.Id).FirstOrDefaultAsync();
            var nextChapter = await _context.Chapters.AsNoTracking().Where(c => c.NovelId == chapter.NovelId && c.ChapterNumber > chapter.ChapterNumber).OrderBy(c => c.ChapterNumber).Select(c => c.Id).FirstOrDefaultAsync();

            var commentQuery = _context.ChapterComments
                .Where(c => c.ChapterId == id)
                .Include(c => c.User)
                .OrderByDescending(c => c.CreatedAt)
                 .Select(c => new ChapterCommentDto
                 {
                     Id = c.Id,
                     Content = c.Content,
                     CreatedAt = c.CreatedAt,
                     User = new UserStubDto { DisplayName = c.User.DisplayName, ProfileImage = c.User.ProfileImage }
                 });
            var pagedComments = await PagedList<ChapterCommentDto>.CreateAsync(commentQuery.AsNoTracking(), commentPage, DefaultPageSize);

            var payload = new ChapterReadPayload
            {
                Chapter = chapter,
                PreviousChapterId = prevChapter == 0 ? (int?)null : prevChapter,
                NextChapterId = nextChapter == 0 ? (int?)null : nextChapter,
                Comments = pagedComments,
                HasAccess = hasAccess,
                UserWallet = userWallet,
                ActivePurchase = activePurchase
            };
            return Ok(new { success = true, data = payload });
        }

        // Corresponds to NovelController.Reviews
        [HttpGet("GetNovelReviews/{id}")]
        public async Task<IActionResult> GetNovelReviews(int id, int reviewPage = 1)
        {
            var novelData = await _context.Novels
                .AsNoTracking()
                .Select(n => new Novel { Id = n.Id, Title = n.Title, AuthorName = n.AuthorName, CoverImage = n.CoverImage, AverageRating = n.AverageRating }) // Load necessary fields
                .FirstOrDefaultAsync(n => n.Id == id);

            if (novelData == null) return NotFound(new { success = false, message = "Novel not found" });

            var reviewsQuery = _context.NovelReviews
                .Where(r => r.NovelId == id)
                .Include(r => r.User)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new NovelReviewDto
                {
                    Id = r.Id,
                    Content = r.Content,
                    Rating = r.Rating,
                    CreatedAt = r.CreatedAt,
                    User = new UserStubDto { DisplayName = r.User.DisplayName, ProfileImage = r.User.ProfileImage }
                });
            var pagedReviews = await PagedList<NovelReviewDto>.CreateAsync(reviewsQuery.AsNoTracking(), reviewPage, TestPageSize);

            // Update novelData's average rating based on all reviews for accuracy
            var allNovelReviews = await _context.NovelReviews.Where(r => r.NovelId == id).ToListAsync();
            novelData.AverageRating = allNovelReviews.Any() ? Math.Round(allNovelReviews.Average(r => r.Rating), 1) : 0;


            bool hasUserReviewed = false;
            NovelReviewDto userReviewDto = null;
            string currentUserId = GetUserId();
            if (!string.IsNullOrEmpty(currentUserId))
            {
                var userReview = await _context.NovelReviews
                                    .Include(r => r.User) // For UserStubDto
                                    .AsNoTracking()
                                    .FirstOrDefaultAsync(r => r.NovelId == id && r.UserId == currentUserId);
                if (userReview != null)
                {
                    hasUserReviewed = true;
                    userReviewDto = new NovelReviewDto
                    {
                        Id = userReview.Id,
                        Content = userReview.Content,
                        Rating = userReview.Rating,
                        CreatedAt = userReview.CreatedAt,
                        User = new UserStubDto { DisplayName = userReview.User.DisplayName, ProfileImage = userReview.User.ProfileImage }
                    };
                }
            }

            var payload = new NovelReviewsPayload
            {
                Novel = novelData,
                Reviews = pagedReviews,
                HasUserReviewed = hasUserReviewed,
                UserReview = userReviewDto
            };
            return Ok(new { success = true, data = payload });
        }

        // --- POST Actions ---
        public class CommentPostModel { [System.ComponentModel.DataAnnotations.Required] public string Content { get; set; } }
        public class ReviewPostModel
        {
            [System.ComponentModel.DataAnnotations.Required] public int NovelId { get; set; }
            [System.ComponentModel.DataAnnotations.Required] public string Content { get; set; }
            [System.ComponentModel.DataAnnotations.Required] public int Rating { get; set; }
        }

        [HttpPost("AddNovelComment/{novelId}")]
        [Authorize]
        [ValidateAntiForgeryToken] // Keep if you send token from JS
        public async Task<IActionResult> AddNovelComment(int novelId, [FromBody] CommentPostModel model)
        {
            if (!ModelState.IsValid) return BadRequest(new { success = false, errors = ModelState, message = "Invalid comment data." });
            var novel = await _context.Novels.FindAsync(novelId);
            if (novel == null) return NotFound(new { success = false, message = "Novel not found." });

            var userId = GetUserId();
            var comment = new NovelComment { Content = model.Content, CreatedAt = DateTime.UtcNow, NovelId = novelId, UserId = userId };
            _context.NovelComments.Add(comment);
            await _context.SaveChangesAsync();

            var user = await _userManager.FindByIdAsync(userId); // For DTO
            var createdCommentDto = new NovelCommentDto
            {
                Id = comment.Id,
                Content = comment.Content,
                CreatedAt = comment.CreatedAt,
                User = new UserStubDto { DisplayName = user.DisplayName, ProfileImage = user.ProfileImage }
            };
            return Ok(new { success = true, message = "Comment added.", data = createdCommentDto }); // Return created comment
        }

        [HttpPost("AddChapterComment/{chapterId}")]
        [Authorize]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> AddChapterComment(int chapterId, [FromBody] CommentPostModel model)
        {
            if (!ModelState.IsValid) return BadRequest(new { success = false, errors = ModelState, message = "Invalid comment data." });
            var chapter = await _context.Chapters.FindAsync(chapterId);
            if (chapter == null) return NotFound(new { success = false, message = "Chapter not found." });

            var userId = GetUserId();
            var comment = new ChapterComment { ChapterId = chapterId, UserId = userId, Content = model.Content, CreatedAt = DateTime.UtcNow };
            _context.ChapterComments.Add(comment);
            await _context.SaveChangesAsync();

            var user = await _userManager.FindByIdAsync(userId); // For DTO
            var createdCommentDto = new ChapterCommentDto
            {
                Id = comment.Id,
                Content = comment.Content,
                CreatedAt = comment.CreatedAt,
                User = new UserStubDto { DisplayName = user.DisplayName, ProfileImage = user.ProfileImage }
            };
            return Ok(new { success = true, message = "Comment added.", data = createdCommentDto });
        }

        [HttpPost("SubmitReview")]
        [Authorize]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> SubmitReview([FromBody] ReviewPostModel model)
        {
            if (!ModelState.IsValid) return BadRequest(new { success = false, errors = ModelState, message = "Invalid review data." });

            var userId = GetUserId();
            var novel = await _context.Novels.Include(n => n.NovelReviews.Where(r => r.UserId == userId)).FirstOrDefaultAsync(n => n.Id == model.NovelId);
            if (novel == null) return NotFound(new { success = false, message = "Novel not found." });

            var existingReview = novel.NovelReviews.FirstOrDefault();
            if (existingReview != null)
            {
                existingReview.Content = model.Content; existingReview.Rating = model.Rating; existingReview.CreatedAt = DateTime.UtcNow;
            }
            else
            {
                _context.NovelReviews.Add(new NovelReview { Content = model.Content, Rating = model.Rating, CreatedAt = DateTime.UtcNow, NovelId = model.NovelId, UserId = userId });
            }
            await _context.SaveChangesAsync();
            await RecalculateNovelRating(model.NovelId); // Original helper
            return Ok(new { success = true, message = "Review submitted." });
        }

        [HttpPost("ToggleBookmark/{novelId}")]
        [Authorize]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> ToggleBookmark(int novelId)
        {
            var userId = GetUserId();
            var existingBookmark = await _context.UserBookmark.FirstOrDefaultAsync(b => b.NovelId == novelId && b.UserId == userId);
            bool isBookmarkedNow;
            if (existingBookmark != null)
            {
                _context.UserBookmark.Remove(existingBookmark); isBookmarkedNow = false;
            }
            else
            {
                _context.UserBookmark.Add(new UserBookmark { NovelId = novelId, UserId = userId, AddedDate = DateTime.UtcNow }); isBookmarkedNow = true;
            }
            await _context.SaveChangesAsync();
            return Ok(new { success = true, message = isBookmarkedNow ? "Bookmarked" : "Bookmark removed", data = new { isBookmarked = isBookmarkedNow } });
        }

        private async Task RecalculateNovelRating(int novelId)
        {
            var novel = await _context.Novels.Include(n => n.NovelReviews).FirstOrDefaultAsync(n => n.Id == novelId);
            if (novel != null)
            {
                novel.AverageRating = novel.NovelReviews.Any() ? Math.Round(novel.NovelReviews.Average(r => r.Rating), 1) : 0;
                await _context.SaveChangesAsync();
            }
        }
    }
}