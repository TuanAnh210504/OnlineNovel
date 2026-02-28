using System;
using System.Collections.Generic;

namespace LightNovel.Models.ViewModels
{
    public class ReadingHistoryViewModel
    {
        public int Id { get; set; }
        public int NovelId { get; set; }
        public string NovelTitle { get; set; }
        public int ChapterId { get; set; }
        public int ChapterNumber { get; set; }
        public string ChapterTitle { get; set; }
        public DateTime LastRead { get; set; }
    }

    public class BookmarkViewModel
    {
        public int Id { get; set; }
        public int NovelId { get; set; }
        public string Title { get; set; }
        public string AuthorName { get; set; }
        public string CoverImage { get; set; }
        public DateTime AddedDate { get; set; }
        public IEnumerable<string> Genres { get; set; }
    }

    public class CommentViewModel
    {
        public int Id { get; set; }
        public string Content { get; set; }
        public DateTime CreatedAt { get; set; }
        public string NovelTitle { get; set; }
        public int NovelId { get; set; }
        public int? ChapterId { get; set; }
        public int? ChapterNumber { get; set; }
        public string ChapterTitle { get; set; }
    }
}
