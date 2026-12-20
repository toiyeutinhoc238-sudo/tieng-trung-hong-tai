/**
 * Đua Xe Từ Vựng (词汇狂飙): game làm bằng Godot, xuất ra HTML5 (frontend/public/godot_racing) và nhúng bằng iframe.
 * Mã nguồn game: thư mục godot_racing/ ở gốc dự án. Xuất lại bằng:
 *   Godot --headless --path godot_racing --export-release "Web"
 *
 * Cùng giao diện engine với các game khác: constructor(container, words, onExit, options), start(), stopAndExit().
 * options.onScore(score): báo điểm cho game thi đấu (xếp hạng).
 *
 * Giao tiếp postMessage (cùng origin):
 *   game -> trang:  racing-ready | racing-progress {run, score} | racing-score {run, score, ...} | racing-exit
 *   trang -> game:  racing-words {json: danh sách từ}
 */
const GAME_URL = '/godot_racing/index.html';

export class RacingGameEngine {
  constructor(containerEl, wordsList, onExitCallback, options = {}) {
    this.container = containerEl;
    this.words = (Array.isArray(wordsList) ? wordsList : [])
      .filter(w => w && w.word && w.pinyin && w.meaning)
      .map(w => ({ word: String(w.word), pinyin: String(w.pinyin), meaning: String(w.meaning) }));
    this.onExit = onExitCallback;
    this.options = options || {};
    this.iframe = null;
    this.onMessage = null;
    this.scores = new Map(); // run -> điểm mới nhất
    this.reportedRuns = new Set();
    this.render();
  }

  render() {
    this.container.innerHTML = `
      <div class="race-wrap" style="position:relative;width:min(100%, calc((100vh - 100px) * 0.6));min-width:280px;aspect-ratio:480/800;margin:0 auto;background:#0f172a;border-radius:14px;overflow:hidden;">
        <div class="race-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`;
    this.wrap = this.container.querySelector('.race-wrap');
  }

  start() {
    if (this.words.length < 4) {
      this.wrap.innerHTML = '<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="race-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>';
      this.wrap.querySelector('.race-leave').addEventListener('click', () => this.stopAndExit());
      return;
    }
    this.iframe = document.createElement('iframe');
    this.iframe.src = GAME_URL;
    this.iframe.title = 'Đua Xe Từ Vựng';
    this.iframe.setAttribute('allow', 'autoplay; fullscreen');
    this.iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;';
    this.wrap.appendChild(this.iframe);

    this.onMessage = (e) => {
      if (e.origin !== location.origin || !this.iframe || e.source !== this.iframe.contentWindow) return;
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'racing-ready') {
        const loading = this.wrap.querySelector('.race-loading');
        if (loading) loading.remove();
        this.iframe.contentWindow.postMessage({ type: 'racing-words', json: JSON.stringify(this.words) }, location.origin);
      } else if (d.type === 'racing-progress') {
        this.scores.set(d.run, Number(d.score) || 0);
      } else if (d.type === 'racing-score') {
        this.scores.set(d.run, Number(d.score) || 0);
        this.reportScore(d.run);
      } else if (d.type === 'racing-exit') {
        this.stopAndExit();
      }
    };
    window.addEventListener('message', this.onMessage);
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
