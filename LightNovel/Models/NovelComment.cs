using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class NovelComment
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int NovelId { get; set; }
        [ForeignKey("NovelId")]
        public virtual Novel Novel { get; set; }

        [Required]
        public string UserId { get; set; }

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }

        [Required, StringLength(1000)]
        public string Content { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.Now;
    }
}