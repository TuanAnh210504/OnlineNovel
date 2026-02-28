using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using LightNovel.Models;

namespace LightNovel.Models
{
    // Using IdentityDbContext to integrate Identity with ApplicationUser
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        // Removed Authors and LightNovelAuthors since Author model is deleted.
        public DbSet<Novel> Novels { get; set; }
        public DbSet<Chapter> Chapters { get; set; }
        public DbSet<ChapterComment> ChapterComments { get; set; }
        public DbSet<NovelComment> NovelComments { get; set; }
        public DbSet<NovelReview> NovelReviews { get; set; } // Added NovelReviews
        public DbSet<UserBookmark> UserBookmark { get; set; }
        public DbSet<UserReadingHistory> UserReadingHistories { get; set; }
        public DbSet<Genre> Genres { get; set; }
        public DbSet<LightNovelGenres> LightNovelGenres { get; set; }
        public DbSet<UserWallet> UserWallets { get; set; } // Added UserWallets
        public DbSet<NovelPurchase> NovelPurchases { get; set; } // Added NovelPurchases
        public DbSet<CoinTransaction> CoinTransactions { get; set; } // Added CoinTransactions
        public DbSet<PromoCode> PromoCodes { get; set; }
        public DbSet<CoinPricingTier> CoinPricingTiers { get; set; }
        public DbSet<PromoCodeRedemption> PromoCodeRedemptions { get; set; }
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            // Ensure Identity configurations are applied
            base.OnModelCreating(modelBuilder);
            modelBuilder.Entity<PromoCode>()
                .HasIndex(p => p.Code)
                .IsUnique();
            modelBuilder.Entity<PromoCodeRedemption>()
                .HasIndex(r => new { r.UserId, r.PromoCode })
                .IsUnique();
            // Configure the relationship between Novel and Chapter
            // When Novel is deleted, all related Chapters are also deleted (cascade delete)
            modelBuilder.Entity<Chapter>()
                .HasOne(c => c.Novel)
                .WithMany(n => n.Chapters)
                .HasForeignKey(c => c.NovelId)
                .OnDelete(DeleteBehavior.Cascade);

            // Configure UserBookmark relationships - UPDATED
            modelBuilder.Entity<UserBookmark>()
                .HasOne(ub => ub.User)
                .WithMany(u => u.Bookmarks)
                .HasForeignKey(ub => ub.UserId)
                .OnDelete(DeleteBehavior.Restrict);  // Changed to Restrict: User deletion won't affect bookmarks

            modelBuilder.Entity<UserBookmark>()
                .HasOne(ub => ub.Novel)
                .WithMany(n => n.UserBookmarks)
                .HasForeignKey(ub => ub.NovelId)
                .OnDelete(DeleteBehavior.Cascade);  // Changed to Cascade: Novel deletion will delete bookmarks

            // Configure relationships for UserReadingHistory - UPDATED
            modelBuilder.Entity<UserReadingHistory>()
                .HasOne(urh => urh.User)
                .WithMany(u => u.ReadingHistory)
                .HasForeignKey(urh => urh.UserId)
                .OnDelete(DeleteBehavior.Restrict);  // Changed to Restrict: User deletion won't affect reading history

            modelBuilder.Entity<UserReadingHistory>()
                .HasOne(urh => urh.Novel)
                .WithMany(n => n.UserReadingHistories)
                .HasForeignKey(urh => urh.NovelId)
                .OnDelete(DeleteBehavior.Cascade);  // Changed to Cascade: Novel deletion will delete reading history

            modelBuilder.Entity<UserReadingHistory>()
                .HasOne(urh => urh.Chapter)
                .WithMany(c => c.UserReadingHistories)
                .HasForeignKey(urh => urh.ChapterId)
                .OnDelete(DeleteBehavior.Restrict);  // Keep as Restrict: Chapter deletion won't affect reading history

            // Configure composite key for LightNovelGenres (many-to-many with Genre)
            modelBuilder.Entity<LightNovelGenres>()
                .HasKey(lng => new { lng.NovelId, lng.GenreId });

            // Relationship from LightNovelGenres to Novel:
            modelBuilder.Entity<LightNovelGenres>()
                .HasOne(lng => lng.Novel)
                .WithMany(n => n.LightNovelGenres)
                .HasForeignKey(lng => lng.NovelId)
                .OnDelete(DeleteBehavior.Restrict);

            // Relationship from LightNovelGenres to Genre - UPDATED:
            modelBuilder.Entity<LightNovelGenres>()
                .HasOne(lng => lng.Genre)
                .WithMany(g => g.LightNovelGenres)
                .HasForeignKey(lng => lng.GenreId)
                .OnDelete(DeleteBehavior.Cascade);  // Changed to Cascade: Genre deletion will delete LightNovelGenres

            // Relationship: Chapter comments - UPDATED
            modelBuilder.Entity<ChapterComment>()
                .HasOne(c => c.User)
                .WithMany(u => u.Comments)
                .HasForeignKey(c => c.UserId)
                .OnDelete(DeleteBehavior.Restrict);  // Keep comments when user is deleted

            modelBuilder.Entity<ChapterComment>()
                .HasOne(c => c.Chapter)
                .WithMany(ch => ch.Comments)
                .HasForeignKey(c => c.ChapterId)
                .OnDelete(DeleteBehavior.Cascade);  // Delete comments when chapter is deleted

            // Novel comments - UPDATED
            modelBuilder.Entity<NovelComment>()
                .HasOne(nc => nc.User)
                .WithMany(u => u.NovelComments)
                .HasForeignKey(nc => nc.UserId)
                .OnDelete(DeleteBehavior.Restrict);  // Keep comments when user is deleted

            modelBuilder.Entity<NovelComment>()
                .HasOne(nc => nc.Novel)
                .WithMany(n => n.NovelComments)
                .HasForeignKey(nc => nc.NovelId)
                .OnDelete(DeleteBehavior.Cascade);  // Delete comments when novel is deleted

            // Novel reviews - NEW configuration
            modelBuilder.Entity<NovelReview>()
                .HasOne(nr => nr.User)
                .WithMany(u => u.NovelReviews)  // Add this property to ApplicationUser model
                .HasForeignKey(nr => nr.UserId)
                .OnDelete(DeleteBehavior.Restrict);  // Keep reviews when user is deleted

            modelBuilder.Entity<NovelReview>()
                .HasOne(nr => nr.Novel)
                .WithMany(n => n.NovelReviews)  // Add this property to Novel model
                .HasForeignKey(nr => nr.NovelId)
                .OnDelete(DeleteBehavior.Cascade);  // Delete reviews when novel is deleted
                                                    // Configure UserWallet relationships
            modelBuilder.Entity<UserWallet>()
                .HasOne(uw => uw.User)
                .WithOne() // Assuming a user has only one wallet
                .HasForeignKey<UserWallet>(uw => uw.UserId)
                .OnDelete(DeleteBehavior.Cascade); // When user is deleted, delete their wallet

            // Configure CoinTransaction relationships
            modelBuilder.Entity<CoinTransaction>()
                .HasOne(ct => ct.Wallet)
                .WithMany(w => w.Transactions)
                .HasForeignKey(ct => ct.WalletId)
                .OnDelete(DeleteBehavior.Cascade); // When wallet is deleted, delete all related transactions

            // Configure NovelPurchase relationships
            // Since you didn't provide the NovelPurchase model, I'll use a standard approach based on typical relationships
            modelBuilder.Entity<NovelPurchase>()
                .HasOne(np => np.User)
                .WithMany() // Add corresponding navigation property in ApplicationUser if needed
                .HasForeignKey(np => np.UserId)
                .OnDelete(DeleteBehavior.Restrict); // Keep purchase records even if user is deleted

            modelBuilder.Entity<NovelPurchase>()
                .HasOne(np => np.Novel)
                .WithMany() // Add corresponding navigation property in Novel if needed
                .HasForeignKey(np => np.NovelId)
                .OnDelete(DeleteBehavior.Restrict); // Keep purchase records even if novel is deleted
            // Configure Identity keys for logins, roles, and tokens
            modelBuilder.Entity<IdentityUserLogin<string>>()
                .HasKey(login => new { login.LoginProvider, login.ProviderKey });

            modelBuilder.Entity<IdentityUserRole<string>>()
                .HasKey(role => new { role.UserId, role.RoleId });

            modelBuilder.Entity<IdentityUserToken<string>>()
                .HasKey(token => new { token.UserId, token.LoginProvider, token.Name });
        }
    }
}