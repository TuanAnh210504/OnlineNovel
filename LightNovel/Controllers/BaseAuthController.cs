using LightNovel.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace LightNovel.Controllers
{
    [Authorize]
    public abstract class BaseAuthController : Controller
    {
        protected readonly UserManager<ApplicationUser> _userManager;

        public BaseAuthController(UserManager<ApplicationUser> userManager)
        {
            _userManager = userManager;
        }

        public override void OnActionExecuting(ActionExecutingContext context)
        {
            base.OnActionExecuting(context);

            if (User.Identity.IsAuthenticated)
            {
                var user = _userManager.GetUserAsync(User).Result;
                ViewData["User"] = user;
            }
        }
    }
}