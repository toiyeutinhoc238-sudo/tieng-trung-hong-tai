/**
 * Nhúng các game Godot (thư mục godot_games/ ở gốc dự án) vào trang web bằng iframe.
 * Bản xuất HTML5 nằm ở frontend/public/godot_games, chọn game bằng tham số ?g=snake|mahjong|cannon.
 * Xuất lại bằng: Godot --headless --path godot_games --export-release "Web"
 *
 * Cùng giao diện engine với các game khác: constructor(container, words, onExit, options), start(), stopAndExit().
 * options.competitive: game thi đấu (xếp hạng); options.onScore(score): báo điểm.
 *
 * Giao tiếp postMessage (cùng origin):
 *   game -> trang:  game-ready | game-progress {run, score} | game-score {run, score, ...} | game-word {word, ok} | game-exit
 *   trang -> game:  game-init {json: danh sách từ, competitive}
 */
const BASE_URL = '/godot_games/index.html';
const DEFAULT_ASPECT = [480, 800]; // rộng, cao của khung game (lớp con có thể đổi bằng static ASPECT)

export class GodotGameEngine {
  constructor(gameKey, containerEl, wordsList, onExitCallback, options = {}) {
    this.gameKey = gameKey;
    this.container = containerEl;
    this.rawWords = (Array.isArray(wordsList) ? wordsList : []).filter(w => w && w.word && w.pinyin && w.meaning);
    this.words = this.rawWords.map(w => ({ word: String(w.word), pinyin: String(w.pinyin), meaning: String(w.meaning) }));
    this.onExit = onExitCallback;
    this.options = options || {};
    this.iframe = null;
    this.onMessage = null;
    this.scores = new Map(); // run -> điểm mới nhất
    this.reportedRuns = new Set();
    this.render();
  }

  render() {
    const [aw, ah] = this.constructor.ASPECT || DEFAULT_ASPECT;
    this.container.innerHTML = `
      <div class="godot-wrap" style="position:relative;width:min(100%, calc((100vh - 46px) * ${aw / ah}));min-width:280px;aspect-ratio:${aw}/${ah};margin:0 auto;background:#0f172a;border-radius:0;overflow:hidden;">
        <div class="godot-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`;
    this.wrap = this.container.querySelector('.godot-wrap');
  }

  start() {
    if (this.words.length < 4) {
      this.wrap.innerHTML = '<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="godot-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>';
      this.wrap.querySelector('.godot-leave').addEventListener('click', () => this.stopAndExit());
      return;
    }
    this.iframe = document.createElement('iframe');
    this.iframe.src = `${this.constructor.BASE_URL || BASE_URL}?g=${encodeURIComponent(this.gameKey)}`;
    this.iframe.title = this.gameKey;
    this.iframe.setAttribute('allow', 'autoplay; fullscreen');
    this.iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;';
    this.wrap.appendChild(this.iframe);

    this.onMessage = (e) => {
      if (e.origin !== location.origin || !this.iframe || e.source !== this.iframe.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      switch (d.type) {
        case 'game-ready': {
          const loading = this.wrap.querySelector('.godot-loading');
          if (loading) loading.remove();
          this.iframe.contentWindow.postMessage({
            type: 'game-init', json: JSON.stringify(this.words), competitive: !!this.options.competitive
          }, location.origin);
          break;
        }
        case 'game-progress':
          this.scores.set(d.run, Number(d.score) || 0);
          break;
        case 'game-score':
          this.scores.set(d.run, Number(d.score) || 0);
          this.reportScore(d.run);
          break;
        case 'game-word':
          this.recordWord(d.word, !!d.ok);
          break;
        case 'game-exit':
          this.stopAndExit();
          break;
      }
    };
    window.addEventListener('message', this.onMessage);
  }

  // ghi nhận tiến độ học từ vào hệ thống của web (nếu trang có cung cấp)
  recordWord(word, ok) {
    const w = this.rawWords.find(x => x.word === word);
    if (!w) return;
    const fn = ok ? window.recordWordMemorized : window.recordWordWrong;
    if (typeof fn === 'function') {
      try { fn(w); } catch (e) { /* bỏ qua */ }
    }
  }

  reportScore(run) {
    const score = this.scores.get(run);
    if (this.reportedRuns.has(run) || !(score > 0) || !this.options.onScore) return;
    this.reportedRuns.add(run);
    this.options.onScore(score);
  }

  stopAndExit() {
    for (const run of this.scores.keys()) this.reportScore(run); // điểm dở dang cũng được ghi nhận
    if (this.onMessage) window.removeEventListener('message', this.onMessage);
    this.onMessage = null;
    if (this.iframe) {
      this.iframe.src = 'about:blank';
      this.iframe.remove();
      this.iframe = null;
    }
    const cb = this.onExit;
    this.onExit = null;
    if (typeof cb === 'function') cb();
  }
}
