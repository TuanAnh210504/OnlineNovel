using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class Test2 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Comments_AspNetUsers_UserId",
                table: "Comments");

            migrationBuilder.DropForeignKey(
                name: "FK_Comments_Chapters_ChapterId",
                table: "Comments");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Comments",
                table: "Comments");

            migrationBuilder.RenameTable(
                name: "Comments",
                newName: "ChapterComments");

            migrationBuilder.RenameIndex(
                name: "IX_Comments_UserId",
                table: "ChapterComments",
                newName: "IX_ChapterComments_UserId");

            migrationBuilder.RenameIndex(
                name: "IX_Comments_ChapterId",
                table: "ChapterComments",
                newName: "IX_ChapterComments_ChapterId");

            migrationBuilder.AddPrimaryKey(
                name: "PK_ChapterComments",
                table: "ChapterComments",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_ChapterComments_Chapters_ChapterId",
                table: "ChapterComments",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ChapterComments_AspNetUsers_UserId",
                table: "ChapterComments");

            migrationBuilder.DropForeignKey(
                name: "FK_ChapterComments_Chapters_ChapterId",
                table: "ChapterComments");

            migrationBuilder.DropPrimaryKey(
                name: "PK_ChapterComments",
                table: "ChapterComments");

            migrationBuilder.RenameTable(
                name: "ChapterComments",
                newName: "Comments");

            migrationBuilder.RenameIndex(
                name: "IX_ChapterComments_UserId",
                table: "Comments",
                newName: "IX_Comments_UserId");

            migrationBuilder.RenameIndex(
                name: "IX_ChapterComments_ChapterId",
                table: "Comments",
                newName: "IX_Comments_ChapterId");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Comments",
                table: "Comments",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Comments_AspNetUsers_UserId",
                table: "Comments",
                column: "UserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Comments_Chapters_ChapterId",
                table: "Comments",
                column: "ChapterId",
                principalTable: "Chapters",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
