using LightNovel.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.IO;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace LightNovel.Controllers.api
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class UserAPIController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _environment;

        public UserAPIController(UserManager<ApplicationUser> userManager, ApplicationDbContext context, IWebHostEnvironment environment)
        {
            _userManager = userManager;
            _context = context;
            _environment = environment;
        }

        [HttpGet("profile")]
        public async Task<IActionResult> GetProfile()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null) return NotFound();
            return Ok(new
            {
                user.UserName,
                user.Email,
                user.DisplayName,
                user.About,
                user.Registered,
                user.LastActivity,
                ProfileImage = user.ProfileImage ?? "/images/defaultprofile.png"
            });
        }

        [HttpPost("profile")]
        public async Task<IActionResult> UpdateProfile([FromForm] UpdateProfileViewModel model)
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null) return NotFound(new { success = false, message = "User not found" });

            if (!ModelState.IsValid)
            {
                var errors = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
                    .ToList();
                return BadRequest(new { success = false, errors = errors });
            }

            // Handle profile image update
            if (model.ProfileImage != null && model.ProfileImage.Length > 0)
            {
                // Create directory if it doesn't exist
                var uploadsFolder = Path.Combine(_environment.WebRootPath, "images", "profiles");
                if (!Directory.Exists(uploadsFolder))
                {
                    Directory.CreateDirectory(uploadsFolder);
                }

                // Remove old profile image if exists
                if (!string.IsNullOrEmpty(user.ProfileImage) && 
                    !user.ProfileImage.Contains("defaultprofile") && 
                    System.IO.File.Exists(Path.Combine(_environment.WebRootPath, user.ProfileImage.TrimStart('/'))))
                {
                    System.IO.File.Delete(Path.Combine(_environment.WebRootPath, user.ProfileImage.TrimStart('/')));
                }

                // Save new image
                var uniqueFileName = Guid.NewGuid().ToString() + "_" + Path.GetFileName(model.ProfileImage.FileName);
                var filePath = Path.Combine(uploadsFolder, uniqueFileName);
                using (var stream = new FileStream(filePath, FileMode.Create))
                {
                    await model.ProfileImage.CopyToAsync(stream);
                }
                user.ProfileImage = "/images/profiles/" + uniqueFileName;
            }
            else if (!string.IsNullOrEmpty(model.CurrentProfileImage))
            {
                // Keep current image if no new one was uploaded
                user.ProfileImage = model.CurrentProfileImage;
            }

            // Update user properties
            user.DisplayName = model.DisplayName;
            user.About = model.About;
            
            // Don't update username as it's a key identifier
            // user.UserName = model.UserName;

            var result = await _userManager.UpdateAsync(user);
            if (result.Succeeded)
            {
                return Ok(new { 
                    success = true, 
                    message = "Profile updated successfully",
                    user = new {
                        user.UserName,
                        user.Email,
                        user.DisplayName,
                        user.About,
                        ProfileImage = user.ProfileImage ?? "/images/defaultprofile.png"
                    }
                });
            }

            return BadRequest(new { 
                success = false, 
                errors = result.Errors.Select(e => e.Description).ToList() 
            });
        }

        [HttpGet("history")]
        public async Task<IActionResult> GetHistory(int page = 1)
        {
            var userId = _userManager.GetUserId(User);
            int pageSize = 10;
            var historyEntries = await _context.UserReadingHistories
                .Include(h => h.Novel)
                .Include(h => h.Chapter)
                .Where(h => h.UserId == userId)
                .OrderByDescending(h => h.LastRead)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(h => new {
                    h.Id,
                    h.NovelId,
                    NovelTitle = h.Novel.Title,
                    CoverImage = h.Novel.CoverImage,
                    h.ChapterId,
                    ChapterTitle = h.Chapter.Title,
                    h.LastRead
                })
                .ToListAsync();
            var totalItems = await _context.UserReadingHistories.Where(h => h.UserId == userId).CountAsync();
            return Ok(new { CurrentPage = page, PageSize = pageSize, TotalItems = totalItems, Items = historyEntries });
        }

        [HttpGet("library")]
        public async Task<IActionResult> GetLibrary(int page = 1)
        {
            try
            {
                var userId = _userManager.GetUserId(User);
                if (string.IsNullOrEmpty(userId))
                {
                    return Ok(new { 
                        success = false, 
                        message = "User not authenticated",
                        currentPage = page,
                        pageSize = 10,
                        totalItems = 0,
                        items = new List<object>()
                    });
                }

                int pageSize = 10;
                if (page <= 0) page = 1;

                // Lấy thông tin bookmarks một cách an toàn
                List<object> bookmarkResults = new List<object>();
                int totalItems = 0;

                try
                {
                    // Đếm tổng số items trước
                    totalItems = await _context.UserBookmark
                        .Where(b => b.UserId == userId)
                        .CountAsync();

                    // Query bookmarks với xử lý lỗi
                    var bookmarks = await _context.UserBookmark
                        .Where(b => b.UserId == userId)
                        .OrderByDescending(b => b.AddedDate)
                        .Skip((page - 1) * pageSize)
                        .Take(pageSize)
                        .ToListAsync();

                    // Tạo kết quả với thông tin Novel
                    foreach (var bookmark in bookmarks)
                    {
                        try
                        {
                            var novel = await _context.Novels.FindAsync(bookmark.NovelId);
                            if (novel != null)
                            {
                                bookmarkResults.Add(new
                                {
                                    Id = bookmark.Id,
                                    NovelId = bookmark.NovelId,
                                    AddedDate = bookmark.AddedDate,
                                    novel = new
                                    {
                                        title = novel.Title ?? "Unknown Title",
                                        coverImage = novel.CoverImage ?? "/images/default-cover.jpg",
                                        authorName = novel.AuthorName ?? "Unknown Author"
                                    }
                                });
                            }
                            else
                            {
                                // Novel không tồn tại, thêm với thông tin mặc định
                                bookmarkResults.Add(new
                                {
                                    Id = bookmark.Id,
                                    NovelId = bookmark.NovelId,
                                    AddedDate = bookmark.AddedDate,
                                    novel = new
                                    {
                                        title = "Unknown Title",
                                        coverImage = "/images/default-cover.jpg",
                                        authorName = "Unknown Author"
                                    }
                                });
                            }
                        }   
                        catch (Exception ex)
                        {
                            // Log lỗi nhưng vẫn tiếp tục
                            Console.WriteLine($"Error processing bookmark ID {bookmark.Id}: {ex.Message}");
                        }
                    }
                }
                catch (Exception dbEx)
                {
                    // Log database exception
                    Console.WriteLine($"Database error: {dbEx.Message}");
                    // Return empty result with error info
                    return Ok(new
                    {
                        success = false,
                        message = "Error retrieving bookmarks",
                        currentPage = page,
                        pageSize = pageSize,
                        totalItems = 0,
                        items = new List<object>()
                    });
                }

                // Successfully return bookmarks
                return Ok(new
                {
                    success = true,
                    currentPage = page,
                    pageSize = pageSize,
                    totalItems = totalItems,
                    items = bookmarkResults
                });
            }
            catch (Exception ex)
            {
                // Return empty but valid JSON
                return Ok(new
                {
                    success = false,
                    message = $"Internal server error: {ex.Message}",
                    currentPage = page,
                    pageSize = 10,
                    totalItems = 0,
                    items = new List<object>()
                });
            }
        }

        [HttpGet("comments")]
        public async Task<IActionResult> GetComments(int novelPage = 1, int chapterPage = 1)
        {
            var userId = _userManager.GetUserId(User);
            int pageSize = 10;
            var novelComments = await _context.NovelComments
                .Include(c => c.Novel)
                .Where(c => c.UserId == userId)
                .OrderByDescending(c => c.CreatedAt)
                .Skip((novelPage - 1) * pageSize)
                .Take(pageSize)
                .Select(c => new {
                    c.Id,
                    c.Content,
                    c.CreatedAt,
                    c.NovelId,
                    NovelTitle = c.Novel.Title
                })
                .ToListAsync();
            var chapterComments = await _context.ChapterComments
                .Include(c => c.Chapter)
                .ThenInclude(ch => ch.Novel)
                .Where(c => c.UserId == userId)
                .OrderByDescending(c => c.CreatedAt)
                .Skip((chapterPage - 1) * pageSize)
                .Take(pageSize)
                .Select(c => new {
                    c.Id,
                    c.Content,
                    c.CreatedAt,
                    c.ChapterId,
                    ChapterTitle = c.Chapter.Title,
                    NovelId = c.Chapter.NovelId,
                    NovelTitle = c.Chapter.Novel.Title
                })
                .ToListAsync();
            var totalNovelComments = await _context.NovelComments.Where(c => c.UserId == userId).CountAsync();
            var totalChapterComments = await _context.ChapterComments.Where(c => c.UserId == userId).CountAsync();
            return Ok(new
            {
                NovelComments = new { CurrentPage = novelPage, PageSize = pageSize, TotalItems = totalNovelComments, Items = novelComments },
                ChapterComments = new { CurrentPage = chapterPage, PageSize = pageSize, TotalItems = totalChapterComments, Items = chapterComments }
            });
        }

        [HttpGet("reviews")]
        public async Task<IActionResult> GetReviews(int page = 1)
        {
            var userId = _userManager.GetUserId(User);
            int pageSize = 10;
            var reviews = await _context.NovelReviews
                .Include(r => r.Novel)
                .Where(r => r.UserId == userId)
                .OrderByDescending(r => r.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(r => new {
                    r.Id,
                    r.Content,
                    r.Rating,
                    r.CreatedAt,
                    r.NovelId,
                    NovelTitle = r.Novel.Title
                })
                .ToListAsync();
            var totalItems = await _context.NovelReviews.Where(r => r.UserId == userId).CountAsync();
            return Ok(new { CurrentPage = page, PageSize = pageSize, TotalItems = totalItems, Items = reviews });
        }

        [HttpPost("delete-account")]
        public async Task<IActionResult> DeleteAccount()
        {
            var user = await _userManager.GetUserAsync(User);
            if (user == null) return NotFound();
            var result = await _userManager.DeleteAsync(user);
            if (!result.Succeeded)
            {
                return BadRequest(result.Errors);
            }
            return Ok(new { success = true });
        }

        [HttpDelete("library/{id}")]
        public async Task<IActionResult> DeleteBookmark(int id)
        {
            try
            {
                var userId = _userManager.GetUserId(User);
                if (string.IsNullOrEmpty(userId))
                {
                    return Ok(new { success = false, message = "User not authenticated" });
                }

                var bookmark = await _context.UserBookmark.FirstOrDefaultAsync(b => b.Id == id && b.UserId == userId);
                if (bookmark == null)
                {
                    return Ok(new { success = false, message = "Bookmark not found" });
                }

                try
                {
                    _context.UserBookmark.Remove(bookmark);
                    await _context.SaveChangesAsync();
                    return Ok(new { success = true, message = "Bookmark removed successfully" });
                }
                catch (Exception dbEx)
                {
                    Console.WriteLine($"Error deleting bookmark: {dbEx.Message}");
                    return Ok(new { success = false, message = "Failed to delete bookmark from database" });
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"DeleteBookmark error: {ex.Message}");
                return Ok(new { success = false, message = "An error occurred while processing your request" });
            }
        }

        // --- TTS Settings & Generation ---
        private string GetSettingsFilePath(string userId)
        {
            var folder = Path.Combine(_environment.WebRootPath, "user_data", "tts_settings");
            if (!Directory.Exists(folder)) Directory.CreateDirectory(folder);
            return Path.Combine(folder, $"{userId}.json");
        }

        [HttpGet("tts-settings")]
        public async Task<IActionResult> GetTTSSettings()
        {
            var userId = _userManager.GetUserId(User);
            var filePath = GetSettingsFilePath(userId);
            
            if (System.IO.File.Exists(filePath))
            {
                var json = await System.IO.File.ReadAllTextAsync(filePath);
                var settings = System.Text.Json.JsonSerializer.Deserialize<TTSSettingsViewModel>(json);
                return Ok(settings);
            }

            return Ok(new TTSSettingsViewModel());
        }

        [HttpPost("tts-settings")]
        public async Task<IActionResult> SaveTTSSettings([FromForm] TTSSettingsViewModel model)
        {
            var userId = _userManager.GetUserId(User);
            var filePath = GetSettingsFilePath(userId);

            // Load existing to keep path if not updated
            TTSSettingsViewModel currentSettings = new TTSSettingsViewModel();
            if (System.IO.File.Exists(filePath))
            {
                var json = await System.IO.File.ReadAllTextAsync(filePath);
                currentSettings = System.Text.Json.JsonSerializer.Deserialize<TTSSettingsViewModel>(json) ?? new TTSSettingsViewModel();
            }

            // Update simple fields
            currentSettings.EmoAlpha = model.EmoAlpha;
            currentSettings.VoiceStyle = model.VoiceStyle;
            currentSettings.EmoControlMethod = model.EmoControlMethod;
            currentSettings.EmoWeight = model.EmoWeight;
            currentSettings.EmoText = model.EmoText;
            currentSettings.EmoRandom = model.EmoRandom;
            currentSettings.Vec1 = model.Vec1;
            currentSettings.Vec2 = model.Vec2;
            currentSettings.Vec3 = model.Vec3;
            currentSettings.Vec4 = model.Vec4;
            currentSettings.Vec5 = model.Vec5;
            currentSettings.Vec6 = model.Vec6;
            currentSettings.Vec7 = model.Vec7;
            currentSettings.Vec8 = model.Vec8;
            
            // Update Advanced Generation Params
            currentSettings.Temperature = model.Temperature;
            currentSettings.TopP = model.TopP;
            currentSettings.TopK = model.TopK;
            currentSettings.MaxMelTokens = model.MaxMelTokens;
            currentSettings.Speed = model.Speed;
            currentSettings.LengthPenalty = model.LengthPenalty;
            currentSettings.NumBeams = model.NumBeams;
            currentSettings.RepetitionPenalty = model.RepetitionPenalty;

            // Handle Speaker Prompt File
            if (model.SpeakerPromptFile != null && model.SpeakerPromptFile.Length > 0)
            {
                var uploadsFolder = Path.Combine(_environment.WebRootPath, "audio", "prompts");
                if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

                var uniqueFileName = $"{userId}_speaker_{Guid.NewGuid()}.wav";
                var audioPath = Path.Combine(uploadsFolder, uniqueFileName);
                
                using (var stream = new FileStream(audioPath, FileMode.Create))
                {
                    await model.SpeakerPromptFile.CopyToAsync(stream);
                }
                
                // Clean up old file if exists
                if (!string.IsNullOrEmpty(currentSettings.CurrentSpeakerPromptPath))
                {
                    var oldPath = Path.Combine(_environment.WebRootPath, currentSettings.CurrentSpeakerPromptPath.TrimStart('/'));
                    if (System.IO.File.Exists(oldPath)) System.IO.File.Delete(oldPath);
                }

                currentSettings.CurrentSpeakerPromptPath = $"/audio/prompts/{uniqueFileName}";
            }

            // Handle Emotion Reference File
            if (model.EmotionReferenceFile != null && model.EmotionReferenceFile.Length > 0)
            {
                var uploadsFolder = Path.Combine(_environment.WebRootPath, "audio", "emotions");
                if (!Directory.Exists(uploadsFolder)) Directory.CreateDirectory(uploadsFolder);

                var uniqueFileName = $"{userId}_emotion_{Guid.NewGuid()}.wav";
                var audioPath = Path.Combine(uploadsFolder, uniqueFileName);
                
                using (var stream = new FileStream(audioPath, FileMode.Create))
                {
                    await model.EmotionReferenceFile.CopyToAsync(stream);
                }
                
                // Clean up old file if exists
                if (!string.IsNullOrEmpty(currentSettings.CurrentEmotionReferencePath))
                {
                    var oldPath = Path.Combine(_environment.WebRootPath, currentSettings.CurrentEmotionReferencePath.TrimStart('/'));
                    if (System.IO.File.Exists(oldPath)) System.IO.File.Delete(oldPath);
                }

                currentSettings.CurrentEmotionReferencePath = $"/audio/emotions/{uniqueFileName}";
            }

            var newJson = System.Text.Json.JsonSerializer.Serialize(currentSettings);
            await System.IO.File.WriteAllTextAsync(filePath, newJson);

            return Ok(new { success = true });
        }

        [HttpPost("generate-audio")]
        public async Task<IActionResult> GenerateAudio([FromBody] GenerateAudioRequest request, CancellationToken cancellationToken)
        {
            var userId = _userManager.GetUserId(User);
            var settingsPath = GetSettingsFilePath(userId);
            
            TTSSettingsViewModel settings = new TTSSettingsViewModel();
            if (System.IO.File.Exists(settingsPath))
            {
                var json = await System.IO.File.ReadAllTextAsync(settingsPath);
                settings = System.Text.Json.JsonSerializer.Deserialize<TTSSettingsViewModel>(json) ?? new TTSSettingsViewModel();
            }

            // Call Python Microservice
            try 
            {
                using (var client = new System.Net.Http.HttpClient())
                {
                    client.Timeout = TimeSpan.FromMinutes(20);
                    // Assuming Python service runs on localhost:8000
                    var pythonServiceUrl = "http://127.0.0.1:8000/generate";
                    
                    var payload = new
                    {
                        text = request.Text,
                        style = settings.VoiceStyle,
                        alpha = settings.EmoAlpha,
                        // Pass absolute path to the audio file for the python service to read
                        ref_audio_path = !string.IsNullOrEmpty(settings.CurrentSpeakerPromptPath) 
                            ? Path.Combine(_environment.WebRootPath, settings.CurrentSpeakerPromptPath!.TrimStart('/')) 
                            : null,
                        
                        // Advanced Settings
                        emo_control_method = settings.EmoControlMethod,
                        emo_ref_path = !string.IsNullOrEmpty(settings.CurrentEmotionReferencePath)
                            ? Path.Combine(_environment.WebRootPath, settings.CurrentEmotionReferencePath!.TrimStart('/'))
                            : null,
                        emo_weight = settings.EmoWeight,
                        emo_text = settings.EmoText ?? "",
                        emo_random = settings.EmoRandom,
                        vec1 = settings.Vec1,
                        vec2 = settings.Vec2,
                        vec3 = settings.Vec3,
                        vec4 = settings.Vec4,
                        vec5 = settings.Vec5,
                        vec6 = settings.Vec6,
                        vec7 = settings.Vec7,
                        vec8 = settings.Vec8,
                        
                        // Generation Params
                        temperature = settings.Temperature,
                        top_p = settings.TopP,
                        top_k = settings.TopK,
                        max_mel_tokens = settings.MaxMelTokens,
                        speed = settings.Speed,
                        length_penalty = settings.LengthPenalty,
                        num_beams = settings.NumBeams,
                        repetition_penalty = settings.RepetitionPenalty
                    };

                    var response = await client.PostAsJsonAsync(pythonServiceUrl, payload, cancellationToken);

                    if (response.IsSuccessStatusCode)
                    {
                        var audioStream = await response.Content.ReadAsStreamAsync();
                        return File(audioStream, "audio/wav");
                    }
                    else
                    {
                        var error = await response.Content.ReadAsStringAsync();
                        return BadRequest(new { message = $"Python Service Error: {error}" });
                    }
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Failed to connect to TTS Engine: {ex.Message}" });
            }
        }
    }
}