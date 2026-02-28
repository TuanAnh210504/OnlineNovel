using LightNovel.Models;
using LightNovel.Utilities; // Ensure this namespace is correct for PagedList<T>
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Security.Claims; // Required for GetUserId
using System.Threading.Tasks;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")] // Keep area if API is specific to admin context
    [Authorize(Roles = "Admin")]
    [Route("api/Admin/[controller]")] // Define a clear API route
    [ApiController]
    public class PromoApiController : ControllerBase // Inherit from ControllerBase for API controllers
    {
        private readonly ApplicationDbContext _context;
        private readonly UserManager<ApplicationUser> _userManager;
        private const int PageSize = 5;

        public PromoApiController(ApplicationDbContext context, UserManager<ApplicationUser> userManager)
        {
            _context = context;
            _userManager = userManager;
        }

        // GET: api/Admin/PromoApi
        [HttpGet]
        public async Task<ActionResult<PagedList<PromoCode>>> GetPromoCodes(int page = 1, string searchString = null, string sortOrder = null)
        {
            var query = _context.PromoCodes
                .Include(p => p.CreatedBy)
                .AsQueryable();

            if (!string.IsNullOrEmpty(searchString))
            {
                query = query.Where(p => p.Code.Contains(searchString) ||
                                         (p.Description != null && p.Description.Contains(searchString)));
            }

            switch (sortOrder)
            {
                case "code_desc":
                    query = query.OrderByDescending(p => p.Code);
                    break;
                case "date_asc":
                    query = query.OrderBy(p => p.ExpiryDate);
                    break;
                case "date_desc":
                    query = query.OrderByDescending(p => p.ExpiryDate);
                    break;
                case "usage_asc":
                    query = query.OrderBy(p => p.CurrentUses);
                    break;
                case "usage_desc":
                    query = query.OrderByDescending(p => p.CurrentUses);
                    break;
                case "active_true":
                    query = query.OrderByDescending(p => p.IsActive).ThenBy(p => p.Code);
                    break;
                case "active_false":
                    query = query.OrderBy(p => p.IsActive).ThenBy(p => p.Code);
                    break;
                case "code_asc":
                default:
                    query = query.OrderBy(p => p.Code);
                    break;
            }

            var pagedPromoCodes = await PagedList<PromoCode>.CreateAsync(query, page, PageSize);
            return Ok(pagedPromoCodes); // Return data directly
        }

        // GET: api/Admin/PromoApi/5
        [HttpGet("{id}")]
        public async Task<ActionResult<PromoCode>> GetPromoCode(int id)
        {
            var promoCode = await _context.PromoCodes
                                          .Include(p => p.CreatedBy) // Include CreatedBy if needed for display/details
                                          .FirstOrDefaultAsync(p => p.Id == id);

            if (promoCode == null)
            {
                return NotFound(new { message = "Promo code not found." });
            }
            return Ok(promoCode);
        }

        // POST: api/Admin/PromoApi
        // Trong PromoApiController.cs
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<ActionResult<PromoCode>> CreatePromoCode([FromBody] PromoCodeCreateDto promoDto) // << THAY ĐỔI Ở ĐÂY
        {
            // Kiểm tra xem code có trùng không vẫn dựa trên _context.PromoCodes
            if (await _context.PromoCodes.AnyAsync(p => p.Code == promoDto.Code))
            {
                ModelState.AddModelError(nameof(PromoCodeCreateDto.Code), "This promo code already exists.");
            }

            if (!ModelState.IsValid)
            {
                return BadRequest(ModelState); // ModelState giờ dựa trên PromoCodeCreateDto
            }

            try
            {
                // Tạo một đối tượng PromoCode thực sự từ DTO
                var promoCode = new PromoCode
                {
                    Code = promoDto.Code,
                    CoinsAmount = promoDto.CoinsAmount,
                    ExpiryDate = promoDto.ExpiryDate,
                    IsActive = promoDto.IsActive,
                    MaxUses = promoDto.MaxUses,
                    Description = promoDto.Description,
                    CurrentUses = 0, // Giá trị ban đầu
                    CreatedAt = DateTime.UtcNow,
                    CreatedById = _userManager.GetUserId(User) // Lấy ID user hiện tại
                };

                // Optional: Lấy đối tượng ApplicationUser nếu bạn cần tham chiếu CreatedBy ngay
                // var currentUser = await _userManager.GetUserAsync(User);
                // promoCode.CreatedBy = currentUser; // Chỉ cần nếu bạn muốn trả về CreatedBy được populate ngay

                _context.PromoCodes.Add(promoCode);
                await _context.SaveChangesAsync();

                // Trả về PromoCode đầy đủ (bao gồm Id, CreatedAt,...)
                // Hoặc có thể tạo một PromoCodeReadDto để trả về
                return CreatedAtAction(nameof(GetPromoCode), new { id = promoCode.Id }, promoCode);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error creating promo code: {ex.Message}");
                // Log lỗi một cách chi tiết hơn
                return StatusCode(500, new { message = "Unable to create promo code. Please try again or contact support." });
            }
        }

        [HttpPut("{id}")]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> UpdatePromoCode(int id, [FromBody] PromoCodeUpdateDto promoUpdateDto) 
        {
            if (id != promoUpdateDto.Id) 
            {
                return BadRequest(new { message = "Promo code ID mismatch." });
            }

            // Kiểm tra code trùng (trừ chính nó)
            if (await _context.PromoCodes.AnyAsync(p => p.Code == promoUpdateDto.Code && p.Id != id)) // << SỬA Ở ĐÂY: Dùng Code từ DTO
            {
                ModelState.AddModelError(nameof(PromoCodeUpdateDto.Code), "This promo code already exists with a different ID.");
            }

            if (!ModelState.IsValid) // ModelState giờ dựa trên PromoCodeUpdateDto
            {
                return BadRequest(ModelState);
            }

            var existingPromoCode = await _context.PromoCodes.FindAsync(id);
            if (existingPromoCode == null)
            {
                return NotFound(new { message = "Promo code not found." });
            }

            // Cập nhật các thuộc tính từ DTO vào existingPromoCode
            existingPromoCode.Code = promoUpdateDto.Code;
            existingPromoCode.CoinsAmount = promoUpdateDto.CoinsAmount;
            existingPromoCode.ExpiryDate = promoUpdateDto.ExpiryDate;
            existingPromoCode.IsActive = promoUpdateDto.IsActive;
            existingPromoCode.MaxUses = promoUpdateDto.MaxUses;
            existingPromoCode.Description = promoUpdateDto.Description;
            // existingPromoCode.CurrentUses KHÔNG được cập nhật từ DTO này (trừ khi bạn thêm vào DTO)

            try
            {
                // _context.Entry(existingPromoCode).State = EntityState.Modified; // Thường không cần nếu đã load bằng FindAsync
                await _context.SaveChangesAsync();
                return Ok(existingPromoCode); // Trả về đối tượng đã cập nhật
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!PromoCodeExists(id))
                {
                    return NotFound(new { message = "Promo code not found during concurrency check." });
                }
                else
                {
                    return Conflict(new { message = "The record was modified by another user. Please refresh and try again." });
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error updating promo code: {ex.Message}"); // Log lỗi
                return StatusCode(500, new { message = "Unable to update promo code. Please try again or contact support." });
            }
        }

        [HttpDelete("{id}")]
        [ValidateAntiForgeryToken] 
        public async Task<IActionResult> DeletePromoCode(int id)
        {
            var promoCode = await _context.PromoCodes.FindAsync(id);
            if (promoCode == null)
            {
                return NotFound(new { message = "Promo code not found." });
            }

            try
            {
                _context.PromoCodes.Remove(promoCode);
                await _context.SaveChangesAsync();
                return Ok(new { message = "Promo code deleted successfully." }); // Or NoContent()
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error deleting promo code: {ex.Message}");
                return StatusCode(500, new { message = "Unable to delete promo code. Please try again or contact support." });
            }
        }

        private bool PromoCodeExists(int id)
        {
            return _context.PromoCodes.Any(e => e.Id == id);
        }
        
        // Trong thư mục Models hoặc một thư mục Dtos

    public class PromoCodeCreateDto
        {
            [Required(ErrorMessage = "Promo code is required.")]
            [StringLength(20, ErrorMessage = "Code can be at most 20 characters.")]
            public string Code { get; set; }

            [Range(1, 1000, ErrorMessage = "Coins amount must be between 1 and 1000.")]
            public int CoinsAmount { get; set; }

            [Required(ErrorMessage = "Expiry date is required.")]
            public DateTime ExpiryDate { get; set; }

            public bool IsActive { get; set; } = true; // Giá trị mặc định

            [Range(0, int.MaxValue, ErrorMessage = "Maximum uses must be a non-negative number.")]
            public int MaxUses { get; set; } = 0; // Giá trị mặc định

            [StringLength(100, ErrorMessage = "Description can be at most 100 characters.")]
            public string? Description { get; set; } // Cho phép null
        }

        // Đặt class này ở cuối file PromoApiController.cs (bên ngoài class PromoApiController)
        // hoặc trong một file riêng như Models/Dtos/PromoCodeUpdateDto.cs

        public class PromoCodeUpdateDto
        {
            [Required]
            public int Id { get; set; }

            [Required(ErrorMessage = "Promo code is required.")]
            [StringLength(20, ErrorMessage = "Code can be at most 20 characters.")]
            public string Code { get; set; }

            [Range(1, 1000, ErrorMessage = "Coins amount must be between 1 and 1000.")]
            public int CoinsAmount { get; set; }

            [Required(ErrorMessage = "Expiry date is required.")]
            public DateTime ExpiryDate { get; set; }

            public bool IsActive { get; set; }

            [Range(0, int.MaxValue, ErrorMessage = "Maximum uses must be a non-negative number.")]
            public int MaxUses { get; set; }
            [StringLength(100, ErrorMessage = "Description can be at most 100 characters.")]
            public string? Description { get; set; }
        }

    }

}