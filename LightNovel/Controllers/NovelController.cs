using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims; // For User.FindFirstValue etc.

namespace LightNovel.Controllers
{
    [Authorize] // Kept from original for consistency
    public class NovelController : Controller
    {
        public NovelController() { }

        // GET: Novel/Index/5
        public IActionResult Index(int id)
        {
            ViewData["NovelId"] = id;
            // Pass AntiForgeryToken for JS to use if forms are submitted via JS
            // This assumes you have a way to get this token in JS (e.g. hidden field or meta tag)
            return View();
        }

        // GET: Novel/Chapters/5
        public IActionResult Chapters(int id, string searchTerm) // searchTerm from query
        {
            ViewData["NovelId"] = id;
            ViewData["InitialSearchTerm"] = searchTerm; // Pass to JS
            return View();
        }

        // GET: Novel/Read/5 (id is chapterId)
        public IActionResult Read(int id)
        {
            ViewData["ChapterId"] = id;
            return View();
        }

        // GET: Novel/Reviews/5
        public IActionResult Reviews(int id)
        {
            ViewData["NovelId"] = id;
            return View();
        }
        [HttpGet]
        public IActionResult VerifyBankTransfer(string reference)
        {
            ViewData["ReferenceCode"] = reference; // For JS to pick up
            return View(); // Return the shell view
        }
    }
}