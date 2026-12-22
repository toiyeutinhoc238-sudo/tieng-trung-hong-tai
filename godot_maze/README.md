# Mê Cung từ vựng (迷宫) – game Godot

Làm theo `Mê cung/Prompt_Game_Me_Cung_Tu_Vung_Tieng_Trung.docx`. Màn hình ngang 960×540, góc nhìn từ trên xuống.

## Cấu trúc
- `config.gd`: **mọi thông số cân bằng** (tốc độ, tim, quái vật, nhện, vật phẩm, thời gian chuyển màn) và bảng độ khó `LEVELS` theo mốc màn. `MAX_MONSTERS = 6`.
- `maze_gen.gd` (MazeGenerator): sinh mê cung bằng DFS + khoét thêm tường tạo vòng, một lối vào duy nhất, BFS/đường đi, đặt 4 cổng A–D.
- `game.gd`: người chơi, quái vật tuần tra (lửa, nước), lang thang (đất, gió), nhện (truy đuổi BFS + phun tơ ≤ 2 ô thẳng hàng), vật phẩm (khiên, hồi tim), câu hỏi, chuyển màn (tối ~2 giây), lưu/tiếp tục tiến trình, giao diện.
- `base.gd`: lớp nền dùng chung (font, từ vựng, cầu nối web) giống `godot_games/`.
- `tools/extract.gd`: cắt các bảng ảnh trong `assets/src` ra `assets/sprites`.

## Chạy / xuất web
`Godot --path godot_maze` hoặc xuất: `Godot --headless --path godot_maze --export-release "Web"` → `frontend/public/godot_maze/`.
Nhúng: `frontend/src/notebook_maze_game.js`, key `maze` trong `game_arena.js`, backend `ARENA_GAMES`.

## Lưu tiến trình
Chế độ Ôn tập có thể bật lưu (`user://maze_save.txt`, ghi tạm rồi đổi tên): lưu cả mê cung, cổng, câu hỏi, vị trí người chơi, quái vật, vật phẩm. Thi đấu không lưu.
