using System;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class PromoCodeRedemption
    {
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; }

        [Required]
        public string PromoCode { get; set; }

        public DateTime RedeemedAt { get; set; }

        // Navigation property
        public ApplicationUser User { get; set; }
    }
}