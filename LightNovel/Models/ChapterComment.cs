using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class ChapterComment
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ChapterId { get; set; }

        [ForeignKey("ChapterId")]
        public virtual Chapter Chapter { get; set; } // Chương liên kết
        [Required]
        public string UserId { get; set; } // ID của người bình luận (ASP.NET Identity)

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; } // Liên kết đến User

        [Required, StringLength(1000)]
        public string Content { get; set; } // Nội dung bình luận

        public DateTime CreatedAt { get; set; } = DateTime.Now; // Ngày bình luận
    }
}
