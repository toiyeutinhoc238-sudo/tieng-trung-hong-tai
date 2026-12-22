# Bắn Gà (打鸡) – game Godot

Game ôn từ vựng: kéo dây ná để chọn hướng, thả tay bắn đá trúng chú gà mang đáp án tiếng Việt đúng (theo `Bắn gà/Prompt_Game_Ban_Ga_Ban_Cap_Nhat.docx`).
Màn hình ngang 960×540, vẽ bằng code (`game.gd`, kế thừa `base.gd` giống các game trong `godot_games/`).

## Chạy / xuất web
- Mở thư mục này bằng Godot 4.8 rồi chạy, hoặc `Godot --path godot_chicken`.
- Xuất web: `Godot --headless --path godot_chicken --export-release "Web"` → `frontend/public/godot_chicken/`.
- Nhúng vào trang: `frontend/src/notebook_chicken_game.js` (iframe + postMessage, key `chicken` trong `game_arena.js`; backend: `ARENA_GAMES` trong `backend/services/arena.js`).

## Tài nguyên
- `assets/src/*.png`: các bảng ảnh gốc (3 nền, gà chạy / hoảng sợ / ngất, đá, ná). Không đưa vào bản xuất.
- `tools/extract.gd`: cắt bảng ảnh thành từng khung `assets/sprites/*`, đổi nền về 960×540 (`assets/bg`), tính vị trí/độ nghiêng bảng đáp án từng khung (`data/boards.json`) để vẽ chữ lên bảng.
- `tools/make_cover.gd`: tạo ảnh bìa `frontend/public/assets/cover_chicken.jpg`.
- Từ vựng chạy riêng: `data/vocabulary.json`; trên web dùng danh sách từ do trang truyền vào.

## Chỉnh cân bằng (đầu `game.gd`, khối CẤU HÌNH)
`MODES` (tim, số câu mỗi chế độ), `QUESTION_TIME`, `TARGET_CHICKENS`, `MIN_GAP_SAME_ROW`, `SPEEDS`, `SCARE_SPEED_MUL`, `FAINT_HOLD`, `ROWS` (vị trí/tỉ lệ hai hàng gà), `STONE_SPEED`.
