/**
 * Mạt Chược Từ Vựng: game làm bằng Godot (godot_games/mahjong.gd), nhúng qua godot_embed.js.
 * Giữ nguyên tên lớp và giao diện engine để game_arena.js và notebook_games_hub.js dùng như cũ.
 */
import { GodotGameEngine } from './godot_embed.js';

export class MahjongGameEngine extends GodotGameEngine {
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('mahjong', containerEl, wordsList, onExitCallback, options);
  }
}
