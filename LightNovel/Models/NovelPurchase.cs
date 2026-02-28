using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class NovelPurchase
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; }

        [ForeignKey("UserId")]
        public virtual ApplicationUser User { get; set; }

        [Required]
        public int NovelId { get; set; }

        [ForeignKey("NovelId")]
        public virtual Novel Novel { get; set; }

        [Required]
        public DateTime PurchaseDate { get; set; } = DateTime.UtcNow;

        [Required]
        public DateTime ExpiryDate { get; set; }

        [Required]
        public int CoinsSpent { get; set; }

        public bool IsActive => DateTime.UtcNow < ExpiryDate;
    }
}