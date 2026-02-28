using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.ModelBinding.Validation;
using Microsoft.Extensions.Options;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class ApplicationUser : IdentityUser
    {
        // Additional profile properties
        [Required, StringLength(100)]
        public string DisplayName { get; set; }
        [StringLength(500)]
        public string? About { get; set; }
        public string? ProfileImage { get; set; }
        public DateTime Registered { get; set; } = DateTime.UtcNow;
        public DateTime LastActivity { get; set; } = DateTime.UtcNow;

        // Navigation properties for related data
        public virtual ICollection<UserReadingHistory> ReadingHistory { get; set; } = new List<UserReadingHistory>();
        public virtual ICollection<UserBookmark> Bookmarks { get; set; } = new List<UserBookmark>();
        public virtual ICollection<ChapterComment> Comments { get; set; } = new List<ChapterComment>();
        public virtual ICollection<NovelReview> NovelReviews { get; set; } = new List<NovelReview>();

        // Optional: Navigation property for Novel Comments
        public virtual ICollection<NovelComment> NovelComments { get; set; } = new List<NovelComment>();
    }
}
