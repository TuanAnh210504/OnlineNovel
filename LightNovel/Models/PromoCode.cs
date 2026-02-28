using System;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class PromoCode
    {
        public int Id { get; set; }

        [Required]
        [StringLength(20)]
        public string Code { get; set; }

        [Required]
        [Range(1, 1000)]
        public int CoinsAmount { get; set; }

        [Required]
        public DateTime ExpiryDate { get; set; }

        public bool IsActive { get; set; } = true;

        public int MaxUses { get; set; }

        public int CurrentUses { get; set; }

        [StringLength(100)]
        public string Description { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public string CreatedById { get; set; }
        public ApplicationUser CreatedBy { get; set; }
    }
}