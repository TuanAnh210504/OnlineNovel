using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class ScrapeController : Controller
    {
        [HttpGet]
        public IActionResult ScrapeNovel()
        {
            return View();
        }
    }
}
