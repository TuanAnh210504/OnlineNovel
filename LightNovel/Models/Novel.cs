using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace LightNovel.Models
{
    public class Novel
    {
        [Key]
        public int Id { get; set; }

        [Required, StringLength(200)]
        public string Title { get; set; }  // Tên tiểu thuyết
        public string? CoverImage { get; set; } // Ảnh bìa   

        [Required, DataType(DataType.MultilineText)]
        public string Description { get; set; } // Mô tả

        public DateTime ReleaseDate { get; set; } = DateTime.Now; // Ngày phát hành

        public int Views { get; set; } = 0; // Số lượt xem

        [Range(0, 5)]
        public double AverageRating { get; set; } = 0; // Đánh giá trung bình (0 - 5)

        [Required, StringLength(100)]
        public string AuthorName { get; set; } // Tên tác giả (Thay thế bảng Author)
        [NotMapped]
        public int[] SelectedGenres { get; set; } = Array.Empty<int>();

        // Liên kết danh sách chương
        public virtual ICollection<Chapter> Chapters { get; set; } = new List<Chapter>();

        // Liên kết danh sách thể loại (Nhiều - Nhiều)
        public virtual ICollection<LightNovelGenres> LightNovelGenres { get; set; } = new List<LightNovelGenres>();

        // Thêm navigation property cho lịch sử đọc của người dùng
        public virtual ICollection<UserReadingHistory> UserReadingHistories { get; set; } = new List<UserReadingHistory>();
        public virtual ICollection<NovelReview> NovelReviews { get; set; } = new List<NovelReview>();
        public virtual ICollection<NovelComment> NovelComments { get; set; } = new List<NovelComment>();
        public virtual ICollection<UserBookmark> UserBookmarks { get; set; } = new List<UserBookmark>();
    }
}
