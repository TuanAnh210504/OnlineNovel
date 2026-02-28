using LightNovel.Models;
using System.ComponentModel.DataAnnotations.Schema;
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc.ModelBinding.Validation;

public class Chapter
{
    [Key]
    public int Id { get; set; }

    [Required]
    public int NovelId { get; set; }

    [ForeignKey("NovelId")]
    [ValidateNever]
    public virtual Novel Novel { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Chapter number must be positive")]
    public int ChapterNumber { get; set; }

    [Required, StringLength(300)]
    public string Title { get; set; } = string.Empty;

    [Required]
    [Column(TypeName = "nvarchar(max)")]
    [MaxLength(50000)]
    public string Content { get; set; } = string.Empty;

    public DateTime ReleaseDate { get; set; } = DateTime.UtcNow;

    public virtual ICollection<ChapterComment> Comments { get; set; } = new List<ChapterComment>();
    public virtual ICollection<UserReadingHistory> UserReadingHistories { get; set; } = new List<UserReadingHistory>();
}