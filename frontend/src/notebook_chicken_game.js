/**
 * Bắn Gà (打鸡): game làm bằng Godot (thư mục godot_chicken/ ở gốc dự án), màn hình ngang 16:9.
 * Xuất lại bản web bằng: Godot --headless --path godot_chicken --export-release "Web"  (ra frontend/public/godot_chicken)
 * Dùng chung giao thức postMessage với godot_embed.js (game-ready / game-init / game-progress / game-score / game-word / game-exit).
 */
import { GodotGameEngine } from './godot_embed.js';

export class ChickenGameEngine extends GodotGameEngine {
  static BASE_URL = '/godot_chicken/index.html';
  static ASPECT = [960, 540];

  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('chicken', containerEl, wordsList, onExitCallback, options);
  }
}
