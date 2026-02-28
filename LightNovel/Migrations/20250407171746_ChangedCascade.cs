using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class ChangedCascade : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments");

            migrationBuilder.DropForeignKey(
                name: "FK_NovelComments_AspNetUsers_ApplicationUserId",
                table: "NovelComments");

            migrationBuilder.DropForeignKey(
                name: "FK_NovelComments_Novels_NovelId",
                table: "NovelComments");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_Novels_LightNovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropIndex(
                name: "IX_UserBookmark_LightNovelId",
                table: "UserBookmark");

            migrationBuilder.DropIndex(
                name: "IX_NovelComments_ApplicationUserId",
                table: "NovelComments");

            migrationBuilder.DropColumn(
                name: "LightNovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropColumn(
                name: "LightNovelId",
                table: "UserBookmark");

            migrationBuilder.DropColumn(
                name: "ApplicationUserId",
                table: "NovelComments");

            migrationBuilder.AlterColumn<string>(
                name: "About",
                table: "AspNetUsers",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserBookmark_NovelId",
                table: "UserBookmark",
                column: "NovelId");

            migrationBuilder.AddForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_NovelComments_Novels_NovelId",
                table: "NovelComments",
                column: "NovelId",
                principalTable: "Novels",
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
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments");

            migrationBuilder.DropForeignKey(
                name: "FK_NovelComments_Novels_NovelId",
                table: "NovelComments");

            migrationBuilder.DropForeignKey(
                name: "FK_UserBookmark_Novels_NovelId",
                table: "UserBookmark");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories");

            migrationBuilder.DropForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories");

            migrationBuilder.DropIndex(
                name: "IX_UserBookmark_NovelId",
                table: "UserBookmark");

            migrationBuilder.AddColumn<int>(
                name: "LightNovelId",
                table: "UserReadingHistories",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "LightNovelId",
                table: "UserBookmark",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "ApplicationUserId",
                table: "NovelComments",
                type: "nvarchar(450)",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "About",
                table: "AspNetUsers",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(500)",
                oldMaxLength: 500,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserBookmark_LightNovelId",
                table: "UserBookmark",
                column: "LightNovelId");

            migrationBuilder.CreateIndex(
                name: "IX_NovelComments_ApplicationUserId",
                table: "NovelComments",
                column: "ApplicationUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_NovelComments_AspNetUsers_ApplicationUserId",
                table: "NovelComments",
                column: "ApplicationUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_NovelComments_Novels_NovelId",
                table: "NovelComments",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_UserBookmark_Novels_LightNovelId",
                table: "UserBookmark",
                column: "LightNovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_AspNetUsers_UserId",
                table: "UserReadingHistories",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Chapters_ChapterId",
                table: "UserReadingHistories",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_UserReadingHistories_Novels_NovelId",
                table: "UserReadingHistories",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id");
        }
    }
}
