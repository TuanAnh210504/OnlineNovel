using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LightNovel.Areas.Admin.Controllers
{
    [Area("Admin")]
    [Authorize(Roles = "Admin")]
    public class PromoController : Controller // Vẫn kế thừa Controller vì trả về Views
    {
        // Không cần ApplicationDbContext hay UserManager ở đây nữa nếu chỉ trả về View
        // Tuy nhiên, nếu các view của bạn cần một số dữ liệu ban đầu đơn giản không cần API,
        // bạn có thể giữ lại context. Hiện tại, giả sử không cần.

        public PromoController()
        {
            // Constructor trống hoặc có thể inject thứ gì đó nếu View cần
        }

        // GET: Admin/Promo
        public IActionResult Index()
        {
            // Truyền các giá trị ban đầu cho sorting/filtering nếu view cần chúng
            // để xây dựng các tham số cho lần gọi API đầu tiên bằng JavaScript.
            ViewData["CurrentFilter"] = "";
            ViewData["CodeSortParam"] = "code_desc"; // Sắp xếp mặc định ban đầu
            ViewData["DateSortParam"] = "date_desc";
            ViewData["UsageSortParam"] = "usage_desc";
            ViewData["ActiveSortParam"] = "active_false"; // or active_true
            return View();
        }

        // GET: Admin/Promo/Create
        public IActionResult Create()
        {
            return View();
            // View này sẽ có form trống. JavaScript sẽ POST dữ liệu form đến PromoApiController
        }

        // GET: Admin/Promo/Edit/5
        public IActionResult Edit(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }
            // Truyền ID cho View. JavaScript trong View sẽ dùng ID này để gọi API lấy dữ liệu promo code
            ViewBag.PromoCodeId = id.Value;
            return View();
            // View này sẽ có form. JavaScript sẽ GET dữ liệu từ PromoApiController để điền vào form,
            // và PUT dữ liệu đã sửa đổi đến PromoApiController.
        }

        // GET: Admin/Promo/Delete/5
        public IActionResult Delete(int? id)
        {
            if (id == null)
            {
                return NotFound();
            }
            // Truyền ID cho View. JavaScript sẽ dùng ID này để gọi API lấy thông tin chi tiết (nếu cần hiển thị)
            // và gửi yêu cầu DELETE đến PromoApiController.
            ViewBag.PromoCodeId = id.Value;
            return View();
        }

        // Các action POST (Create, Edit, DeleteConfirmed) đã được chuyển hoàn toàn sang PromoApiController
        // và sẽ được gọi bằng JavaScript từ các View tương ứng.
    }
}