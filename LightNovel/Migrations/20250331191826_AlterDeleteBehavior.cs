using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class AlterDeleteBehavior : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories");

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres",
                column: "GenreId",
                principalTable: "Genres",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories");

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres",
                column: "GenreId",
                principalTable: "Genres",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
