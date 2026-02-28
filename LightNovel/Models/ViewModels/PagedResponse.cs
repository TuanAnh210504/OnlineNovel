using System.Collections.Generic;

namespace LightNovel.Models.ViewModels
{
    public class PagedResponse<T>
    {
        public int CurrentPage { get; set; }
        public int PageSize { get; set; }
        public int TotalItems { get; set; }
        public int TotalPages { get; set; }
        public IList<T> Items { get; set; }
    }
}
