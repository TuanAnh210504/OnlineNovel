using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class CoinTransaction
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int WalletId { get; set; }

        [ForeignKey("WalletId")]
        public virtual UserWallet Wallet { get; set; }

        [Required]
        public int Amount { get; set; }

        [Required]
        public TransactionType Type { get; set; }

        [StringLength(255)]
        public string Description { get; set; } = string.Empty;

        [StringLength(50)]
        public string ReferenceId { get; set; } = string.Empty;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Optional novel reference for purchase transactions
        public int? NovelId { get; set; }

        [ForeignKey("NovelId")]
        public virtual Novel Novel { get; set; }
    }

    public enum TransactionType
    {
        Purchase = 0,
        Spend = 1,
        Bonus = 2,       // Explicitly set Bonus to 2
        Expiration = 3,  // Explicitly set Expiration to 3
        Refund = 4       // Explicitly set Refund to 4 (or adjust as needed)
    }
}