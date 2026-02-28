
using Microsoft.AspNetCore.Identity;


namespace LightNovel.Models
{
    public static class ApplicationDbContextSeed
    {
        public static void SeedCoinPricingTiers(ApplicationDbContext context)
        {
            // Only add seed data if the table is completely empty
            if (!context.CoinPricingTiers.Any())
            {
                var pricingTiers = new List<CoinPricingTier>
        {
            new CoinPricingTier
            {
                MinimumAmount = 0,
                PricePerCoin = 1000,
                Name = "Base Price",
                Description = "Standard price per coin"
            },
            new CoinPricingTier
            {
                MinimumAmount = 10,
                PricePerCoin = 900,
                Name = "10% Discount",
                Description = "10% discount for purchasing 10+ coins"
            },
            new CoinPricingTier
            {
                MinimumAmount = 50,
                PricePerCoin = 800,
                Name = "20% Discount",
                Description = "20% discount for purchasing 50+ coins"
            }
        };

                context.CoinPricingTiers.AddRange(pricingTiers);
                context.SaveChanges();
            }
        }
        public static async Task SeedRolesAndAdminAsync(IServiceProvider serviceProvider)
        {
            var roleManager = serviceProvider.GetRequiredService<RoleManager<IdentityRole>>();
            var userManager = serviceProvider.GetRequiredService<UserManager<ApplicationUser>>();

            string[] roles = new string[] { "Admin", "User" };

            foreach (var role in roles)
            {
                if (!await roleManager.RoleExistsAsync(role))
                {
                    await roleManager.CreateAsync(new IdentityRole(role));
                }
            }

            string adminEmail = "admin@example.com";
            var adminUser = await userManager.FindByEmailAsync(adminEmail);
            if (adminUser == null)
            {
                adminUser = new ApplicationUser
                {
                    UserName = "admin@example.com",
                    Email = adminEmail,
                    DisplayName = "admin@example.com",
                    EmailConfirmed = true
                };
                var result = await userManager.CreateAsync(adminUser, "Admin@123"); 
                if (result.Succeeded)
                {
                    await userManager.AddToRoleAsync(adminUser, "Admin");
                }
            }
        }
    }
}
