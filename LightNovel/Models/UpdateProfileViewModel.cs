using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class UpdateProfileViewModel
    {
        public string? UserName { get; set; }

        [Display(Name = "Display Name")]
        public string? DisplayName { get; set; }

        [EmailAddress]
        public string? Email { get; set; }

        [Display(Name = "About Me")]
        [StringLength(500, ErrorMessage = "About Me cannot exceed 500 characters")]
        public string? About { get; set; }

        // To store current image path
        public string? CurrentProfileImage { get; set; }

        // For the file upload
        [Display(Name = "Profile Image")]
        public IFormFile? ProfileImage { get; set; }
    }
}