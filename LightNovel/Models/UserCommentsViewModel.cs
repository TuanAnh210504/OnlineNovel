using System.Collections.Generic;
using X.PagedList;

namespace LightNovel.Models
{
    public class UserCommentsViewModel
    {
        // Full lists for counting purposes
        public List<ChapterComment> ChapterComments { get; set; } = new List<ChapterComment>();
        public List<NovelComment> NovelComments { get; set; } = new List<NovelComment>();

        // Paged lists for display
        public IPagedList<ChapterComment> ChapterCommentsPage { get; set; }
        public IPagedList<NovelComment> NovelCommentsPage { get; set; }

        // Current page tracking
        public int NovelCurrentPage { get; set; } = 1;
        public int ChapterCurrentPage { get; set; } = 1;
    }
}