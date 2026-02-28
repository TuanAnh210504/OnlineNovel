using Microsoft.AspNetCore.Html;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Rendering;
using Microsoft.AspNetCore.Mvc.ViewFeatures;
using Microsoft.AspNetCore.Mvc.Routing;  // This is important for IUrlHelperFactory
using Microsoft.AspNetCore.Routing;
using System;
using System.Text;
using X.PagedList;
using Microsoft.Extensions.DependencyInjection; // Important for GetService

namespace LightNovel.Helpers
{
    public static class PaginationHelper
    {
        public static IHtmlContent CreatePagination<T>(this IHtmlHelper htmlHelper, IPagedList<T> pagedList, string actionName, string controllerName, object routeValues = null)
        {
            if (pagedList == null || pagedList.PageCount <= 1)
                return new HtmlString(string.Empty);

            // Get the IUrlHelperFactory and create a URL helper from it
            var urlHelperFactory = htmlHelper.ViewContext.HttpContext.RequestServices
                .GetService(typeof(IUrlHelperFactory)) as IUrlHelperFactory;

            var urlHelper = urlHelperFactory?.GetUrlHelper(htmlHelper.ViewContext);

            if (urlHelper == null)
            {
                // Fallback if URL helper can't be created
                return new HtmlString("<div class='alert alert-warning'>Pagination unavailable</div>");
            }

            var builder = new StringBuilder();

            builder.Append("<div class=\"pagination-container mt-3\">");
            builder.Append("<div class=\"d-flex justify-content-center align-items-center\">");
            builder.Append("<ul class=\"pagination mb-0 me-3\">");

            // Previous page link
            if (pagedList.HasPreviousPage)
            {
                var prevRouteValues = new RouteValueDictionary(routeValues ?? new { });
                prevRouteValues["page"] = pagedList.PageNumber - 1;
                builder.Append($"<li class=\"page-item\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"{urlHelper.Action(actionName, controllerName, prevRouteValues)}\">&laquo;</a></li>");
            }
            else
            {
                builder.Append("<li class=\"page-item disabled\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"#\">&laquo;</a></li>");
            }

            // Page numbers
            var startPage = Math.Max(1, pagedList.PageNumber - 5);
            var endPage = Math.Min(pagedList.PageCount, pagedList.PageNumber + 5);

            for (int i = startPage; i <= endPage; i++)
            {
                var pageRouteValues = new RouteValueDictionary(routeValues ?? new { });
                pageRouteValues["page"] = i;

                if (i == pagedList.PageNumber)
                {
                    builder.Append($"<li class=\"page-item active\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"{urlHelper.Action(actionName, controllerName, pageRouteValues)}\">{i}</a></li>");
                }
                else
                {
                    builder.Append($"<li class=\"page-item\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"{urlHelper.Action(actionName, controllerName, pageRouteValues)}\">{i}</a></li>");
                }
            }

            // Next page link
            if (pagedList.HasNextPage)
            {
                var nextRouteValues = new RouteValueDictionary(routeValues ?? new { });
                nextRouteValues["page"] = pagedList.PageNumber + 1;
                builder.Append($"<li class=\"page-item\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"{urlHelper.Action(actionName, controllerName, nextRouteValues)}\">&raquo;</a></li>");
            }
            else
            {
                builder.Append("<li class=\"page-item disabled\"><a class=\"page-link bg-dark text-light border-secondary\" href=\"#\">&raquo;</a></li>");
            }

            builder.Append("</ul>");

            // Add Go to Page form
            builder.Append("<form class=\"d-flex align-items-center go-to-page-form\" method=\"get\">");

            // Add hidden fields for existing route values
            if (routeValues != null)
            {
                foreach (var prop in routeValues.GetType().GetProperties())
                {
                    var value = prop.GetValue(routeValues, null);
                    if (value != null && prop.Name.ToLower() != "page")
                    {
                        builder.Append($"<input type=\"hidden\" name=\"{prop.Name}\" value=\"{value}\" />");
                    }
                }
            }

            builder.Append($"<div class=\"input-group\">");
            builder.Append($"<input type=\"number\" name=\"page\" class=\"form-control form-control-sm bg-dark text-light border-secondary\" min=\"1\" max=\"{pagedList.PageCount}\" placeholder=\"Page\" aria-label=\"Go to page\" style=\"width: 70px;\">");
            builder.Append($"<button class=\"btn btn-primary btn-sm\" type=\"submit\">Go</button>");
            builder.Append("</div>");
            builder.Append("</form>");
            builder.Append("</div>"); // Close d-flex

            // Page info text
            builder.Append($"<div class=\"text-center mt-2 text-white-50 small\">Page {pagedList.PageNumber} of {pagedList.PageCount}</div>");

            builder.Append("</div>"); // Close pagination-container

            return new HtmlString(builder.ToString());
        }

        // Special method for comment pagination that handles both novelPage and chapterPage parameters
        public static IHtmlContent CreateCommentPagination<T>(
    this IHtmlHelper htmlHelper,
    IPagedList<T> pagedList,
    string pageType,
    int currentNovelPage,
    int currentChapterPage)
        {
            if (pagedList == null || pagedList.PageCount <= 1)
                return new HtmlString(string.Empty);

            // Get the URL helper
            var urlHelperFactory = htmlHelper.ViewContext.HttpContext.RequestServices
                .GetService(typeof(IUrlHelperFactory)) as IUrlHelperFactory;
            var urlHelper = urlHelperFactory?.GetUrlHelper(htmlHelper.ViewContext);
            if (urlHelper == null)
                return new HtmlString("<div class='alert alert-warning'>Pagination unavailable</div>");

            var builder = new StringBuilder();
            builder.Append("<div class=\"pagination-container mt-3\">");
            builder.Append("<div class=\"d-flex justify-content-center align-items-center\">");
            builder.Append("<ul class=\"pagination mb-0 me-3\">");

            // Previous page link
            if (pagedList.HasPreviousPage)
            {
                int prevPageNumber = pagedList.PageNumber - 1;
                string url;
                if (pageType == "novel")
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = prevPageNumber, chapterPage = currentChapterPage });
                }
                else
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = currentNovelPage, chapterPage = prevPageNumber });
                }
                builder.Append($"<li class=\"page-item\"><a class=\"page-link\" href=\"{url}\">&laquo;</a></li>");
            }
            else
            {
                builder.Append("<li class=\"page-item disabled\"><a class=\"page-link\" href=\"#\">&laquo;</a></li>");
            }

            // Page number links
            int startPage = Math.Max(1, pagedList.PageNumber - 5);
            int endPage = Math.Min(pagedList.PageCount, pagedList.PageNumber + 5);
            for (int i = startPage; i <= endPage; i++)
            {
                string url;
                if (pageType == "novel")
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = i, chapterPage = currentChapterPage });
                }
                else
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = currentNovelPage, chapterPage = i });
                }
                if (i == pagedList.PageNumber)
                    builder.Append($"<li class=\"page-item active\"><a class=\"page-link\" href=\"{url}\">{i}</a></li>");
                else
                    builder.Append($"<li class=\"page-item\"><a class=\"page-link\" href=\"{url}\">{i}</a></li>");
            }

            // Next page link
            if (pagedList.HasNextPage)
            {
                int nextPageNumber = pagedList.PageNumber + 1;
                string url;
                if (pageType == "novel")
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = nextPageNumber, chapterPage = currentChapterPage });
                }
                else
                {
                    url = urlHelper.Action("Comments", "User", new { novelPage = currentNovelPage, chapterPage = nextPageNumber });
                }
                builder.Append($"<li class=\"page-item\"><a class=\"page-link\" href=\"{url}\">&raquo;</a></li>");
            }
            else
            {
                builder.Append("<li class=\"page-item disabled\"><a class=\"page-link\" href=\"#\">&raquo;</a></li>");
            }
            builder.Append("</ul>");

            // "Go to page" form: include both hidden fields so the other section's page is preserved.
            builder.Append("<form class=\"d-flex align-items-center go-to-page-form\" action=\"");
            builder.Append(urlHelper.Action("Comments", "User"));
            builder.Append("\" method=\"get\">");

            // Hidden field for novelPage and chapterPage
            builder.Append($"<input type=\"hidden\" name=\"novelPage\" value=\"{currentNovelPage}\" />");
            builder.Append($"<input type=\"hidden\" name=\"chapterPage\" value=\"{currentChapterPage}\" />");

            // The input to change the current page for this section only:
            string inputName = pageType == "novel" ? "novelPage" : "chapterPage";
            builder.Append("<div class=\"input-group\">");
            builder.Append($"<input type=\"number\" name=\"{inputName}\" class=\"form-control form-control-sm\" min=\"1\" max=\"{pagedList.PageCount}\" placeholder=\"Page\" style=\"width:70px;\" />");
            builder.Append("<button class=\"btn btn-primary btn-sm\" type=\"submit\">Go</button>");
            builder.Append("</div></form>");
            builder.Append("</div>"); // close d-flex

            // Page info text
            builder.Append($"<div class=\"text-center mt-2\">Page {pagedList.PageNumber} of {pagedList.PageCount}</div>");
            builder.Append("</div>"); // close container

            return new HtmlString(builder.ToString());
        }
    }
}