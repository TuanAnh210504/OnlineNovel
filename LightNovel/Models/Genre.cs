using System.ComponentModel.DataAnnotations;

namespace LightNovel.Models
{
    public class Genre
    {
        [Key]
        public int Id { get; set; }

        [Required, StringLength(100)]
        public string Name { get; set; } // Tên thể loại

        public virtual ICollection<LightNovelGenres> LightNovelGenres { get; set; } = new List<LightNovelGenres>();
 
    }

    // Bảng trung gian để kết nối LightNovel với Genre (N-N)
    public class LightNovelGenres
    {
        public int NovelId { get; set; }
        public virtual Novel Novel { get; set; }

        public int GenreId { get; set; }
        public virtual Genre Genre { get; set; }

    }

}
