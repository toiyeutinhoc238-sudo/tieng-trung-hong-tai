/**
 * Tiếng Trung HongTai - In-Notebook Games Hub Coordinator (Arcade 5 Mini-Games)
 * Tích hợp Quizzy (cùng game với Game xếp hạng) + 4 Mini-Game Arcade Native
 */

import { QuizzyGameEngine } from './notebook_quizzy_game.js';
import { CannonGameEngine } from './notebook_cannon_game.js';
import { SnakeGameEngine } from './notebook_snake_game.js';
import { RacingGameEngine } from './notebook_racing_game.js';
import { MahjongGameEngine } from './notebook_mahjong_game.js';

function isSuperAdminUser(user) {
  if (!user) return false;
  if (user.isSuperAdmin || user.role === 'super_admin') return true;
  const email = (user.email || '').toLowerCase().trim();
  return email.includes('phanphiphu') || email.includes('thaihong162004');
}

export class NotebookGamesHub {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    const rawWords = options.words || [];
    this.words = rawWords
      .map(w => {
        if (!w) return null;
        const word = (w.word || w.hanzi || w.text || '').trim();
        const pinyin = (w.pinyin || '').trim();
        const meaning = (w.meaning || w.vietnamese || (Array.isArray(w.translations) ? w.translations.join(', ') : '') || '').trim();
        return {
          ...w,
          id: w.id || w._id || word,
          _id: w._id,
          word,
          pinyin,
          meaning
        };
      })
      .filter(w => w && w.word && (w.meaning || w.pinyin));

    this.notebookTitle = options.title || 'Sổ tay Từ Vựng';
    this.notebookDesc = options.desc || 'Ôn tập tương tác trực tiếp';
    this.notebookKey = options.notebookKey || '';
    this.hskVersion = options.hskVersion || '3.0';
    this.currentUser = options.currentUser || null;
    this.onExit = options.onExit || (() => {});

    this.currentGameEngine = null;
    this.activeGameType = null;

    this.render();
  }

  render() {
    this.container.innerHTML = `
      <div class="notebook-games-hub-wrapper">
        <!-- HUB TOP BAR -->
        <div class="games-hub-header">
          <div class="hub-header-left">
            <button type="button" id="games-hub-back-btn" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; gap: 8px; border-radius: 50px; font-weight: 700; padding: 8px 18px; cursor: pointer; z-index: 10;">
              <i class="fa-solid fa-arrow-left"></i> Quay Lại
            </button>
            <div>
              <h2 class="games-hub-title"><i class="fa-solid fa-gamepad" style="color: #f59e0b;"></i> Trò Chơi Ôn Tập Từ Vựng</h2>
              <p class="games-hub-sub">${this.notebookTitle} • ${this.words.length} từ vựng khả dụng • Ôn luyện tự do (Không tính xếp hạng)</p>
            </div>
          </div>

          <div class="hub-header-badge">
            <span class="beta-pill" style="background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.4); color: #fbbf24;"><i class="fa-solid fa-wand-magic-sparkles"></i> Đầy đủ 4 Trò Chơi Ôn Luyện (Miễn Phí)</span>
          </div>
        </div>

        <!-- MAIN HUB BODY -->
        <div id="games-hub-content" class="games-hub-content">
          ${this.renderSelectorCards()}
        </div>
      </div>
    `;

    this.bindHubEvents();
  }

  renderSelectorCards() {
    return `
      <div class="games-selector-container">
        <div class="games-selector-intro">
          <h3>Chọn trò chơi để bắt đầu ôn luyện từ vựng</h3>
          <p>Ôn luyện phản xạ từ <strong>${this.notebookTitle}</strong></p>
        </div>

        <div class="games-selector-grid-6">
          <!-- CARD GAME 0: QUIZ GAME -->
          <div class="game-choice-card card-quiz-highlight" id="btn-choose-quiz" style="cursor: pointer;">
            <img class="game-cover" src="/assets/cover_quizzy.jpg" alt="Quizzy" loading="lazy">
            <h3 class="card-title">Quizzy</h3>
            <button type="button" class="btn btn-primary game-launch-btn" style="background: linear-gradient(135deg, #6366f1, #4f46e5); color: #ffffff;">
              Chơi <i class="fa-solid fa-play"></i>
            </button>
          </div>

          <!-- CARD GAME 1: MAHJONG -->
          <div class="game-choice-card card-mahjong" id="btn-choose-mahjong" style="cursor: pointer;">
            <img class="game-cover" src="/assets/cover_mahjong.jpg" alt="Mạt Chược" loading="lazy">
            <h3 class="card-title">Mạt Chược Nối Từ</h3>
            <button type="button" class="btn btn-primary game-launch-btn" style="background: linear-gradient(135deg, #d97706, #b45309); color: #ffffff;">
              Chơi <i class="fa-solid fa-play"></i>
            </button>
          </div>

          <!-- CARD GAME 2: SNAKE -->
          <div class="game-choice-card card-snake" id="btn-choose-snake" style="cursor: pointer;">
            <img class="game-cover" src="/assets/cover_snake.jpg" alt="Nuôi Rắn" loading="lazy">
            <h3 class="card-title">Nuôi Rắn Từ Vựng</h3>
            <button type="button" class="btn btn-primary game-launch-btn" style="background: linear-gradient(135deg, #059669, #047857); color: #ffffff;">
              Chơi <i class="fa-solid fa-play"></i>
            </button>
          </div>

          <!-- CARD GAME 3: PHI DAO (CANNON) -->
          <div class="game-choice-card card-cannon" id="btn-choose-cannon" style="cursor: pointer;">
            <img class="game-cover" src="/assets/cover_cannon.jpg" alt="Bắn Từ Vựng" loading="lazy">
            <h3 class="card-title">Bắn Từ Vựng</h3>
            <button type="button" class="btn btn-primary game-launch-btn" style="background: linear-gradient(135deg, #dc2626, #b91c1c); color: #ffffff;">
              Chơi <i class="fa-solid fa-play"></i>
            </button>
          </div>
          <!-- CARD GAME 4: RACING -->
          <div class="game-choice-card card-quiz-highlight" id="btn-choose-racing" style="cursor: pointer;">
            <img class="game-cover" src="/assets/cover_racing.jpg" alt="Đua Xe Từ Vựng" loading="lazy">
            <h3 class="card-title">Đua Xe Từ Vựng</h3>
            <button type="button" class="btn btn-primary game-launch-btn" style="background: linear-gradient(135deg, #2563eb, #1d4ed8); color: #ffffff;">
              Chơi <i class="fa-solid fa-play"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  bindHubEvents() {
    const backBtn = this.container.querySelector('#games-hub-back-btn');
    if (backBtn) {
      backBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.exitHub();
      });
    }

    // Quiz Game card (Unlocked for everyone)
    const quizCard = this.container.querySelector('#btn-choose-quiz');
    if (quizCard) {
      quizCard.addEventListener('click', (e) => {
        e.preventDefault();
        this.launchGame('quiz');
      });
    }

    // Native Mini-Games (Unlocked for everyone)
    const nativeGames = [
      { id: '#btn-choose-cannon', type: 'cannon' },
      { id: '#btn-choose-snake', type: 'snake' },
      { id: '#btn-choose-mahjong', type: 'mahjong' },
      { id: '#btn-choose-racing', type: 'racing' }
    ];

    nativeGames.forEach(g => {
      const card = this.container.querySelector(g.id);
      if (card) {
        card.addEventListener('click', (e) => {
          e.preventDefault();
          this.launchGame(g.type);
        });
      }
    });
  }

  launchGame(gameType) {
    const isAuthed = (typeof window.isUserLoggedIn === 'function') ? window.isUserLoggedIn() : (this.currentUser && this.currentUser.email);
    if (!isAuthed) {
      if (typeof window.openLoginPrompt === 'function') {
        window.openLoginPrompt('chơi Đấu Trường Game', () => this.launchGame(gameType));
      } else if (typeof window.openAuthRequiredModal === 'function') {
        window.openAuthRequiredModal();
      }
      return;
    }

    if (this.words.length < 2) {
      if (typeof window.showToast === 'function') {
        window.showToast('Cần ít nhất 2 từ vựng trong sổ tay này để chơi game!', true);
      }
      return;
    }

    const contentArea = this.container.querySelector('#games-hub-content');
    if (!contentArea) return;

    this.activeGameType = gameType;

    contentArea.innerHTML = '<div id="game-active-viewport" class="game-active-viewport"></div>';
    const viewport = contentArea.querySelector('#game-active-viewport');

    const onExit = () => this.returnToSelector();

    if (gameType === 'quiz') {
      this.currentGameEngine = new QuizzyGameEngine(viewport, this.words, onExit);
    } else if (gameType === 'cannon') {
      this.currentGameEngine = new CannonGameEngine(viewport, this.words, onExit);
    } else if (gameType === 'snake') {
      this.currentGameEngine = new SnakeGameEngine(viewport, this.words, onExit);
    } else if (gameType === 'racing') {
      this.currentGameEngine = new RacingGameEngine(viewport, this.words, onExit);
    } else if (gameType === 'mahjong') {
      this.currentGameEngine = new MahjongGameEngine(viewport, this.words, onExit);
    }

    if (this.currentGameEngine && this.currentGameEngine.start) {
      this.currentGameEngine.start();
    }
  }

  returnToSelector() {
    const engine = this.currentGameEngine;
    this.currentGameEngine = null; // Detach immediately before calling stopAndExit
    this.activeGameType = null;
    if (engine && engine.stopAndExit) {
      try {
        engine.stopAndExit();
      } catch (err) {
        console.warn('Error stopping engine on returnToSelector:', err);
      }
    }
    this.render();
  }

  exitHub() {
    const engine = this.currentGameEngine;
    this.currentGameEngine = null; // Detach immediately
    this.activeGameType = null;
    if (engine && engine.stopAndExit) {
      try {
        engine.stopAndExit();
      } catch (err) {
        console.warn('Error stopping engine on exitHub:', err);
      }
    }
    if (this.onExit) {
      try {
        this.onExit();
      } catch (err) {
        console.warn('Error calling onExit:', err);
      }
    }
    if (typeof window.exitNotebookGamesHub === 'function') {
      window.exitNotebookGamesHub();
    }
  }
}
