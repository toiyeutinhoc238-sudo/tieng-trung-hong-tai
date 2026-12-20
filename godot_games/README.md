# godot_games

Ba game từ vựng làm bằng Godot 4.8, dùng chung `base.gd` (font, từ vựng, cầu nối web) và xuất ra một bản web duy nhất:
Nuôi Rắn (`snake.gd`), Mạt Chược (`mahjong.gd`), Bắn Từ Vựng (`cannon.gd`). Chọn game bằng `?g=snake|mahjong|cannon`.

- Sprite: `node tools/make_art.mjs` sinh SVG vào `assets/art/`.
- Xuất web: `Godot --headless --import --path godot_games` rồi `Godot --headless --path godot_games --export-release "Web"` (ra `frontend/public/godot_games/`).
- Web nhúng qua `frontend/src/godot_embed.js` (iframe + postMessage). Sau khi xuất, chạy `npm run build --prefix frontend` và commit `frontend/dist`.
