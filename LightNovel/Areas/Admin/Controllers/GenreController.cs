using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class GenreController : Controller
    {
        // GET: Admin/Genre
        public IActionResult Index()
        {
            return View();
        }

        // GET: Admin/Genre/Create
        public IActionResult Create()
        {
            return View();
        }

        // GET: Admin/Genre/Edit
        public IActionResult Edit()
        {
            return View();
        }

        // GET: Admin/Genre/Details
        public IActionResult Details()
        {
            return View();
        }
    }   
}