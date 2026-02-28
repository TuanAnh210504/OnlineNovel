using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;
using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic;
using LightNovel.Utilities;
using System.ComponentModel.DataAnnotations; // For TimeZoneHelper if needed for dates (though Novel model dates are usually just date)

namespace LightNovel.Areas.Admin.Controllers.Api
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    [Route("api/admin/[controller]")]
    [ApiController]
    public class NovelManagementAPIController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _webHostEnvironment;

        // ViewModel for Create/Edit operations if different from Novel model
        public class NovelCreateEditViewModel
        {
            public int Id { get; set; } // Needed for Edit
            [Required(ErrorMessage = "Title is required.")]
            [StringLength(200)]
            public string Title { get; set; }

            [StringLength(5000, ErrorMessage = "Description cannot exceed 5000 characters.")]
            public string? Description { get; set; }

            [Required(ErrorMessage = "Author name is required.")]
            [StringLength(100)]
            public string AuthorName { get; set; }

            public DateTime ReleaseDate { get; set; } = DateTime.Today;
            public string? CurrentCoverImage { get; set; } // Path to current image for Edit
            public IFormFile? CoverImageFile { get; set; } // For new image upload

            public List<int>? SelectedGenres { get; set; } = new List<int>();
        }


        public NovelManagementAPIController(ApplicationDbContext context, IWebHostEnvironment webHostEnvironment)
        {
            _context = context;
            _webHostEnvironment = webHostEnvironment;
        }

        [HttpGet("GetNovels")]
        public async Task<IActionResult> GetNovels(
        [FromQuery] List<int>? genres, // Can come before if it's [FromQuery] and not a route param
        string? sortOrder = null,     // Provide default
        string? searchString = null,  // Provide default
        string? searchType = null,    // Provide default
        int page = 1)                  // Keep default
        {
            var novelsQuery = _context.Novels
                .Include(n => n.LightNovelGenres)
                    .ThenInclude(lng => lng.Genre)
                .AsQueryable();

            // Filtering
            if (!string.IsNullOrEmpty(searchString))
            {
                searchType = string.IsNullOrEmpty(searchType) ? "Title" : searchType;
                switch (searchType)
                {
                    case "Author": novelsQuery = novelsQuery.Where(n => n.AuthorName.Contains(searchString)); break;
                    case "ReleaseDateExact": if (DateTime.TryParse(searchString, out var ed)) novelsQuery = novelsQuery.Where(n => n.ReleaseDate.Date == ed.Date); break;
                    case "ReleaseDateAfter": if (DateTime.TryParse(searchString, out var ad)) novelsQuery = novelsQuery.Where(n => n.ReleaseDate.Date >= ad.Date); break;
                    case "ReleaseDateBefore": if (DateTime.TryParse(searchString, out var bd)) novelsQuery = novelsQuery.Where(n => n.ReleaseDate.Date <= bd.Date); break;
                    default: novelsQuery = novelsQuery.Where(n => n.Title.Contains(searchString)); break;
                }
            }
            if (genres != null && genres.Any())
            {
                foreach (var genreId in genres)
                {
                    novelsQuery = novelsQuery.Where(n => n.LightNovelGenres.Any(lng => lng.GenreId == genreId));
                }
            }

            // Sorting
            switch (sortOrder)
            {
                case "title_asc": novelsQuery = novelsQuery.OrderBy(n => n.Title); break;
                case "title_desc": novelsQuery = novelsQuery.OrderByDescending(n => n.Title); break;
                case "author_asc": novelsQuery = novelsQuery.OrderBy(n => n.AuthorName); break;
                case "author_desc": novelsQuery = novelsQuery.OrderByDescending(n => n.AuthorName); break;
                case "date_asc": novelsQuery = novelsQuery.OrderBy(n => n.ReleaseDate); break;
                case "date_desc": novelsQuery = novelsQuery.OrderByDescending(n => n.ReleaseDate); break;
                case "views_asc": novelsQuery = novelsQuery.OrderBy(n => n.Views); break;
                case "views_desc": novelsQuery = novelsQuery.OrderByDescending(n => n.Views); break;
                case "rating_asc": novelsQuery = novelsQuery.OrderBy(n => n.AverageRating); break;
                case "rating_desc": novelsQuery = novelsQuery.OrderByDescending(n => n.AverageRating); break;
                default: novelsQuery = novelsQuery.OrderBy(n => n.Title); break; // Default sort
            }

            int pageSize = 10;
            var totalItems = await novelsQuery.CountAsync();
            var totalPages = (int)Math.Ceiling(totalItems / (double)pageSize);
            page = Math.Max(1, Math.Min(page, totalPages > 0 ? totalPages : 1));

            var novelsData = await novelsQuery
                .Select(n => new NovelViewModel // Use your existing NovelViewModel
                {
                    Id = n.Id,
                    Title = n.Title,
                    AuthorName = n.AuthorName,
                    ReleaseDate = n.ReleaseDate,
                    Views = n.Views,
                    AverageRating = n.AverageRating,
                    CoverImage = n.CoverImage,
                    ChapterCount = n.Chapters.Count(), // EF Core can translate Count()
                    Genres = n.LightNovelGenres.Select(lng => lng.Genre.Name).ToList()
                })
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var allGenresForFilter = await _context.Genres.OrderBy(g => g.Name).Select(g => new { g.Id, g.Name }).ToListAsync();

            return Ok(new
            {
                Novels = novelsData,
                AllGenres = allGenresForFilter,
                CurrentPage = page,
                TotalPages = totalPages, // Use the local variable totalPages
                PageSize = pageSize,
                TotalItems = totalItems,  // Use the local variable totalItems
                CurrentSort = sortOrder,
                CurrentFilter = searchString,
                CurrentSearchType = searchType,
                SelectedGenres = genres ?? new List<int>()
            });
        }

        [HttpGet("GetAllGenres")]
        public async Task<IActionResult> GetAllGenres()
        {
            var genres = await _context.Genres.OrderBy(g => g.Name).Select(g => new { g.Id, g.Name }).ToListAsync();
            return Ok(genres);
        }


        [HttpPost("CreateNovel")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> CreateNovel([FromForm] NovelCreateEditViewModel model)
        {
            if (model.CoverImageFile == null || model.CoverImageFile.Length == 0)
            {
                ModelState.AddModelError("CoverImageFile", "Cover image is required.");
            }
            if (model.SelectedGenres == null || !model.SelectedGenres.Any())
            {
                ModelState.AddModelError("SelectedGenres", "At least one genre must be selected.");
            }
            else // Only check if genres ARE selected
            {
                // Fetch the names of the selected genres
                var selectedGenreNames = await _context.Genres
                                                .Where(g => model.SelectedGenres.Contains(g.Id))
                                                .Select(g => g.Name)
                                                .ToListAsync();
                if (!selectedGenreNames.Any(name => name == "On-Going" || name == "Completed"))
                {
                    ModelState.AddModelError("SelectedGenres", "Novel status (On-Going or Completed) must be selected as a genre.");
                }
            }

            if (!ModelState.IsValid) return BadRequest(ModelState);

            var novel = new Novel
            {
                Title = model.Title,
                Description = model.Description,
                AuthorName = model.AuthorName,
                ReleaseDate = model.ReleaseDate
                // REMOVED: CreatedAt = DateTime.UtcNow,
                // REMOVED: UpdatedAt = DateTime.UtcNow
            };

            if (model.CoverImageFile != null)
            {
                var (filePath, webPath) = await SaveCoverImage(model.CoverImageFile, null);
                if (filePath == null)
                {
                    ModelState.AddModelError("CoverImageFile", "Failed to save cover image or invalid file type.");
                    return BadRequest(ModelState);
                }
                novel.CoverImage = webPath;
            }

            _context.Novels.Add(novel);
            await _context.SaveChangesAsync(); // Save novel to get its ID

            if (model.SelectedGenres != null && model.SelectedGenres.Any())
            {
                await UpdateNovelGenresDb(novel.Id, model.SelectedGenres);
                await _context.SaveChangesAsync(); // Save genre changes
            }
            // Removed the second SaveChanges here as genres are now saved inside UpdateNovelGenresDb or just before return.
            // Let's consolidate to one SaveChanges for genres if possible or ensure it's logical.
            // The above flow with two SaveChanges (one for novel, one for genres) is fine.

            return Ok(new { success = true, novelId = novel.Id, message = "Novel created successfully." });
        }

        [HttpGet("GetNovelForEdit/{id}")] // More specific route
        public async Task<IActionResult> GetNovelForEdit(int id)
        {
            var novel = await _context.Novels
                .Include(n => n.LightNovelGenres)
                .FirstOrDefaultAsync(n => n.Id == id);

            if (novel == null) return NotFound();

            var viewModel = new NovelCreateEditViewModel
            {
                Id = novel.Id,
                Title = novel.Title,
                Description = novel.Description,
                AuthorName = novel.AuthorName,
                ReleaseDate = novel.ReleaseDate,
                CurrentCoverImage = novel.CoverImage,
                SelectedGenres = novel.LightNovelGenres.Select(lng => lng.GenreId).ToList()
            };
            return Ok(viewModel);
        }


        [HttpPut("EditNovel/{id}")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> EditNovel(int id, [FromForm] NovelCreateEditViewModel model)
        {
            if (id != model.Id) return BadRequest(new { message = "ID mismatch." });

            // Server-side validation for genres
            if (model.SelectedGenres == null || !model.SelectedGenres.Any())
            {
                ModelState.AddModelError("SelectedGenres", "At least one genre must be selected.");
            }
            else // Only check if genres ARE selected
            {
                var selectedGenreNames = await _context.Genres
                                                .Where(g => model.SelectedGenres.Contains(g.Id))
                                                .Select(g => g.Name)
                                                .ToListAsync();
                if (!selectedGenreNames.Any(name => name == "On-Going" || name == "Completed"))
                {
                    ModelState.AddModelError("SelectedGenres", "Novel status (On-Going or Completed) must be selected as a genre.");
                }
            }

            if (!ModelState.IsValid) return BadRequest(ModelState);

            var novelToUpdate = await _context.Novels.FindAsync(id); // Find by PK is efficient
            if (novelToUpdate == null) return NotFound(new { message = "Novel not found." });

            novelToUpdate.Title = model.Title;
            novelToUpdate.Description = model.Description;
            novelToUpdate.AuthorName = model.AuthorName;
            novelToUpdate.ReleaseDate = model.ReleaseDate;
            // Removed: novelToUpdate.UpdatedAt = DateTime.UtcNow; // If you decide to add it back, do it here

            string? newCoverImageWebPath = novelToUpdate.CoverImage; // Assume current image initially

            if (model.CoverImageFile != null && model.CoverImageFile.Length > 0)
            {
                // A new file is uploaded, so process it.
                // The SaveCoverImage helper will delete the oldWebPath if provided.
                var (savedFullPath, savedWebPath) = await SaveCoverImage(model.CoverImageFile, novelToUpdate.CoverImage);
                if (savedFullPath == null || savedWebPath == null)
                {
                    ModelState.AddModelError("CoverImageFile", "Failed to save new cover image or invalid file type.");
                    return BadRequest(ModelState);
                }
                newCoverImageWebPath = savedWebPath; // Update to the new path
            }
            // If CoverImageFile is null, newCoverImageWebPath remains the original novelToUpdate.CoverImage
            // or the value from model.CurrentCoverImage if you decide to implement "remove image" functionality.
            // For now, if no new file, the image path is not explicitly changed from what's in novelToUpdate.

            novelToUpdate.CoverImage = newCoverImageWebPath;


            _context.Novels.Update(novelToUpdate);
            await UpdateNovelGenresDb(novelToUpdate.Id, model.SelectedGenres ?? new List<int>());

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!_context.Novels.Any(e => e.Id == novelToUpdate.Id)) return NotFound(new { message = "Novel not found during save." });
                else throw;
            }
            catch (Exception ex)
            {
                // Log the exception
                ModelState.AddModelError("", $"An unexpected error occurred: {ex.Message}");
                return StatusCode(500, ModelState);
            }


            var updatedNovelForResponse = new
            {
                novelToUpdate.Id,
                novelToUpdate.Title,
                novelToUpdate.CoverImage // Send back the final cover image path
            };

            return Ok(new { success = true, message = "Novel updated successfully.", updatedNovel = updatedNovelForResponse });
        }

        [HttpGet("GetNovelForDelete/{id}")] // More specific route
        public async Task<IActionResult> GetNovelForDelete(int id)
        {
            var novel = await _context.Novels
                                .Select(n => new { n.Id, n.Title, n.CoverImage, n.AuthorName, n.ReleaseDate })
                                .FirstOrDefaultAsync(n => n.Id == id);
            if (novel == null) return NotFound();
            return Ok(novel);
        }

        [HttpDelete("DeleteNovel/{id}")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> DeleteNovel(int id)
        {
            // 1. Fetch info needed for file deletion (Cover Image) BEFORE deleting the record
            var novelInfo = await _context.Novels
                .Where(n => n.Id == id)
                .Select(n => new { n.CoverImage })
                .FirstOrDefaultAsync();

            if (novelInfo == null) return NotFound(new { message = "Novel not found." });

            // 2. Use a Transaction to ensure safety
            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // === OPTIMIZED RAW SQL DELETE ===
                // This executes directly on the database and avoids the "Timeout" error.

                // A. Delete Comments inside Chapters (Deepest Level)
                await _context.Database.ExecuteSqlRawAsync(
                    "DELETE FROM ChapterComments WHERE ChapterId IN (SELECT Id FROM Chapters WHERE NovelId = {0})", id);

                // B. Delete Reading History
                await _context.Database.ExecuteSqlRawAsync(
                    "DELETE FROM UserReadingHistories WHERE NovelId = {0}", id);

                // C. Delete Chapters
                await _context.Database.ExecuteSqlRawAsync(
                    "DELETE FROM Chapters WHERE NovelId = {0}", id);

                // D. Delete Novel-Level dependencies
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM NovelComments WHERE NovelId = {0}", id);
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM NovelReviews WHERE NovelId = {0}", id);
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM UserBookmark WHERE NovelId = {0}", id); // Check your DB table name if it is plural or singular
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM LightNovelGenres WHERE NovelId = {0}", id);
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM NovelPurchases WHERE NovelId = {0}", id);

                // E. Handle CoinTransactions (Set to NULL to preserve financial history, don't delete money logs)
                await _context.Database.ExecuteSqlRawAsync("UPDATE CoinTransactions SET NovelId = NULL WHERE NovelId = {0}", id);

                // F. Finally, Delete the Novel
                await _context.Database.ExecuteSqlRawAsync("DELETE FROM Novels WHERE Id = {0}", id);

                // 3. Commit the changes
                await transaction.CommitAsync();

                // 4. Delete File from Disk (Only after DB success)
                if (!string.IsNullOrEmpty(novelInfo.CoverImage))
                {
                    DeleteCoverImageFile(novelInfo.CoverImage);
                }

                return Ok(new { success = true, message = "Novel deleted successfully." });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                // Return the error message to the frontend so you can see it in the alert box
                return StatusCode(500, new { message = "Error deleting novel.", error = ex.Message });
            }
        }

        // --- Helper Methods ---
        private async Task<(string? FullPath, string? WebPath)> SaveCoverImage(IFormFile imageFile, string? oldWebPath)
        {
            if (imageFile == null || imageFile.Length == 0) return (null, null);

            var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".gif" };
            var fileExtension = Path.GetExtension(imageFile.FileName).ToLowerInvariant();
            if (!allowedExtensions.Contains(fileExtension)) return (null, null); // Invalid type

            var uploadsFolder = Path.Combine(_webHostEnvironment.WebRootPath, "novelcoverimage");
            if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

            // Delete old image if a path was provided
            if (!string.IsNullOrEmpty(oldWebPath))
            {
                DeleteCoverImageFile(oldWebPath);
            }

            string uniqueFileName = Guid.NewGuid().ToString() + "_" + Path.GetFileName(imageFile.FileName);
            string filePath = Path.Combine(uploadsFolder, uniqueFileName);

            using (var fileStream = new FileStream(filePath, FileMode.Create))
            {
                await imageFile.CopyToAsync(fileStream);
            }
            return (filePath, "/novelcoverimage/" + uniqueFileName);
        }

        private void DeleteCoverImageFile(string? webPath)
        {
            if (string.IsNullOrEmpty(webPath) || webPath.Contains("default")) return;
            try
            {
                string fullPath = Path.Combine(_webHostEnvironment.WebRootPath, webPath.TrimStart('/'));
                if (System.IO.File.Exists(fullPath))
                {
                    System.IO.File.Delete(fullPath);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error deleting image file {webPath}: {ex.Message}");
                // Log error, but don't let it break the main operation
            }
        }
        private async Task UpdateNovelGenresDb(int novelId, IEnumerable<int> selectedGenreIds)
        {
            var existingNovelGenres = await _context.LightNovelGenres
                                            .Where(lng => lng.NovelId == novelId)
                                            .ToListAsync();
            _context.LightNovelGenres.RemoveRange(existingNovelGenres); // Simple remove all then add selected

            if (selectedGenreIds != null && selectedGenreIds.Any())
            {
                foreach (var genreId in selectedGenreIds)
                {
                    _context.LightNovelGenres.Add(new LightNovelGenres { NovelId = novelId, GenreId = genreId });
                }
            }
            // SaveChanges will be called by the calling method (CreateNovel/EditNovel)
        }
    }
}