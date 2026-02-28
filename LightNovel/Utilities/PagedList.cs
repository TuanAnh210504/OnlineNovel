// In PagedList.cs
using Microsoft.EntityFrameworkCore;

namespace LightNovel.Utilities
{
    public class PagedList<T>
    {
        public List<T> Items { get; private set; }
        public int PageNumber { get; private set; }
        public int PageSize { get; private set; }
        public int TotalCount { get; private set; }
        public int TotalPages => (TotalCount > 0 && PageSize > 0) ? (int)Math.Ceiling(TotalCount / (double)PageSize) : 0;
        public bool HasPreviousPage => PageNumber > 1;
        public bool HasNextPage => PageNumber < TotalPages;

        // Make this constructor public or internal
        public PagedList(List<T> items, int totalCount, int pageNumber, int pageSize)
        {
            TotalCount = totalCount;
            PageSize = pageSize;
            PageNumber = pageNumber;
            Items = items;
        }

        // Private constructor for CreateAsync/Create that calculate count
        private PagedList(List<T> items, int pageNumber, int pageSize)
        {
            // This constructor is problematic if CreateAsync is preferred
            // Let's stick to one main private constructor that takes all params
        }


        public static async Task<PagedList<T>> CreateAsync(IQueryable<T> source, int pageNumber, int pageSize)
        {
            if (pageNumber < 1) pageNumber = 1;
            if (pageSize < 1) pageSize = 10;

            var count = await source.CountAsync();
            var items = await source.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToListAsync();

            // Call the public constructor
            return new PagedList<T>(items, count, pageNumber, pageSize);
        }

        public static PagedList<T> Create(IEnumerable<T> source, int pageNumber, int pageSize)
        {
            if (pageNumber < 1) pageNumber = 1;
            if (pageSize < 1) pageSize = 10;

            var enumerableSource = source as IList<T> ?? source.ToList();
            var count = enumerableSource.Count();
            var items = enumerableSource.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToList();

            // Call the public constructor
            return new PagedList<T>(items, count, pageNumber, pageSize);
        }
    }
}