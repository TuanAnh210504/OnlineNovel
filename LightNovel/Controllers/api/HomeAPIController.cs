using LightNovel.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LightNovel.Controllers.api
{
    [Route("api/[controller]")]
    [ApiController]
    public class HomeAPIController : ControllerBase
    {
        private ApplicationDbContext _context;

        public HomeAPIController(ApplicationDbContext context) { 
            this._context = context;

        }
        [HttpGet("getIndexDefault")]
        public IActionResult getIndexDefault() {
            var ongoingNovels =  _context.Novels
             .Include(n => n.LightNovelGenres)
             .ThenInclude(lng => lng.Genre)
             .Where(n => n.LightNovelGenres.Any(lng => lng.Genre.Name == "On-Going"))
             .OrderByDescending(n => n.ReleaseDate)
             .Take(10)
             .Select(n => new NovelViewModel
             {
                 Id = n.Id,
                 Title = n.Title,
                 AuthorName = n.AuthorName,
                 ReleaseDate = n.ReleaseDate,
                 Views = n.Views,
                 AverageRating = n.AverageRating,
                 CoverImage = n.CoverImage,
                 ChapterCount = n.Chapters.Count,
                 Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
             })
             .ToList();
            // Most Read (all novels)
            var mostRead = _context.Novels
                .Include(n => n.LightNovelGenres)
                .ThenInclude(lng => lng.Genre)
                .OrderByDescending(n => n.Views)
                .Take(5)
                .Select(n => new NovelViewModel
                {
                    Id = n.Id,
                    Title = n.Title,
                    AuthorName = n.AuthorName,
                    Views = n.Views,
                    AverageRating = n.AverageRating,
                    CoverImage = n.CoverImage,
                    ChapterCount = n.Chapters.Count,
                    Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .ToList();

            // Top Rated (all novels)
            var topRated =  _context.Novels
                .Include(n => n.LightNovelGenres)
                .ThenInclude(lng => lng.Genre)
                .OrderByDescending(n => n.AverageRating)
                .Take(5)
                .Select(n => new NovelViewModel
                {
                    Id = n.Id,
                    Title = n.Title,
                    AuthorName = n.AuthorName,
                    Views = n.Views,
                    AverageRating = n.AverageRating,
                    CoverImage = n.CoverImage,
                    ChapterCount = n.Chapters.Count,
                    Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .ToList();

            return Ok( new { MostRead = mostRead, TopRated = topRated , ongoingNovels = ongoingNovels });
        }
        [HttpGet("recently-updated")]
        public async Task<IActionResult> GetRecentlyUpdated(int page = 1)
        {
            int pageSize = 10;

            var novelsWithLatestChapter = await _context.Novels
                .Include(n => n.Chapters)
                .Include(n => n.LightNovelGenres)
                    .ThenInclude(lng => lng.Genre)
                .Where(n => n.Chapters.Any())
                .Select(n => new RecentlyUpdatedViewModel
                {
                    NovelId = n.Id,
                    NovelTitle = n.Title,
                    AuthorName = n.AuthorName,
                    CoverImage = n.CoverImage,
                    AverageRating = n.AverageRating,
                    Views = n.Views,
                    ChapterCount = n.Chapters.Count,
                    LatestChapterId = n.Chapters.OrderByDescending(c => c.ReleaseDate).First().Id,
                    LatestChapterNumber = n.Chapters.OrderByDescending(c => c.ReleaseDate).First().ChapterNumber,
                    LatestChapterTitle = n.Chapters.OrderByDescending(c => c.ReleaseDate).First().Title,
                    LatestChapterDate = n.Chapters.OrderByDescending(c => c.ReleaseDate).First().ReleaseDate,
                    Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .OrderByDescending(n => n.LatestChapterDate)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var totalItems = await _context.Novels
                .Where(n => n.Chapters.Any())
                .CountAsync();

            return Ok(new
            {
                CurrentPage = page,
                PageSize = pageSize,
                TotalItems = totalItems,
                Items = novelsWithLatestChapter
            });
        }
        [HttpGet("ranking")]
        public async Task<IActionResult> GetRankingNovels([FromQuery] string sortBy = "views", [FromQuery] int page = 1)
        {
            int pageSize = 10;

            var novelsQuery = _context.Novels
                .Include(n => n.LightNovelGenres)
                .ThenInclude(lng => lng.Genre)
                .Include(n => n.Chapters)
                .AsQueryable();

            switch (sortBy)
            {
                case "rating":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.AverageRating);
                    break;
                case "recent":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.ReleaseDate);
                    break;
                case "chapters":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.Chapters.Count);
                    break;
                default:
                    novelsQuery = novelsQuery.OrderByDescending(n => n.Views);
                    break;
            }

            var totalItems = await novelsQuery.CountAsync();

            var novels = await novelsQuery
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(n => new
                {
                    novelId = n.Id,
                    novelTitle = n.Title,
                    authorName = n.AuthorName,
                    releaseDate = n.ReleaseDate,
                    views = n.Views,
                    averageRating = n.AverageRating,
                    coverImage = n.CoverImage,
                    chapterCount = n.Chapters.Count,
                    genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .ToListAsync();

            return Ok(new
            {
                currentPage = page,
                pageSize = pageSize,
                totalItems = totalItems,
                items = novels
            });
        }
        [HttpGet("search")]
        public async Task<IActionResult> Search(string sortOrder = "title_asc", string searchString = "", string searchType = "Title", int page = 1, [FromQuery] List<int> genres = null)
        {
            int pageSize = 10;

            var novelsQuery = _context.Novels
                .Include(n => n.LightNovelGenres)
                    .ThenInclude(lng => lng.Genre)
                .Include(n => n.Chapters)
                .AsQueryable();

            // Apply filtering logic
            if (!string.IsNullOrEmpty(searchString))
            {
                searchType = searchType ?? "Title";
                switch (searchType)
                {
                    case "Author":
                        novelsQuery = novelsQuery.Where(n => n.AuthorName.Contains(searchString));
                        break;
                    case "ReleaseDateExact":
                        if (DateTime.TryParse(searchString, out var exactDate))
                            novelsQuery = novelsQuery.Where(n => n.ReleaseDate == exactDate);
                        break;
                    case "ReleaseDateAfter":
                        if (DateTime.TryParse(searchString, out var afterDate))
                            novelsQuery = novelsQuery.Where(n => n.ReleaseDate >= afterDate);
                        break;
                    case "ReleaseDateBefore":
                        if (DateTime.TryParse(searchString, out var beforeDate))
                            novelsQuery = novelsQuery.Where(n => n.ReleaseDate <= beforeDate);
                        break;
                    default: // Title
                        novelsQuery = novelsQuery.Where(n => n.Title.Contains(searchString));
                        break;
                }
            }

            if (genres != null && genres.Any())
            {
                foreach (var genreId in genres)
                {
                    novelsQuery = novelsQuery.Where(n => n.LightNovelGenres.Any(lng => lng.GenreId == genreId));
                }
            }

            // Apply sorting
            switch (sortOrder)
            {
                case "title_asc":
                    novelsQuery = novelsQuery.OrderBy(n => n.Title);
                    break;
                case "title_desc":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.Title);
                    break;
                case "author_asc":
                    novelsQuery = novelsQuery.OrderBy(n => n.AuthorName);
                    break;
                case "author_desc":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.AuthorName);
                    break;
                case "date_asc":
                    novelsQuery = novelsQuery.OrderBy(n => n.ReleaseDate);
                    break;
                case "date_desc":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.ReleaseDate);
                    break;
                case "views_asc":
                    novelsQuery = novelsQuery.OrderBy(n => n.Views);
                    break;
                case "views_desc":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.Views);
                    break;
                case "rating_asc":
                    novelsQuery = novelsQuery.OrderBy(n => n.AverageRating);
                    break;
                case "rating_desc":
                    novelsQuery = novelsQuery.OrderByDescending(n => n.AverageRating);
                    break;
                default:
                    novelsQuery = novelsQuery.OrderBy(n => n.Title);
                    break;
            }

            var totalItems = await novelsQuery.CountAsync();

            var pagedNovels = await novelsQuery
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(n => new NovelViewModel
                {
                    Id = n.Id,
                    Title = n.Title,
                    AuthorName = n.AuthorName,
                    ReleaseDate = n.ReleaseDate,
                    Views = n.Views,
                    AverageRating = n.AverageRating,
                    CoverImage = n.CoverImage,
                    ChapterCount = n.Chapters.Count,
                    Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .AsNoTracking()
                .ToListAsync();

            // Get all genres for filter options
            var allGenres = await _context.Genres.OrderBy(g => g.Name).Select(g => new { g.Id, g.Name }).ToListAsync();

            return Ok(new
            {
                currentPage = page,
                pageSize = pageSize,
                totalItems = totalItems,
                novels = pagedNovels,
                genres = allGenres,
                selectedGenres = genres ?? new List<int>()
            });
        }
    }
}
