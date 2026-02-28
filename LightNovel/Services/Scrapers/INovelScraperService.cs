using LightNovel.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace LightNovel.Services.Scrapers
{
    // Container to hold Novel Info + List of Genres
    public class ScrapeResult
    {
        public Novel Novel { get; set; }
        public List<string> Genres { get; set; } = new List<string>();
    }

    public interface INovelScraperService
    {
        bool CanScrape(string url);

        // Changed return type to ScrapeResult
        Task<ScrapeResult> ScrapeNovelInfoAsync(string url);

        // Changed return type to ScrapeResult
        Task<ScrapeResult> ScrapeNovelAsync(string url, int chaptersToScrape = 3);

        Task<List<Chapter>> ScrapeChaptersFromNovelPageAsync(string novelUrl, int startChapterNumber, int count);
        Task<List<Chapter>> ScrapeNextChaptersAsync(string lastChapterUrl, int count, int startChapterNumber);

        Task<List<Chapter>> ScrapeChaptersFromAsync(string startUrl, int count, int startChapterNumber);
        Task<string> ScrapeChapterContentAsync(string chapterUrl);

        // Batch filler for deep scraping
        Task FillChaptersContentAsync(List<Chapter> chapters);
    }
}