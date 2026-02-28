using Microsoft.AspNetCore.Identity;
using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class UserBookmark
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; }

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }

        [Required]
        public int NovelId { get; set; }

        [ForeignKey("NovelId")]  // Fixed foreign key name to match property
        public virtual Novel Novel { get; set; }

        public DateTime AddedDate { get; set; } = DateTime.UtcNow;
    }
}