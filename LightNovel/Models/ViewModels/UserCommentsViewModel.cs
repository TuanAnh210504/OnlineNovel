using X.PagedList;

namespace LightNovel.Models.ViewModels
{
    public class UserCommentsViewModel
    {
        public ApplicationUser User { get; set; }
        public IList<NovelComment> NovelComments { get; set; }
        public IList<ChapterComment> ChapterComments { get; set; }
        public IPagedList<NovelComment> NovelCommentsPage { get; set; }
        public IPagedList<ChapterComment> ChapterCommentsPage { get; set; }
        public int NovelCurrentPage { get; set; }
        public int ChapterCurrentPage { get; set; }
        public string ActiveTab { get; set; }
    }
} 