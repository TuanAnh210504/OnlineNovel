using System;
using System.Collections.Generic;

namespace LightNovel.Models
{
    public class NovelViewModel
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string AuthorName { get; set; } = string.Empty;
        public DateTime ReleaseDate { get; set; }
        public bool IsBookmarked { get; set; }
        public int Views { get; set; }
        public double AverageRating { get; set; }
        public string CoverImage { get; set; } = string.Empty;
        public int ChapterCount { get; set; }
        public List<string> Genres { get; set; } = new List<string>();
    }
}
