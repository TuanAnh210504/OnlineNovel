using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using LightNovel.Models; // Required for ApplicationUser
using System.Threading.Tasks;
using Microsoft.Extensions.Logging; // Required for ILogger

namespace LightNovel.Controllers
{
    [Authorize]
    // Bạn có thể kế thừa trực tiếp từ Controller nếu BaseAuthController không còn cần thiết
    // hoặc nếu BaseAuthController không cung cấp GetCurrentUserAsync một cách tin cậy.
    // public class UserController : Controller 
    public class UserController : BaseAuthController // Giữ lại nếu BaseAuthController có các chức năng khác bạn cần
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly ILogger<UserController> _logger;

        // Nếu BaseAuthController không còn cung cấp GetCurrentUserAsync nữa,
        // bạn không cần truyền userManager vào constructor của base.
        // Hãy đảm bảo constructor của BaseAuthController phù hợp.
        public UserController(UserManager<ApplicationUser> userManager,
                              SignInManager<ApplicationUser> signInManager,
                              ILogger<UserController> logger)
            : base(userManager) // Nếu BaseAuthController vẫn cần UserManager, hãy giữ dòng này.
                                // Nếu BaseAuthController không cần UserManager nữa, hãy xóa tham số và gọi base().
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _logger = logger;
        }

        // GET: /User or /User/Index
        public async Task<IActionResult> Index()
        {
            // Sử dụng _userManager trực tiếp
            var user = await _userManager.GetUserAsync(User); // User ở đây là ClaimsPrincipal từ Controller
            if (user == null)
            {
                _logger.LogWarning("Unauthenticated or non-existent user tried to access profile index.");
                // Cân nhắc trả về một trang lỗi cụ thể hoặc redirect đến login
                return RedirectToAction("Login", "Account"); // Giả sử bạn có action Login trong AccountController
            }
            ViewData["User"] = user;
            return View();
        }
        public async Task<IActionResult> TTSSettings()
        {
            return View();

        }
        public async Task<IActionResult> Comments()
        {
            return View();

        }
        public async Task<IActionResult> History()
        {
            return View();
            var user = await _userManager.GetUserAsync(User);
            if (user == null)
            {
                _logger.LogWarning("Unauthenticated or non-existent user tried to access update profile page.");
                return RedirectToAction("Login", "Account");
            }
            ViewData["User"] = user;
            return View();
        }

        // POST: /User/LogOut
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> LogOut()
        {
            var userName = User.Identity?.Name ?? "User"; // Lấy tên người dùng một cách an toàn
            await _signInManager.SignOutAsync();
            _logger.LogInformation("{UserName} logged out successfully.", userName);
            return RedirectToAction("Index", "Home");
        }
    }
}