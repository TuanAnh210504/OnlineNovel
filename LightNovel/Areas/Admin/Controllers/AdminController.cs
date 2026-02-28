using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class AdminController : Controller
    {
        public AdminController() { } // Constructor can be empty

        public IActionResult Index()
        {
            // The view will fetch its own data using JavaScript
            return View();
        }
    }
}