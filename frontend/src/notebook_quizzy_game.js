/**
 * Quizzy (giao diện anime): game làm bằng Godot (godot_games/quizzy.gd), nhúng qua godot_embed.js.
 */
import { GodotGameEngine } from './godot_embed.js';

export class QuizzyGameEngine extends GodotGameEngine {
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    super('quizzy', containerEl, wordsList, onExitCallback, options);
  }
}
