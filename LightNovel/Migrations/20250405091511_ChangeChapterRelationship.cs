using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LightNovel.Migrations
{
    /// <inheritdoc />
    public partial class ChangeChapterRelationship : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_Novels_LightNovelId",
                table: "Chapters");

            migrationBuilder.DropIndex(
                name: "IX_Chapters_LightNovelId",
                table: "Chapters");

            migrationBuilder.DropColumn(
                name: "LightNovelId",
                table: "Chapters");

            migrationBuilder.CreateIndex(
                name: "IX_Chapters_NovelId",
                table: "Chapters",
                column: "NovelId");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_Novels_NovelId",
                table: "Chapters",
                column: "NovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_Novels_NovelId",
                table: "Chapters");

            migrationBuilder.DropIndex(
                name: "IX_Chapters_NovelId",
                table: "Chapters");

            migrationBuilder.AddColumn<int>(
                name: "LightNovelId",
                table: "Chapters",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_Chapters_LightNovelId",
                table: "Chapters",
                column: "LightNovelId");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_Novels_LightNovelId",
                table: "Chapters",
                column: "LightNovelId",
                principalTable: "Novels",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
