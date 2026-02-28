using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using LightNovel.Models;
using System.Threading.Tasks;
using System.Linq;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using LightNovel.Services.Scrapers;

namespace LightNovel.Areas.Admin.Controllers.Api
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class ScrapeApiController : ControllerBase
    {
        private readonly INovelScraperService _scraperService; // Using Interface
        private readonly ApplicationDbContext _context;

        public ScrapeApiController(INovelScraperService scraperService, ApplicationDbContext context)
        {
            _scraperService = scraperService;
            _context = context;
        }

        public class ScrapeRequest
        {
            public string Url { get; set; }
            public int Limit { get; set; } = 5;
        }

        [HttpPost("scrape-novel")]
        public async Task<IActionResult> ScrapeNovel([FromBody] ScrapeRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Url)) return BadRequest(new { success = false, message = "Please enter a valid URL." });

            try
            {
                // 1. Scrape Info
                var result = await _scraperService.ScrapeNovelInfoAsync(request.Url);
                if (result?.Novel == null || string.IsNullOrEmpty(result.Novel.Title))
                    return BadRequest(new { success = false, message = "Failed to scrape novel info." });

                var info = result.Novel;
                var existingNovel = await _context.Novels
                    .Include(n => n.Chapters)
                    .FirstOrDefaultAsync(n => n.Title == info.Title);

                if (existingNovel != null)
                {
                    // Existing: Add Chapters
                    int startChapter = existingNovel.Chapters.Count + 1;
                    var newChapters = await _scraperService.ScrapeChaptersFromNovelPageAsync(request.Url, startChapter, request.Limit);

                    if (newChapters.Any())
                    {
                        foreach (var ch in newChapters) { ch.NovelId = existingNovel.Id; _context.Chapters.Add(ch); }
                        await _context.SaveChangesAsync();
                        return Ok(new { success = true, message = $"Updated '{existingNovel.Title}'. Added {newChapters.Count} new chapters." });
                    }
                    return Ok(new { success = true, message = $"Novel '{existingNovel.Title}' is up to date." });
                }
                else
                {
                    // New: Scrape All + Genres
                    var fullResult = await _scraperService.ScrapeNovelAsync(request.Url, request.Limit);
                    var novel = fullResult.Novel;
                    var genres = fullResult.Genres;

                    novel.ReleaseDate = DateTime.Now;
                    novel.Views = 0;
                    novel.AverageRating = 0;
                    _context.Novels.Add(novel);
                    await _context.SaveChangesAsync();

                    // Add Genres
                    if (genres != null)
                    {
                        foreach (var gName in genres)
                        {
                            var dbGenre = await _context.Genres.FirstOrDefaultAsync(g => g.Name == gName);
                            if (dbGenre == null)
                            {
                                dbGenre = new Genre { Name = gName };
                                _context.Genres.Add(dbGenre);
                                await _context.SaveChangesAsync();
                            }
                            _context.LightNovelGenres.Add(new LightNovelGenres { NovelId = novel.Id, GenreId = dbGenre.Id });
                        }
                        await _context.SaveChangesAsync();
                    }

                    return Ok(new { success = true, message = $"Created novel '{novel.Title}' with {novel.Chapters.Count} chapters and {genres?.Count} genres." });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { success = false, message = $"Error: {ex.Message}" });
            }
        }
    }
}