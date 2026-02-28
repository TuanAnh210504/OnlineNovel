using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;
using System.Linq;
using System.Threading.Tasks;

namespace LightNovel.Areas.Admin.Controllers.api
{
    [Area("Admin")]
    [Route("api/Admin/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class GenreApiController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private const int PageSize = 15;

        public GenreApiController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/Admin/GenreApi/genres
        [HttpGet("genres")]
        public async Task<IActionResult> GetGenres(int page = 1, string searchTerm = "")
        {
            // Ensure page is at least 1
            if (page < 1) page = 1;

            // Calculate total genres for pagination info
            var totalGenres = await _context.Genres
                .Where(g => string.IsNullOrEmpty(searchTerm) || g.Name.ToLower().Contains(searchTerm.ToLower()))
                .CountAsync();

            int totalPages = (int)Math.Ceiling(totalGenres / (double)PageSize);

            // Ensure page doesn't exceed total pages
            if (page > totalPages && totalPages > 0)
            {
                page = totalPages;
            }

            // Get paginated list of genres
            var genres = await _context.Genres
                .Where(g => string.IsNullOrEmpty(searchTerm) || g.Name.ToLower().Contains(searchTerm.ToLower()))
                .OrderBy(g => g.Name) // Sort alphabetically
                .Skip((page - 1) * PageSize)
                .Take(PageSize)
                .ToListAsync();

            return Ok(new
            {
                currentPage = page,
                pageSize = PageSize,
                totalItems = totalGenres,
                totalPages = totalPages,
                items = genres
            });
        }

        // GET: api/Admin/GenreApi/all
        [HttpGet("all")]
        public async Task<IActionResult> GetAllGenres()
        {
            var genres = await _context.Genres.OrderBy(g => g.Name).ToListAsync();
            return Ok(genres);
        }

        // GET: api/Admin/GenreApi/names
        [HttpGet("names")]
        public async Task<IActionResult> GetAllNames()
        {
            var genreNames = await _context.Genres.Select(g => g.Name.ToLower()).ToListAsync();
            return Ok(genreNames);
        }

        // POST: api/Admin/GenreApi/create
        [HttpPost("create")]
        public async Task<IActionResult> Create([FromBody] Genre genre)
        {
            if (ModelState.IsValid)
            {
                // Check if a genre with the same name already exists
                var existingGenre = await _context.Genres
                    .FirstOrDefaultAsync(g => g.Name.ToLower() == genre.Name.ToLower());

                if (existingGenre != null)
                {
                    return BadRequest(new { success = false, message = "A genre with this name already exists!" });
                }

                _context.Add(genre);
                await _context.SaveChangesAsync();

                return Ok(new { success = true, message = "Genre added successfully!", genre = genre });
            }

            return BadRequest(new { success = false, message = "Invalid data!" });
        }

        // PUT: api/Admin/GenreApi/edit
        [HttpPut("edit")]
        public async Task<IActionResult> Edit([FromBody] Genre genre)
        {
            if (!GenreExists(genre.Id))
                return NotFound(new { success = false, message = "Genre not found!" });

            if (ModelState.IsValid)
            {
                // Check if a genre with the same name already exists (and it's not the current genre being edited)
                var existingGenre = await _context.Genres
                    .Where(g => g.Name.ToLower() == genre.Name.ToLower() && g.Id != genre.Id)
                    .FirstOrDefaultAsync();

                if (existingGenre != null)
                {
                    return BadRequest(new { success = false, message = "A genre with this name already exists!" });
                }

                try
                {
                    _context.Update(genre);
                    await _context.SaveChangesAsync();

                    return Ok(new { success = true, message = "Genre updated successfully!", genre = genre });
                }
                catch (DbUpdateConcurrencyException)
                {
                    return BadRequest(new { success = false, message = "Error updating genre!" });
                }
            }

            return BadRequest(new { success = false, message = "Invalid data!" });
        }

        // DELETE: api/Admin/GenreApi/delete/5
        [HttpDelete("delete/{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            var genre = await _context.Genres.FindAsync(id);
            if (genre == null)
                return NotFound(new { success = false, message = "Genre not found!" });

            _context.Genres.Remove(genre);
            await _context.SaveChangesAsync();

            return Ok(new
            {
                success = true,
                message = "Genre deleted successfully!"
            });
        }

        private bool GenreExists(int id)
        {
            return _context.Genres.Any(e => e.Id == id);
        }
    }
} 