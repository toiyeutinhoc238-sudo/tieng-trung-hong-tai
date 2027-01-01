# godot_versus

Hai game đấu 2 người làm bằng Godot 4.8, dùng chung `vs_base.gd` và một bản xuất web: Leo Trường Thành (`climb.gd`) và Phá Thành (`siege.gd`). Chọn game bằng `?g=climb|siege`.

Godot chỉ vẽ. Luật chơi, chấm điểm và ghép cặp nằm ở máy chủ (`backend/services/versus.js`, WebSocket `/ws/versus`); trang web (`frontend/src/versus_client.js`) nối máy chủ, chuyển tin cho game qua `postMessage` (`vs-msg`) và giữ ô gõ pinyin.

- Hình vẽ: `node godot_versus/tools/make_art.mjs` vẽ lại toàn bộ PNG/WebP vào `assets/art/` (cần Chrome).
- Xuất web: `GODOT=<đường dẫn godot> node godot_versus/tools/export_web.mjs` (ra `frontend/public/godot_versus/`). Bản xuất dùng chung bộ máy ở `godot_games/`, nên khi đổi phiên bản Godot phải xuất lại `godot_games` trước.
- Sau đó chạy `npm run build --prefix frontend` và commit `frontend/dist`.
- Phòng đấu nằm trong bộ nhớ máy chủ: khởi động lại (deploy) sẽ ngắt các trận đang chơi, và chỉ chạy được trên một máy chủ.
- Font trong `assets/fonts/` theo giấy phép OFL.
