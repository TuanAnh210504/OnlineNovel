using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Rendering;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.Mvc.ViewFeatures;
using Microsoft.AspNetCore.Razor.TagHelpers;
using System;
using System.Collections.Generic;
using LightNovel.Utilities;

namespace LightNovel.TagHelpers
{
    [HtmlTargetElement("pagination", TagStructure = TagStructure.WithoutEndTag)]
    public class PaginationTagHelper : TagHelper
    {
        private readonly IUrlHelperFactory _urlHelperFactory;

        public PaginationTagHelper(IUrlHelperFactory urlHelperFactory)
        {
            _urlHelperFactory = urlHelperFactory;
        }

        [ViewContext]
        [HtmlAttributeNotBound]
        public ViewContext ViewContext { get; set; }

        // The PagedList to use for generating pagination
        public dynamic PagedList { get; set; }

        // The ASP.NET action name
        public string AspAction { get; set; }

        // The Controller name if different from current
        public string AspController { get; set; }

        // Additional route values
        public object AspRouteValues { get; set; }

        // Name of the page query parameter in URL
        public string PageParameterName { get; set; } = "page";

        // CSS Classes
        public string UlClass { get; set; } = "pagination";
        public string LiClass { get; set; } = "page-item";
        public string ActiveLiClass { get; set; } = "page-item active";
        public string DisabledLiClass { get; set; } = "page-item disabled";
        public string PageLinkClass { get; set; } = "page-link";

        public override void Process(TagHelperContext context, TagHelperOutput output)
        {
            if (PagedList == null)
            {
                return;
            }

            output.TagName = "ul";
            output.Attributes.SetAttribute("class", UlClass);

            var urlHelper = _urlHelperFactory.GetUrlHelper(ViewContext);
            var result = new TagBuilder("div");

            // Determine total pages and current page from pagedList
            int totalPages = PagedList.TotalPages;
            int currentPage = PagedList.PageNumber;

            // First and Previous buttons
            AppendLi(result, urlHelper, 1, "«", currentPage <= 1, false);
            AppendLi(result, urlHelper, currentPage - 1, "‹", currentPage <= 1, false);

            // Page numbers
            int startPage = Math.Max(1, currentPage - 2);
            int endPage = Math.Min(totalPages, startPage + 4);

            if (endPage - startPage < 4 && startPage > 1)
            {
                startPage = Math.Max(1, endPage - 4);
            }

            for (int i = startPage; i <= endPage; i++)
            {
                AppendLi(result, urlHelper, i, i.ToString(), false, i == currentPage);
            }

            // Next and Last buttons
            AppendLi(result, urlHelper, currentPage + 1, "›", currentPage >= totalPages, false);
            AppendLi(result, urlHelper, totalPages, "»", currentPage >= totalPages, false);

            output.Content.AppendHtml(result.InnerHtml);
        }

        private void AppendLi(TagBuilder container, IUrlHelper urlHelper, int pageNumber, string text, bool disabled, bool active)
        {
            var li = new TagBuilder("li");
            li.AddCssClass(disabled ? DisabledLiClass : (active ? ActiveLiClass : LiClass));

            var a = new TagBuilder("a");
            a.AddCssClass(PageLinkClass);

            if (!disabled)
            {
                // Build page URL with any additional route values
                var routeValues = new RouteValueDictionary();

                // Add any existing route values
                if (AspRouteValues != null)
                {
                    var properties = AspRouteValues.GetType().GetProperties();
                    foreach (var prop in properties)
                    {
                        var value = prop.GetValue(AspRouteValues);
                        if (value != null) // Only add non-null values
                        {
                            routeValues.Add(prop.Name, value);
                        }
                    }
                }

                // Add page parameter
                routeValues[PageParameterName] = pageNumber;

                string url;
                if (string.IsNullOrEmpty(AspController))
                {
                    url = urlHelper.Action(AspAction, routeValues);
                }
                else
                {
                    url = urlHelper.Action(AspAction, AspController, routeValues);
                }

                a.Attributes["href"] = url;
            }
            else
            {
                a.Attributes["href"] = "#";
                a.Attributes["tabindex"] = "-1";
            }

            a.InnerHtml.Append(text);
            li.InnerHtml.AppendHtml(a);
            container.InnerHtml.AppendHtml(li);
        }
    }
}