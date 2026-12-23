/**
 * Đại Chiến U Hồn (幽魂大战): game thủ thành làm bằng Godot (thư mục godot_uhon/ ở gốc dự án), màn hình ngang 16:9.
 * Xuất lại bản web bằng: Godot --headless --path godot_uhon --export-release "Web"  (ra frontend/public/godot_uhon)
 * Dùng chung giao thức postMessage với godot_embed.js (game-ready / game-init / game-progress / game-score / game-word / game-exit).
 * Từ vựng được chia thành các chặng ~24 từ; tiến trình lưu theo trình duyệt ở mốc đầu mỗi chặng.
 */
import { GodotGameEngine } from './godot_embed.js';

export class UhonGameEngine extends GodotGameEngine {
  static BASE_URL = '/godot_uhon/index.html';
  static ASPECT = [960, 540];

  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('uhon', containerEl, wordsList, onExitCallback, options);
  }
}
