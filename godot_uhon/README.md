# Đại Chiến U Hồn (幽魂大战) — Godot 4.8

Game thủ thành ôn từ vựng, màn ngang 960×540, nhúng vào web qua iframe + postMessage (xem `frontend/src/notebook_uhon_game.js`).

- Luật: mua gấu trúc (50 xu) → đặt vào ô bất kỳ → chỉ đối đầu u hồn CÙNG HÀNG, bắn trong tầm ~3,5 ô. Đúng nghĩa: bắn 3–4 lá tre, cả hai biến mất. Sai: gấu trúc bị loại theo kỹ năng u hồn (xanh dương thường / hồng ăn / xanh lá phản đạn / vàng chạy nhanh).
- Sủi cảo (30 xu) giữ chân u hồn 10 giây; xẻng xúc nhân vật; xu rơi mỗi 5 giây, nhặt bằng cách chạm (+50).
- Từ vựng chia thành các chặng ~24 từ (5 đợt/chặng). Tiến trình lưu ở đầu mỗi chặng (user://uhon_<hash bộ từ>.txt) nên hôm sau chơi tiếp được; mỗi cấp HSK có ô lưu riêng.
- Điểm: +100/u hồn, thưởng chặng 50×tim còn lại (+100 nếu không sai/lọt). Điểm cộng dồn qua các chặng và được gửi lên bảng xếp hạng khi thua / hoàn thành / thoát.

Sprite gốc trong `assets/src`, cắt bằng: `Godot --headless --path godot_uhon --script res://tools/extract.gd`.
Xuất web: `Godot --headless --path godot_uhon --export-release "Web"` (ra `frontend/public/godot_uhon`).
