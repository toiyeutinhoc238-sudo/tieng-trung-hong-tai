/**
 * Nuôi Rắn Từ Vựng: game làm bằng Godot (godot_games/snake.gd), nhúng qua godot_embed.js.
 * Giữ nguyên tên lớp và giao diện engine để game_arena.js và notebook_games_hub.js dùng như cũ.
 */
import { GodotGameEngine } from './godot_embed.js';

export class SnakeGameEngine extends GodotGameEngine {
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('snake', containerEl, wordsList, onExitCallback, options);
  }
}
