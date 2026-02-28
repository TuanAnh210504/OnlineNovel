using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class CoinPricingTier
    {
        public int Id { get; set; }

        [Required]
        [Display(Name = "Minimum Coin Amount")]
        public int MinimumAmount { get; set; }

        [Required]
        [Display(Name = "Price Per Coin (VND)")]
        public int PricePerCoin { get; set; }

        [Display(Name = "Tier Name")]
        public string Name { get; set; }

        [Display(Name = "Description")]
        public string Description { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime LastUpdated { get; set; } = DateTime.UtcNow;
    }
}
