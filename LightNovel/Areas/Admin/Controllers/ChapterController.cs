using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LightNovel.Models; // For passing an empty Chapter model if needed by tag helpers, or just for namespace

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class ChapterController : Controller
    {
        // No DbContext or other services needed here if all logic is in the API Controller.

        public ChapterController()
        {
            // Constructor is empty
        }

        // GET: Admin/Chapter/Index?novelId=1
        // The client-side JS will fetch the actual chapter list and novel details.
        // We just need to pass the novelId to the view so JS knows what to fetch.
        public IActionResult Index(int novelId, string? returnUrl = null)
        {
            if (novelId <= 0)
            {
                // You could redirect to an error page or NovelManagement index if novelId is invalid
                TempData["ErrorMessage"] = "A valid Novel ID is required to view chapters.";
                return RedirectToAction("Index", "NovelManagement"); // Example redirect
            }
            ViewBag.NovelId = novelId;
            if (!string.IsNullOrEmpty(returnUrl))
            {
                ViewBag.ReturnUrl = returnUrl;
            }
            return View(); // View will have JS to call ChapterApiController.GetChapters
        }

        // GET: Admin/Chapter/Create?novelId=1
        // The client-side JS will fetch initial data like NextChapterNumber and NovelTitle.
        public IActionResult Create(int novelId, int? returnPage = 1)
        {
            if (novelId <= 0)
            {
                TempData["ErrorMessage"] = "A valid Novel ID is required to create a chapter.";
                return RedirectToAction("Index", "NovelManagement");
            }
            ViewBag.NovelId = novelId;
            ViewBag.ReturnPage = returnPage ?? 1; // For redirecting back to the correct page in Index after creation

            // Pass a new Chapter model only if your view's tag helpers (like asp-for on labels) strictly need it
            // to avoid compilation errors if @model is used.
            // Otherwise, if all form fields are manually named, you might not even need to pass a model.
            return View(new Chapter()); // View will have JS to call ChapterApiController.GetCreateInfo
        }

        // GET: Admin/Chapter/Edit?id=5
        // The client-side JS will fetch the chapter details to populate the form.
        public IActionResult Edit(int? id, int? currentPage = 1) // Changed id to int?
        {
            if (id == null || id.Value <= 0) // Check for null or invalid
            {
                return NotFound("A valid Chapter ID is required.");
            }
            ViewBag.ChapterId = id.Value;
            ViewBag.CurrentPage = currentPage ?? 1;
            return View(new Chapter()); // Pass an empty model for tag helpers
        }

        // GET: Admin/Chapter/Delete?id=5
        // The client-side JS will fetch chapter details for the confirmation message.
        public IActionResult Delete(int? id, int? currentPage = 1) // Changed id to int?
        {
            if (id == null || id.Value <= 0) // Check for null or invalid
            {
                return NotFound("A valid Chapter ID is required.");
            }
            ViewBag.ChapterId = id.Value;
            ViewBag.CurrentPage = currentPage ?? 1;
            return View(new Chapter());
        }
    }
}