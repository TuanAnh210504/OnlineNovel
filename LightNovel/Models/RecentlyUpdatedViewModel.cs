using System;
using System.Collections.Generic;

namespace LightNovel.Models
{
    public class RecentlyUpdatedViewModel
    {
        public int NovelId { get; set; }
        public string NovelTitle { get; set; }
        public string AuthorName { get; set; }
        public string CoverImage { get; set; }
        public double AverageRating { get; set; }
        public int Views { get; set; }
        public int ChapterCount { get; set; }
        public int LatestChapterId { get; set; }
        public int LatestChapterNumber { get; set; } // Changed from string to int
        public string LatestChapterTitle { get; set; }
        public DateTime LatestChapterDate { get; set; }
        public List<string> Genres { get; set; }

        // Helper property to format time elapsed since latest chapter
        public string TimeElapsed
        {
            get
            {
                TimeSpan timeSince = DateTime.Now - LatestChapterDate;

                if (timeSince.TotalMinutes < 60)
                    return $"{(int)timeSince.TotalMinutes} minutes ago";

                if (timeSince.TotalHours < 24)
                    return $"{(int)timeSince.TotalHours} hours ago";

                if (timeSince.TotalDays < 30)
                    return $"{(int)timeSince.TotalDays} days ago";

                if (timeSince.TotalDays < 365)
                    return $"{(int)(timeSince.TotalDays / 30)} months ago";

                return $"{(int)(timeSince.TotalDays / 365)} years ago";
            }
        }
    }
}