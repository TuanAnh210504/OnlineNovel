using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class UpdateDeleteBehaviorOfGenre : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_LightNovels_LightNovelId",
                table: "Chapters");

            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_LightNovels_LightNovelId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_LightNovels_LightNovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_LightNovels_LightNovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropTable(
                name: "LightNovels");

            migrationBuilder.DropIndex(
                name: "IX_UserReadingHistories_LightNovelId",
                table: "UserReadingHistories");

            migrationBuilder.RenameColumn(
                name: "LightNovelId",
                table: "LightNovelGenres",
                newName: "NovelId");

            migrationBuilder.AddColumn<int>(
                name: "NovelId",
                table: "UserReadingHistories",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "NovelId",
                table: "UserBookmark",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "NovelId",
                table: "Chapters",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "Novels",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    CoverImage = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ReleaseDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Views = table.Column<int>(type: "int", nullable: false),
                    AverageRating = table.Column<double>(type: "float", nullable: false),
                    AuthorName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Novels", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserReadingHistories_NovelId",
                table: "UserReadingHistories",
                column: "NovelId");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_Novels_LightNovelId",
                table: "Chapters",
                column: "LightNovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_Novels_LightNovelId",
                table: "UserBookmark",
                column: "LightNovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_Novels_LightNovelId",
                table: "Chapters");

            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Novels_NovelId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_Novels_LightNovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropTable(
                name: "Novels");

            migrationBuilder.DropIndex(
                name: "IX_UserReadingHistories_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropColumn(
                name: "NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropColumn(
                name: "NovelId",
                table: "UserBookmark");

            migrationBuilder.DropColumn(
                name: "NovelId",
                table: "Chapters");

            migrationBuilder.RenameColumn(
                name: "NovelId",
                table: "LightNovelGenres",
                newName: "LightNovelId");

            migrationBuilder.CreateTable(
                name: "LightNovels",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    AuthorName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    AverageRating = table.Column<double>(type: "float", nullable: false),
                    CoverImage = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Description = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ReleaseDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Views = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LightNovels", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_UserReadingHistories_LightNovelId",
                table: "UserReadingHistories",
                column: "LightNovelId");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_LightNovels_LightNovelId",
                table: "Chapters",
                column: "LightNovelId",
                principalTable: "LightNovels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_LightNovels_LightNovelId",
                table: "LightNovelGenres",
                column: "LightNovelId",
                principalTable: "LightNovels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_LightNovels_LightNovelId",
                table: "UserBookmark",
                column: "LightNovelId",
                principalTable: "LightNovels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_LightNovels_LightNovelId",
                table: "UserReadingHistories",
                column: "LightNovelId",
                principalTable: "LightNovels",
                principalColumn: "Id");
        }
    }
}
