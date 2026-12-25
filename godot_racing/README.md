# Vocabulary Racing (词汇狂飙) - bản Godot

Game đua xe ôn từ vựng tiếng Trung, 1 người chơi, 4 làn, làm theo `Vocabulary_Racing_Prompt_Game.docx`.

## Chạy thử
1. Mở Godot 4.8, Import thư mục `godot_racing` (file `project.godot`), bấm F5.
2. Điều khiển: `←` `→` hoặc `A` `D` đổi làn, `P`/`Esc` tạm dừng. Điện thoại: vuốt trái/phải hoặc nút ◀ ▶.
3. Mỗi câu: nhìn câu hỏi ở trên, lái xe vào làn có đáp án đúng khi các bảng đáp án chạy tới.
   Né chướng ngại vật (mất tim), nhặt tia sét (tăng tốc) và tránh biển đỏ (giảm tốc).

## Đổi ngân hàng từ vựng
Sửa `data/vocabulary.json` (mảng các `{ "word", "pinyin", "meaning", "level" }`). `level` = 1..6 sẽ tự hiện thành nút HSK trên menu.
File hiện tại được tạo từ `examples_simple.json` của dự án web (2320 từ HSK 1-3).

## Chỉnh thời gian và tốc độ
Đầu file `game.gd`, khối `CẤU HÌNH`:
- `STAGES`: tốc độ (`speed`), thời gian/câu (`time`), mật độ chướng ngại (`obst`) của 3 giai đoạn.
- `STAGE_LEN`: số câu mỗi giai đoạn. `TOTAL_QUESTIONS`: số câu mỗi ván. `MAX_HEARTS`: số lượt chịu đựng.
- Trên menu có thể ép thời gian 5-15 giây/câu.

## Chưa làm so với tài liệu
Câu hỏi dạng hình ảnh và nghe phát âm (chưa có tài nguyên ảnh/âm thanh), nhạc/âm thanh hiệu ứng.

## Đồ hoạ
Sprite lấy từ bảng `assets/src/sheet.png`, đã cắt sẵn trong `assets/sprites/`:
8 xe người chơi (chọn ở menu), 6 phương tiện + 7 vật cản, 7 vật phẩm và mảnh đường lặp `road_tile.png`.
Muốn đổi bảng sprite khác: thay `sheet.png`, chỉnh vùng cắt trong `tools/extract_sprites.gd`, rồi chạy
`Godot --headless --path godot_racing --script res://tools/extract_sprites.gd` và `res://tools/make_road.gd`.

## Vật phẩm
Tia sét (tăng tốc 3s) • Mũi tên đỏ (giảm tốc 3s) • Xu (+20 điểm) • Khiên (chặn 1 va chạm) •
x2 (nhân đôi điểm 8s) • Đồng hồ (+2,5 giây cho câu hiện tại) • Bình nitro (tăng tốc mạnh 3s).

## Bố cục và ảnh bìa
Đường đua tràn toàn màn hình; HUD, bảng câu hỏi và nút bấm là lớp trong mờ nổi phía trên nên đường dài, dễ nhìn.
Xe nhỏ (`CAR_DRAW_H`, `CAR_W`, `CAR_H`), bảng đáp án mỏng (`BOARD_H`), vật cản thu nhỏ (`OBST_SCALE`) — chỉnh ở đầu `game.gd`.
Ảnh bìa menu: `assets/src/cover_raw.png` → `tools/make_cover.gd` → `assets/sprites/cover.png`.

## Đã tích hợp vào web
Web dùng bản xuất HTML5 của game này (nhúng iframe, `frontend/src/notebook_racing_game.js`); bản đua xe JavaScript cũ đã bỏ.
Trang web gửi danh sách từ vào game bằng `postMessage`, game gửi điểm ra để lưu bảng xếp hạng.
Sau khi sửa game, xuất lại rồi build web (production chạy từ `frontend/dist` đã commit):
```
Godot_v4.8 --headless --path godot_racing --export-release "Web"   # ghi vào frontend/public/godot_racing
npm run build --prefix frontend                                    # chép sang frontend/dist
```
Cần export template Web 4.8 (`web_nothreads_release.zip`) trong `%APPDATA%\Godot\export_templates\4.8.stable\`.
Font nhúng sẵn (giấy phép SIL OFL): chữ Hán dùng Khải thể `assets/fonts/HTKai-subset.ttf` (cắt gọn từ LXGW WenKai Lite, đổi tên "HT Kai", xem `HTKai-OFL.txt`); tiếng Việt và pinyin dùng `assets/fonts/NotoSansSC-subset.otf`.
