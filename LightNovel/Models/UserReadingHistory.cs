using Microsoft.AspNetCore.Identity;
using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class UserReadingHistory
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; } // Identity uses string Id

        [ForeignKey("UserId")]
        public ApplicationUser User { get; set; } // Reference to Identity User

        [Required]
        public int NovelId { get; set; }

        [ForeignKey("NovelId")]  // Fixed foreign key name to match property
        public Novel Novel { get; set; }

        [Required]
        public int ChapterId { get; set; }

        [ForeignKey("ChapterId")]
        public Chapter Chapter { get; set; }

        public DateTime LastRead { get; set; } = DateTime.UtcNow;
    }
}