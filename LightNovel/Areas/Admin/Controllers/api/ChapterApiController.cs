using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;
using System.Linq;
using System.Threading.Tasks;
using System; // For DateTime

namespace LightNovel.Areas.Admin.Controllers.api // Corrected namespace
{
    [Area("Admin")]
    [Route("api/Admin/[controller]")] // Matches JS client
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class ChapterApiController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private const int PageSize = 10; // Consistent page size

        public ChapterApiController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Admin/ChapterApi/GetChapters/{novelId}
        [HttpGet("GetChapters/{novelId}")]
        public async Task<IActionResult> GetChapters(int novelId, int page = 1, string? searchTerm = "", string? searchType = "", string? sortOrder = "number_asc")
        {
            if (page < 1) page = 1;

            var novel = await _context.Novels.Select(n => new { n.Id, n.Title }).FirstOrDefaultAsync(n => n.Id == novelId);
            if (novel == null)
            {
                return NotFound(new { success = false, message = "Novel not found." });
            }

            var query = _context.Chapters
                .Where(c => c.NovelId == novelId)
                .Select(c => new ChapterListViewModel // Using a ViewModel
                {
                    Id = c.Id,
                    Title = c.Title,
                    ChapterNumber = c.ChapterNumber,
                    ReleaseDate = c.ReleaseDate
                });

            if (!string.IsNullOrEmpty(searchTerm))
            {
                searchType = string.IsNullOrEmpty(searchType) ? "Title" : searchType;
                switch (searchType)
                {
                    case "Title": query = query.Where(c => c.Title.Contains(searchTerm)); break;
                    case "ReleaseDateExact": if (DateTime.TryParse(searchTerm, out var ed)) query = query.Where(c => c.ReleaseDate.Date == ed.Date); break;
                    // Add other search types if needed
                    default: query = query.Where(c => c.Title.Contains(searchTerm)); break;
                }
            }

            switch (sortOrder)
            {
                case "number_desc": query = query.OrderByDescending(c => c.ChapterNumber); break;
                case "title_asc": query = query.OrderBy(c => c.Title); break;
                case "title_desc": query = query.OrderByDescending(c => c.Title); break;
                case "date_asc": query = query.OrderBy(c => c.ReleaseDate); break;
                case "date_desc": query = query.OrderByDescending(c => c.ReleaseDate); break;
                default: query = query.OrderBy(c => c.ChapterNumber); break; // Default number_asc
            }

            var totalItems = await query.CountAsync();
            int totalPages = (int)Math.Ceiling(totalItems / (double)PageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            var chapters = await query
                .Skip((page - 1) * PageSize)
                .Take(PageSize)
                .ToListAsync();

            return Ok(new
            {
                success = true,
                currentPage = page,
                pageSize = PageSize,
                totalItems = totalItems,
                totalPages = totalPages,
                novelInfo = new { novel.Id, novel.Title },
                items = chapters,
                // For JS to update sort indicators
                currentSort = sortOrder,
                currentFilter = searchTerm,
                currentSearchType = searchType
            });
        }

        // GET: api/Admin/ChapterApi/GetCreateInfo/{novelId}
        [HttpGet("GetCreateInfo/{novelId}")]
        public async Task<IActionResult> GetCreateInfo(int novelId)
        {
            var novel = await _context.Novels.Select(n => new { n.Id, n.Title }).FirstOrDefaultAsync(n => n.Id == novelId);
            if (novel == null)
                return NotFound(new { success = false, message = "Novel not found!" });

            int nextChapterNumber = 1;
            if (await _context.Chapters.AnyAsync(c => c.NovelId == novelId))
            {
                nextChapterNumber = await _context.Chapters
                                        .Where(c => c.NovelId == novelId)
                                        .MaxAsync(c => c.ChapterNumber) + 1;
            }

            return Ok(new { success = true, novelId = novelId, novelTitle = novel.Title, nextChapterNumber = nextChapterNumber });
        }

        // GET: api/Admin/ChapterApi/GetChapter/{id}
        [HttpGet("GetChapter/{id}")]
        public async Task<IActionResult> GetChapter(int id)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Novel) // Include Novel to get NovelTitle easily
                .Select(c => new {
                    c.Id,
                    c.NovelId,
                    NovelTitle = c.Novel.Title,
                    c.ChapterNumber,
                    c.Title,
                    c.Content,
                    c.ReleaseDate
                })
                .FirstOrDefaultAsync(c => c.Id == id);

            if (chapter == null)
                return NotFound(new { success = false, message = "Chapter not found!" });

            return Ok(new { success = true, chapter = chapter });
        }

        // POST: api/Admin/ChapterApi/Create
        [HttpPost("Create")]
        [ValidateAntiForgeryToken] // ADDED
        public async Task<IActionResult> Create([FromBody] Chapter model) // Using Chapter model directly for simplicity
        {
            // Basic server-side validation beyond data annotations
            if (model.NovelId <= 0) ModelState.AddModelError("NovelId", "Novel ID is required.");
            if (model.ChapterNumber <= 0) ModelState.AddModelError("ChapterNumber", "Chapter number must be positive.");
            if (string.IsNullOrWhiteSpace(model.Title)) ModelState.AddModelError("Title", "Title is required.");
            if (string.IsNullOrWhiteSpace(model.Content)) ModelState.AddModelError("Content", "Content is required.");
            // You might want to check if ChapterNumber already exists for this NovelId
            bool chapterExists = await _context.Chapters
                                    .AnyAsync(c => c.NovelId == model.NovelId && c.ChapterNumber == model.ChapterNumber);
            if (chapterExists)
            {
                ModelState.AddModelError("ChapterNumber", $"Chapter number {model.ChapterNumber} already exists for this novel.");
            }


            if (!ModelState.IsValid)
                return BadRequest(new
                {
                    success = false,
                    errors = ModelState.ToDictionary(
                    kvp => kvp.Key,
                    kvp => kvp.Value.Errors.Select(e => e.ErrorMessage).ToArray()
                )
                });

            var novel = await _context.Novels.FindAsync(model.NovelId);
            if (novel == null)
                return BadRequest(new { success = false, message = "Novel not found!" });

            var newChapter = new Chapter
            {
                NovelId = model.NovelId,
                ChapterNumber = model.ChapterNumber,
                Title = model.Title,
                Content = model.Content,
                ReleaseDate = (model.ReleaseDate == default(DateTime) || model.ReleaseDate.Year < 1900) ? DateTime.UtcNow : model.ReleaseDate.ToUniversalTime() // Ensure UTC
            };

            try
            {
                _context.Chapters.Add(newChapter);
                await _context.SaveChangesAsync();
                return Ok(new { success = true, message = "Chapter created successfully!", chapterId = newChapter.Id });
            }
            catch (DbUpdateException ex)
            {
                return StatusCode(500, new { success = false, message = "Error creating chapter.", error = ex.InnerException?.Message ?? ex.Message });
            }
        }

        // PUT: api/Admin/ChapterApi/Edit/{id}
        [HttpPut("Edit/{id}")]
        [ValidateAntiForgeryToken] // ADDED
        public async Task<IActionResult> Edit(int id, [FromBody] Chapter model) // Using Chapter model
        {
            if (id != model.Id)
                return BadRequest(new { success = false, message = "ID mismatch!" });

            if (model.NovelId <= 0) ModelState.AddModelError("NovelId", "Novel ID is required.");
            if (model.ChapterNumber <= 0) ModelState.AddModelError("ChapterNumber", "Chapter number must be positive.");
            if (string.IsNullOrWhiteSpace(model.Title)) ModelState.AddModelError("Title", "Title is required.");
            if (string.IsNullOrWhiteSpace(model.Content)) ModelState.AddModelError("Content", "Content is required.");
            // Check if ChapterNumber is being changed to one that already exists (excluding itself)
            bool chapterNumberConflict = await _context.Chapters
                                    .AnyAsync(c => c.NovelId == model.NovelId &&
                                                   c.ChapterNumber == model.ChapterNumber &&
                                                   c.Id != model.Id);
            if (chapterNumberConflict)
            {
                ModelState.AddModelError("ChapterNumber", $"Chapter number {model.ChapterNumber} already exists for this novel.");
            }

            if (!ModelState.IsValid)
                return BadRequest(new
                {
                    success = false,
                    errors = ModelState.ToDictionary(
                   kvp => kvp.Key,
                   kvp => kvp.Value.Errors.Select(e => e.ErrorMessage).ToArray()
               )
                });

            var chapterToUpdate = await _context.Chapters.FindAsync(id);
            if (chapterToUpdate == null)
            {
                return NotFound(new { success = false, message = "Chapter not found!" });
            }

            chapterToUpdate.ChapterNumber = model.ChapterNumber;
            chapterToUpdate.Title = model.Title;
            chapterToUpdate.Content = model.Content;
            chapterToUpdate.ReleaseDate = (model.ReleaseDate == default(DateTime) || model.ReleaseDate.Year < 1900) ? DateTime.UtcNow : model.ReleaseDate.ToUniversalTime();


            try
            {
                //_context.Update(chapterToUpdate); // EF Core tracks changes if fetched by FindAsync
                await _context.SaveChangesAsync();
                return Ok(new { success = true, message = "Chapter updated successfully!" });
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!ChapterExists(id)) return NotFound(new { success = false, message = "Chapter not found!" });
                else return StatusCode(409, new { success = false, message = "Concurrency error. The chapter was modified by another user." });
            }
            catch (DbUpdateException ex)
            {
                return StatusCode(500, new { success = false, message = "Error updating chapter.", error = ex.InnerException?.Message ?? ex.Message });
            }
        }

        // DELETE: api/Admin/ChapterApi/Delete/{id}
        [HttpDelete("Delete/{id}")]
        [ValidateAntiForgeryToken] // ADDED
        public async Task<IActionResult> Delete(int id)
        {
            var chapter = await _context.Chapters.FindAsync(id);
            if (chapter == null)
                return NotFound(new { success = false, message = "Chapter not found!" });

            try
            {
                _context.Chapters.Remove(chapter);
                await _context.SaveChangesAsync();
                return Ok(new { success = true, message = "Chapter deleted successfully!" });
            }
            catch (DbUpdateException ex)
            {
                return StatusCode(500, new { success = false, message = "Error deleting chapter.", error = ex.InnerException?.Message ?? ex.Message });
            }
        }

        // GetChaptersByNovel is not used by the provided JS client, but it's fine to keep.
        // Ensure it doesn't conflict with other routes if its route template is too generic.
        // It seems fine as is: "GetChaptersByNovel/{novelId}"

        private bool ChapterExists(int id) => _context.Chapters.Any(e => e.Id == id);
    }
}