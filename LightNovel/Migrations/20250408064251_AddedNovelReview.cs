using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class AddedNovelReview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_AspNetUsers_UserId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_Novels_NovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropColumn(
                name: "Rating",
                table: "NovelComments");

            migrationBuilder.CreateTable(
                name: "NovelReviews",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    NovelId = table.Column<int>(type: "int", nullable: false),
                    UserId = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Rating = table.Column<int>(type: "int", nullable: false),
                    Content = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_NovelReviews", x => x.Id);
                    table.ForeignKey(
                        name: "FK_NovelReviews_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_NovelReviews_Novels_NovelId",
                        column: x => x.NovelId,
                        principalTable: "Novels",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_NovelReviews_NovelId",
                table: "NovelReviews",
                column: "NovelId");

            migrationBuilder.CreateIndex(
                name: "IX_NovelReviews_UserId",
                table: "NovelReviews",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres",
                column: "GenreId",
                principalTable: "Genres",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_AspNetUsers_UserId",
                table: "UserBookmark",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_Novels_NovelId",
                table: "UserBookmark",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_AspNetUsers_UserId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_Novels_NovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropTable(
                name: "NovelReviews");

            migrationBuilder.AddColumn<int>(
                name: "Rating",
                table: "NovelComments",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddForeignKey(
                name: "FK_LightNovelGenres_Genres_GenreId",
                table: "LightNovelGenres",
                column: "GenreId",
                principalTable: "Genres",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_AspNetUsers_UserId",
                table: "UserBookmark",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_Novels_NovelId",
                table: "UserBookmark",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }
    }
}
