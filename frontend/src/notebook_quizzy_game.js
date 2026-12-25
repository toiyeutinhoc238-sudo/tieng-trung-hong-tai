/**
 * Quizzy (giao diện anime): game làm bằng Godot (godot_games/quizzy.gd), nhúng qua godot_embed.js.
 */
import { GodotGameEngine } from './godot_embed.js';

export class QuizzyGameEngine extends GodotGameEngine {
  static FULLSCREEN = true; // game tự co theo màn hình ngang / dọc
  static MIN_WORDS = 2; // thiếu đáp án nhiễu thì game lấy thêm từ kho có sẵn

  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('quizzy', containerEl, wordsList, onExitCallback, options);
  }
}
