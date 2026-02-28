using LightNovel.Models;
using LightNovel.Utilities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using System.Threading.Tasks;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class CoinPricingController : Controller
    {
        private readonly ApplicationDbContext _context;
        private const int PageSize = 10;

        public CoinPricingController(ApplicationDbContext context)
        {
            _context = context;
        }
        public IActionResult Index()
        {
            return View();
        }

        public IActionResult Create()
        {
            return View();
        }
        public async Task<IActionResult> Edit(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }

            var pricingTier = await _context.CoinPricingTiers.FindAsync(id);
            if (pricingTier == null)
            {
                return NotFound();
            }

            return View(pricingTier);
        }
        public IActionResult Delete(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }
            ViewData["Id"] = id.Value;
            return View();
        }
        public IActionResult Details(int id)
        {
            ViewData["Id"] = id;
            return View();
        }


        private bool PricingTierExists(int id)
        {
            return _context.CoinPricingTiers.Any(e => e.Id == id);
        }
    }
}