using System.Collections.Generic;
using System.Linq;

namespace LightNovel.Services.Scrapers
{
    public class ScraperFactory
    {
        private readonly IEnumerable<INovelScraperService> _scrapers;

        public ScraperFactory(IEnumerable<INovelScraperService> scrapers)
        {
            _scrapers = scrapers;
        }

        public INovelScraperService GetScraper(string url)
        {
            return _scrapers.FirstOrDefault(s => s.CanScrape(url));
        }
    }
}
