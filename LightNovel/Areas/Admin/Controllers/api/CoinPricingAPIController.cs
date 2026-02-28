using LightNovel.Models;
using LightNovel.Utilities; // Ensure this is the correct namespace for your PagedList<T>
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System; // Added for DateTime
using System.Linq; // Added for LINQ methods like .Any()
using System.Threading.Tasks; // Added for Task

namespace LightNovel.Areas.Admin.Controllers.api // Changed to api sub-namespace for consistency
{
    [Area("Admin")] // Keep Area attribute if your routing relies on it
    [Route("api/Admin/[controller]")] // Ensure route is correct
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class CoinPricingAPIController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private const int PageSize = 10;

        public CoinPricingAPIController(ApplicationDbContext context)
        {
            _context = context;
        }

        // GET: api/admin/CoinPricingApi
        [HttpGet]
        public async Task<ActionResult<PagedList<CoinPricingTier>>> GetCoinPricingTiers(
            int page = 1,
            string sortOrder = null,
            string searchString = null)
        {
            var query = _context.CoinPricingTiers.AsQueryable();

            // Filter
            if (!string.IsNullOrEmpty(searchString))
            {
                query = query.Where(t => t.Name.Contains(searchString) ||
                                         t.Description.Contains(searchString));
            }

            // Sort
            query = sortOrder switch
            {
                "name_desc" => query.OrderByDescending(t => t.Name),
                "amount" => query.OrderBy(t => t.MinimumAmount),
                "amount_desc" => query.OrderByDescending(t => t.MinimumAmount),
                "price" => query.OrderBy(t => t.PricePerCoin),
                "price_desc" => query.OrderByDescending(t => t.PricePerCoin),
                // Add a default sort if name is null or handle it
                _ => query.OrderBy(t => t.Name ?? string.Empty), // Or OrderBy(t => t.Id) or another non-nullable field
            };

            // Use the static CreateAsync method from PagedList<T>
            // This method will handle CountAsync, Skip, Take, and ToListAsync internally.
            var pagedResult = await PagedList<CoinPricingTier>.CreateAsync(query, page, PageSize);

            return Ok(pagedResult); // Return OkObjectResult with the PagedList
        }

        // GET: api/admin/CoinPricingApi/5
        [HttpGet("{id}")]
        public async Task<ActionResult<CoinPricingTier>> GetCoinPricingTier(int id)
        {
            var pricingTier = await _context.CoinPricingTiers.FindAsync(id);

            if (pricingTier == null)
                return NotFound();

            return pricingTier;
        }

        // POST: api/admin/CoinPricingApi
        [HttpPost]
        public async Task<ActionResult<CoinPricingTier>> CreateCoinPricingTier([FromBody] CoinPricingTier pricingTier)
        {
            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }
            pricingTier.CreatedAt = DateTime.UtcNow;
            pricingTier.LastUpdated = DateTime.UtcNow;

            _context.CoinPricingTiers.Add(pricingTier);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetCoinPricingTier), new { id = pricingTier.Id }, pricingTier);
        }

        // PUT: api/admin/CoinPricingApi/5
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateCoinPricingTier(int id, [FromBody] CoinPricingTier pricingTier)
        {
            if (id != pricingTier.Id)
                return BadRequest("ID mismatch");

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState);
            }

            // Ensure CreatedAt is not overwritten if it's already set and you don't want to change it
            var existingTier = await _context.CoinPricingTiers.AsNoTracking().FirstOrDefaultAsync(t => t.Id == id);
            if (existingTier == null)
            {
                return NotFound();
            }
            pricingTier.CreatedAt = existingTier.CreatedAt; // Preserve original creation date
            pricingTier.LastUpdated = DateTime.UtcNow;

            _context.Entry(pricingTier).State = EntityState.Modified;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!PricingTierExists(id))
                    return NotFound();
                else
                    throw;
            }

            return NoContent();
        }

        // DELETE: api/admin/CoinPricingApi/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteCoinPricingTier(int id)
        {
            var pricingTier = await _context.CoinPricingTiers.FindAsync(id);
            if (pricingTier == null)
                return NotFound();

            _context.CoinPricingTiers.Remove(pricingTier);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        private bool PricingTierExists(int id)
        {
            return _context.CoinPricingTiers.Any(e => e.Id == id);
        }
    }
}