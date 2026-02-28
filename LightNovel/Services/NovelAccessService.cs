using LightNovel.Models;
using Microsoft.EntityFrameworkCore;
using System;
using System.Threading.Tasks;

namespace LightNovel.Services
{
    public class NovelAccessService
    {
        private readonly ApplicationDbContext _context;

        public NovelAccessService(ApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<bool> HasAccess(string userId, int novelId)
        {
            if (string.IsNullOrEmpty(userId))
                return false;

            // Check if user has an active purchase for this novel
            return await _context.NovelPurchases
                .AnyAsync(p => p.UserId == userId && p.NovelId == novelId && p.ExpiryDate > DateTime.UtcNow);
        }

        public async Task<TimeSpan> GetRemainingTime(string userId, int novelId)
        {
            if (string.IsNullOrEmpty(userId))
                return TimeSpan.Zero;

            var purchase = await _context.NovelPurchases
                .Where(p => p.UserId == userId && p.NovelId == novelId && p.ExpiryDate > DateTime.UtcNow)
                .OrderByDescending(p => p.ExpiryDate)
                .FirstOrDefaultAsync();

            if (purchase == null)
                return TimeSpan.Zero;

            return purchase.ExpiryDate - DateTime.UtcNow;
        }

        public async Task<int> GetUserCoins(string userId)
        {
            if (string.IsNullOrEmpty(userId))
                return 0;

            var wallet = await _context.UserWallets
                .FirstOrDefaultAsync(w => w.UserId == userId);

            return wallet?.NovelCoins ?? 0;
        }
    }
}