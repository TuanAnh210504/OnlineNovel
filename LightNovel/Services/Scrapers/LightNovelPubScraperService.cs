using LightNovel.Models;
using LightNovel.Services.Scrapers;
using PuppeteerSharp;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

public class LightNovelPubScraperService : INovelScraperService
{
    private const string BaseUrl = "https://lightnovelpub.org";

    public LightNovelPubScraperService() { }

    public bool CanScrape(string url) => url.Contains("lightnovelpub.org");

    // --- 1. Scrape Info + Genres (New Logic) ---
    public async Task<ScrapeResult> ScrapeNovelInfoAsync(string url)
    {
        var novel = new Novel
        {
            Title = "Unknown Title",
            AuthorName = "Unknown Author",
            CoverImage = "no-cover.jpg",
            Description = "No description available",
            Chapters = new List<Chapter>()
        };
        var genreList = new List<string>();

        // Launch Browser
        await using var browser = await LaunchBrowserAsync();
        using var page = await browser.NewPageAsync();
        await page.SetUserAgentAsync("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");

        await page.GoToAsync(url, new NavigationOptions { WaitUntil = new[] { WaitUntilNavigation.Networkidle2 }, Timeout = 60000 });
        await AutoScroll(page); // Use old AutoScroll
        await Task.Delay(800);

        // --- Basic Info (Old Logic) ---
        novel.Title = await SafeEvaluate(page, "document.querySelector('h1.novel-title')?.innerText.trim()", novel.Title);
        var author = await SafeEvaluate(page, "document.querySelector('.novel-author')?.innerText.trim()", "");
        if (!string.IsNullOrWhiteSpace(author) && author.StartsWith("Author:", StringComparison.OrdinalIgnoreCase))
            author = author.Replace("Author:", "", StringComparison.OrdinalIgnoreCase).Trim();
        novel.AuthorName = string.IsNullOrWhiteSpace(author) ? novel.AuthorName : author;

        var cover = await SafeEvaluate(page, "document.querySelector('.novel-cover-container img')?.getAttribute('src')", "");
        if (!string.IsNullOrWhiteSpace(cover)) novel.CoverImage = NormalizeUrl(cover);

        var description = await SafeEvaluate(page, "document.querySelector('.summary-content')?.innerText.trim()", "");
        novel.Description = string.IsNullOrWhiteSpace(description) ? novel.Description : description;

        // --- Genre & Status (New Feature) ---
        var statusText = await SafeEvaluate(page, "document.querySelector('.status-badge')?.innerText.trim()", "");
        if (!string.IsNullOrEmpty(statusText))
        {
            if (statusText.Equals("Ongoing", StringComparison.OrdinalIgnoreCase)) genreList.Add("On-Going");
            else if (statusText.Equals("Completed", StringComparison.OrdinalIgnoreCase)) genreList.Add("Completed");
            else genreList.Add(CultureInfo.CurrentCulture.TextInfo.ToTitleCase(statusText.ToLower()));
        }

        var scrapedGenres = await page.EvaluateFunctionAsync<List<string>>(@"() => {
            const tags = document.querySelectorAll('.genre-tags .genre-tag');
            return Array.from(tags).map(t => t.innerText.trim());
        }");

        if (scrapedGenres != null)
        {
            foreach (var g in scrapedGenres) genreList.Add(CultureInfo.CurrentCulture.TextInfo.ToTitleCase(g.ToLower()));
        }

        return new ScrapeResult { Novel = novel, Genres = genreList.Distinct().ToList() };
    }

    // --- 2. Scrape Novel (Entry Point) ---
    public async Task<ScrapeResult> ScrapeNovelAsync(string url, int chaptersToScrape = 3)
    {
        var result = await ScrapeNovelInfoAsync(url);
        var novel = result.Novel;

        await using var browser = await LaunchBrowserAsync();
        using var page = await browser.NewPageAsync();
        await page.GoToAsync(url, new NavigationOptions { WaitUntil = new[] { WaitUntilNavigation.Networkidle2 }, Timeout = 180000 });

        // Get First URL
        var firstUrl = await SafeEvaluate(page, "document.querySelector('.btn-read-now')?.href", "");

        if (!string.IsNullOrWhiteSpace(firstUrl))
        {
            // Use Math Logic + Old Extraction
            novel.Chapters = await ScrapeChaptersFromAsync(NormalizeUrl(firstUrl), chaptersToScrape, 1);
        }

        return result;
    }

    // --- 3. The Hybrid Scraper Loop ---
    public async Task<List<Chapter>> ScrapeChaptersFromAsync(string startUrl, int count, int startChapterNumber)
    {
        var chapters = new List<Chapter>();
        string currentUrl = startUrl;

        // 1. Math Logic for URLs (Fast)
        var match = Regex.Match(startUrl, @"(.*chapter[-/])(\d+)(/?.*)");
        string urlPrefix = "", urlSuffix = "";
        if (match.Success) { urlPrefix = match.Groups[1].Value; urlSuffix = match.Groups[3].Value; }
        else { urlPrefix = Regex.Replace(startUrl, @"\d+/?$", ""); urlSuffix = "/"; }

        // 2. Single Browser (Optimized Storage)
        await using var browser = await LaunchBrowserAsync();
        using var page = await browser.NewPageAsync();
        await page.SetUserAgentAsync("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");

        for (int i = 0; i < count; i++)
        {
            int currentNum = startChapterNumber + i;
            currentUrl = $"{urlPrefix}{currentNum}{urlSuffix}";

            try
            {
                await page.GoToAsync(currentUrl, new NavigationOptions { WaitUntil = new[] { WaitUntilNavigation.Networkidle2 }, Timeout = 180000 });

                // Handle "Read Now" button if we land on an intermediate page
                var readNowBtn = await page.QuerySelectorAsync(".btn-read-now");
                if (readNowBtn != null) { await readNowBtn.ClickAsync(); await Task.Delay(2000); }

                // --- KEY FIX: RELOAD 1st Chapter ---
                // This bypasses the anti-bot protection that returns empty content
                if (i == 0)
                {
                    await Task.Delay(1500);
                    await page.ReloadAsync(new NavigationOptions { WaitUntil = new[] { WaitUntilNavigation.Networkidle2 } });
                }

                await AutoScroll(page); // Old Scrolling Logic
                await Task.Delay(600);

                // --- 3. Old Content Extraction Logic (HtmlAgilityPack) ---
                string content = await ExtractContentUsingOldLogic(page);

                // Validation
                if (string.IsNullOrWhiteSpace(content) || content.Length < 50 || content.Contains("Reviews from"))
                {
                    // Retry once with reload
                    await page.ReloadAsync();
                    await AutoScroll(page);
                    content = await ExtractContentUsingOldLogic(page);
                }

                chapters.Add(new Chapter
                {
                    ChapterNumber = currentNum,
                    Title = $"Chapter {currentNum}",
                    Content = content,
                    ReleaseDate = DateTime.Now
                });

                await Task.Delay(1000);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error scraping ch {currentNum}: {ex.Message}");
            }
        }
        return chapters;
    }

    // --- 4. The OLD Extraction Logic (Using HtmlAgilityPack) ---
    private async Task<string> ExtractContentUsingOldLogic(IPage page)
    {
        try
        {
            var waited = await SafeWaitForSelector(page, ".chapter-container, .chapter-content, article, #chapter-content", 30000);
            if (!waited) return "Content not found (timeout)";

            var html = await page.GetContentAsync();
            var doc = new HtmlAgilityPack.HtmlDocument();
            doc.LoadHtml(html);

            var contentNode = doc.DocumentNode.SelectSingleNode("//div[contains(@class,'chapter-container')]") ??
                              doc.DocumentNode.SelectSingleNode("//div[contains(@class,'chapter-content')]") ??
                              doc.DocumentNode.SelectSingleNode("//article") ??
                              doc.DocumentNode.SelectSingleNode("//div[@id='chapter-content']");

            if (contentNode != null)
            {
                contentNode.Descendants("script").ToList().ForEach(n => n.Remove());
                contentNode.Descendants("style").ToList().ForEach(n => n.Remove());
                contentNode.Descendants("div").Where(d => d.HasClass("ads") || d.Id.Contains("ad")).ToList().ForEach(n => n.Remove());
                contentNode.Descendants("p").Where(p => p.InnerText.Contains("LightNovelPub")).ToList().ForEach(n => n.Remove());

                var paragraphs = contentNode.SelectNodes(".//p");
                if (paragraphs != null && paragraphs.Count > 0)
                {
                    return string.Join("\n\n", paragraphs.Select(p => p.InnerText.Trim()).Where(t => !string.IsNullOrEmpty(t)));
                }
                return contentNode.InnerText.Trim();
            }
            return "Content node not found";
        }
        catch (Exception ex)
        {
            return $"Error extracting content: {ex.Message}";
        }
    }

    // --- Helpers ---
    private async Task AutoScroll(IPage page)
    {
        await page.EvaluateFunctionAsync(@"async () => {
            await new Promise((resolve) => {
                var totalHeight = 0;
                var distance = 300;
                var timer = setInterval(() => {
                    var scrollHeight = document.body.scrollHeight;
                    window.scrollBy(0, distance);
                    totalHeight += distance;
                    if (totalHeight >= scrollHeight) {
                        clearInterval(timer);
                        resolve();
                    }
                }, 120);
            });
        }");
    }

    public async Task FillChaptersContentAsync(List<Chapter> chapters)
    {
        int batchSize = 50;
        var browserFetcher = new BrowserFetcher();
        await browserFetcher.DownloadAsync();

        for (int i = 0; i < chapters.Count; i += batchSize)
        {
            var currentBatch = chapters.Skip(i).Take(batchSize).ToList();
            await using var browser = await LaunchBrowserAsync();
            var page = await browser.NewPageAsync();
            await page.SetUserAgentAsync("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");

            bool firstInBatch = true;

            foreach (var chapter in currentBatch)
            {
                if (string.IsNullOrEmpty(chapter.Content) || !chapter.Content.StartsWith("http")) continue;
                try
                {
                    await page.GoToAsync(chapter.Content, new NavigationOptions { WaitUntil = new[] { WaitUntilNavigation.Networkidle2 }, Timeout = 45000 });

                    if (firstInBatch)
                    {
                        await Task.Delay(1500);
                        await page.ReloadAsync();
                        firstInBatch = false;
                    }

                    await AutoScroll(page);
                    chapter.Content = await ExtractContentUsingOldLogic(page);
                    await Task.Delay(500);
                }
                catch { }
            }
            await browser.CloseAsync();
        }
    }

    private async Task<IBrowser> LaunchBrowserAsync()
    {
        var browserFetcher = new BrowserFetcher();
        await browserFetcher.DownloadAsync();
        return await Puppeteer.LaunchAsync(new LaunchOptions
        {
            Headless = true,
            Args = new[] { "--no-sandbox", "--disable-setuid-sandbox", "--disable-blink-features=AutomationControlled", "--disk-cache-size=0" },
            DefaultViewport = null
        });
    }

    public async Task<List<Chapter>> ScrapeChaptersFromNovelPageAsync(string novelUrl, int startChapterNumber, int count)
    {
        string baseUrl = novelUrl.TrimEnd('/');
        string startUrl = $"{baseUrl}/chapter/{startChapterNumber}/";
        return await ScrapeChaptersFromAsync(startUrl, count, startChapterNumber);
    }
    public async Task<List<Chapter>> ScrapeNextChaptersAsync(string lastChapterUrl, int count, int startChapterNumber) => await ScrapeChaptersFromAsync(lastChapterUrl, count, startChapterNumber);
    public async Task<string> ScrapeChapterContentAsync(string chapterUrl) { var list = new List<Chapter> { new Chapter { Content = chapterUrl } }; await FillChaptersContentAsync(list); return list[0].Content; }
    private static async Task<T> SafeEvaluate<T>(IPage page, string script, T fallback) { try { return await page.EvaluateExpressionAsync<T>(script) ?? fallback; } catch { return fallback; } }
    private static async Task<bool> SafeWaitForSelector(IPage page, string selector, int timeoutMs) { try { await page.WaitForSelectorAsync(selector, new WaitForSelectorOptions { Timeout = timeoutMs }); return true; } catch { return false; } }
    private static string NormalizeUrl(string raw) { if (string.IsNullOrWhiteSpace(raw)) return ""; if (raw.StartsWith("//")) return "https:" + raw; if (raw.StartsWith("/")) return BaseUrl + raw; return raw; }
}