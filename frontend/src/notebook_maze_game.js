/**
 * Mê Cung từ vựng (迷宫): game làm bằng Godot (thư mục godot_maze/ ở gốc dự án), màn hình ngang 16:9.
 * Xuất lại bản web bằng: Godot --headless --path godot_maze --export-release "Web"  (ra frontend/public/godot_maze)
 * Dùng chung giao thức postMessage với godot_embed.js (game-ready / game-init / game-progress / game-score / game-word / game-exit).
 */
import { GodotGameEngine } from './godot_embed.js';

export class MazeGameEngine extends GodotGameEngine {
  static BASE_URL = '/godot_maze/index.html';
  static ASPECT = [960, 540];

  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('maze', containerEl, wordsList, onExitCallback, options);
  }
}
