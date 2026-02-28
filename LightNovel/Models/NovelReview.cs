using System;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class NovelReview
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int NovelId { get; set; }

        [Required]
        public string UserId { get; set; }

        [Required, Range(1, 5)]
        public int Rating { get; set; }

        [StringLength(1000)]
        public string Content { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.Now;

        // Navigation properties
        public virtual Novel Novel { get; set; }
        public virtual ApplicationUser User { get; set; }
    }
}