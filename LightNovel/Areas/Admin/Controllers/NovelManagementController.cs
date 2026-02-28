using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LightNovel.Models; // For Novel model
namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class NovelManagementController : Controller
    {
        // Context and WebHostEnvironment are not strictly needed here if all data logic moves to API
        // private readonly ApplicationDbContext _context;
        // private readonly IWebHostEnvironment _webHostEnvironment;

        public NovelManagementController(/*ApplicationDbContext context, IWebHostEnvironment webHostEnvironment*/)
        {
            // _context = context;
            // _webHostEnvironment = webHostEnvironment;
        }

        // GET: Admin/NovelManagement
        public IActionResult Index()
        {
            // Initial filter/sort values can be passed via ViewBag if needed for JS defaults,
            // or JS can handle defaults itself.
            return View();
        }

        // GET: Admin/NovelManagement/Create
        public IActionResult Create()
        {
            // Genres will be fetched by JS from the API
            return View(new Novel()); // Pass an empty model for tag helpers
        }

        // GET: Admin/NovelManagement/Edit/5
        public IActionResult Edit(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }
            ViewBag.NovelId = id.Value; // Pass ID for JS to fetch details
            // Pass an empty model or a model with just the ID for tag helpers if they are complex
            return View(new Novel { Id = id.Value });
        }

        // GET: Admin/NovelManagement/Delete/5
        public IActionResult Delete(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }
            ViewBag.NovelId = id.Value; // Pass ID for JS
                                        // Get returnUrl for the cancel button
            ViewBag.ReturnUrl = Request.Headers["Referer"].ToString();
            return View(new Novel { Id = id.Value }); // Pass a simple model for the form
        }
    }
}