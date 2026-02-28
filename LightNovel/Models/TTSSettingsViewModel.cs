using Microsoft.AspNetCore.Http;

namespace LightNovel.Models
{
    public class TTSSettingsViewModel
    {
        public float EmoAlpha { get; set; } = 1.0f;
        public string VoiceStyle { get; set; } = "Neutral";
        public IFormFile? SpeakerPromptFile { get; set; }
        public string? CurrentSpeakerPromptPath { get; set; }

        // Advanced IndexTTS Settings
        public string EmoControlMethod { get; set; } = "Same as the voice reference"; // "Same as the voice reference", "Use emotion reference audio", "Use emotion vectors"
        
        public IFormFile? EmotionReferenceFile { get; set; }
        public string? CurrentEmotionReferencePath { get; set; }

        public float EmoWeight { get; set; } = 0.65f;
        public string? EmoText { get; set; }
        public bool EmoRandom { get; set; } = false;

        // Emotion Vectors (Vec1 - Vec8)
        public float Vec1 { get; set; } = 0.0f;
        public float Vec2 { get; set; } = 0.0f;
        public float Vec3 { get; set; } = 0.0f;
        public float Vec4 { get; set; } = 0.0f;
        public float Vec5 { get; set; } = 0.0f;
        public float Vec6 { get; set; } = 0.0f;
        public float Vec7 { get; set; } = 0.0f;
        public float Vec8 { get; set; } = 0.0f;
        
        // Advanced Generation Params
        public float Temperature { get; set; } = 0.8f;
        public float TopP { get; set; } = 0.8f;
        public int TopK { get; set; } = 30;
        public int MaxMelTokens { get; set; } = 1500;
        public float Speed { get; set; } = 1.0f;
        public float LengthPenalty { get; set; } = 0.0f;
        public int NumBeams { get; set; } = 1;
        public float RepetitionPenalty { get; set; } = 10.0f;
    }

    public class GenerateAudioRequest
    {
        public string Text { get; set; } = string.Empty;
    }
}
