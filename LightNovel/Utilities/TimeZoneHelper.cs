using System;

namespace LightNovel.Utilities
{
    public static class TimeZoneHelper
    {
        private static readonly TimeZoneInfo VietnamTimeZone;

        static TimeZoneHelper()
        {
            try
            {
                // Try to get Vietnam timezone by ID (works on Windows)
                VietnamTimeZone = TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
            }
            catch
            {
                try
                {
                    // Try Linux/Unix timezone ID
                    VietnamTimeZone = TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh");
                }
                catch
                {
                    // Fallback: Create custom timezone with +7 hours offset
                    VietnamTimeZone = TimeZoneInfo.CreateCustomTimeZone(
                        "Vietnam_Standard_Time",
                        new TimeSpan(7, 0, 0),
                        "Vietnam Standard Time",
                        "Vietnam Standard Time");
                }
            }
        }

        public static DateTime GetVietnamTime(DateTime utcTime)
        {
            return TimeZoneInfo.ConvertTimeFromUtc(utcTime, VietnamTimeZone);
        }

        public static DateTime GetVietnamTimeNow()
        {
            return GetVietnamTime(DateTime.UtcNow);
        }

        public static DateTime ConvertToUtc(DateTime vietnamTime)
        {
            return TimeZoneInfo.ConvertTimeToUtc(vietnamTime, VietnamTimeZone);
        }
    }
}