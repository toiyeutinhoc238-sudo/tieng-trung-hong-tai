import './global_sidebar.js';
import './particles.js';
import './screen_drawing.js';
import { fetchCloudAppState, queueCloudAppStateSave, getCurrentUserEmail } from './cloud_state.js';

class ReadingPracticeApp {
  constructor() {
    this.articles = [];
    this.filteredArticles = [];
    this.currentArticle = null;
    this.currentLevel = 'all';
    this.currentCategory = 'all';
    this.searchQuery = '';
    this.currentView = 'catalog'; // 'catalog' (Dàn ra như Shadowing) | 'workspace' (Đọc & Học chi tiết)
    this.activeTab = 'read'; // 'read' | 'quiz' | 'write'
    this.showPinyin = false;
    this.fontSizeRem = 1.35;
    this.audioSpeed = 1.0;
    this.isPlaying = false;
    this.speechUtterance = null;
    this.activeSentenceIndex = -1;
    this.currentPlayingIndex = 0;
    
    // Typing state
    this.typingSentenceIndex = 0;
    this.typingSentences = [];
    this.hideTypingPinyin = false;

    // Quiz state
    this.quizAnswers = {};

    // Persistent state (scoped per logged-in user or guest)
    this._storageOwner = getCurrentUserEmail() || 'guest';
    const readKey = this._storageOwner === 'guest' ? 'reading_completed_articles' : `reading_completed_articles_${this._storageOwner}`;
    const seenKey = this._storageOwner === 'guest' ? 'reading_random_seen_ids' : `reading_random_seen_ids_${this._storageOwner}`;
    const lastKey = this._storageOwner === 'guest' ? 'reading_last_article_id' : `reading_last_article_id_${this._storageOwner}`;
    this.readArticles = new Set(JSON.parse(localStorage.getItem(readKey) || localStorage.getItem('reading_completed_articles') || '[]'));
    this.randomSeenIds = new Set(JSON.parse(localStorage.getItem(seenKey) || localStorage.getItem('reading_random_seen_ids') || '[]'));
    this.lastArticleId = localStorage.getItem(lastKey) || localStorage.getItem('reading_last_article_id') || '';

    // Vocabulary Dictionary Database (12,000+ words)
    this.vocabDict = {};
    this.activeInspectedWord = '';

    window.readingApp = this;

    this.init();
  }

  async init() {
    this.bindDOMEvents();
    await Promise.all([
      this.loadArticlesData(),
      this.hydrateFromCloud()
    ]);
    this.applyURLParams();
    this.renderFilterPills();
    this.applyFilters();
  }

  async hydrateFromCloud() {
    const email = getCurrentUserEmail();
    if (!email) return;
    this._storageOwner = email;
    const appState = await fetchCloudAppState(true);
    if (!appState || !appState.reading) {
      // First-time cloud upload if user already had local read articles
      if (this.readArticles.size > 0 || this.randomSeenIds.size > 0 || this.lastArticleId) {
        this._syncReadingToCloud(false);
      }
      return;
    }
    const r = appState.reading;
    if (Array.isArray(r.completedArticles)) {
      this.readArticles = new Set(r.completedArticles.map(String));
    }
    if (Array.isArray(r.randomSeenIds)) {
      this.randomSeenIds = new Set(r.randomSeenIds.map(String));
    }
    if (r.lastArticleId) {
      this.lastArticleId = String(r.lastArticleId);
    }
    this._saveLocalReadingSnapshot();
  }

  _saveLocalReadingSnapshot() {
    const owner = getCurrentUserEmail() || 'guest';
    this._storageOwner = owner;
    try {
      const readKey = owner === 'guest' ? 'reading_completed_articles' : `reading_completed_articles_${owner}`;
      const seenKey = owner === 'guest' ? 'reading_random_seen_ids' : `reading_random_seen_ids_${owner}`;
      const lastKey = owner === 'guest' ? 'reading_last_article_id' : `reading_last_article_id_${owner}`;
      localStorage.setItem(readKey, JSON.stringify([...this.readArticles]));
      localStorage.setItem(seenKey, JSON.stringify([...this.randomSeenIds]));
      if (this.lastArticleId) localStorage.setItem(lastKey, this.lastArticleId);
    } catch { }
  }

  _syncReadingToCloud(exact = true) {
    if (!getCurrentUserEmail()) return;
    queueCloudAppStateSave('reading', {
      completedArticles: [...this.readArticles],
      randomSeenIds: [...this.randomSeenIds],
      lastArticleId: this.lastArticleId || '',
      _exactCompleted: exact,
      _exactSeen: exact,
      updatedAt: Date.now()
    }, { immediate: true });
  }

  async loadArticlesData() {
    try {
      const [resData, resDict] = await Promise.all([
        fetch('/reading_practice_data.json?v=20261215_v3', { cache: 'no-cache' }).then(r => r.ok ? r.json() : []).catch(() => []),
        fetch('/reading_vocab_dict.json?v=20261215').then(r => r.ok ? r.json() : {}).catch(() => ({}))
      ]);
      this.articles = resData;
      this.vocabDict = resDict;
      const b = document.getElementById('rd-catalog-badge-count');
      if (b) b.textContent = this.articles.length;
    } catch (e) {
      console.error('Failed to load reading data:', e);
    }
  }

  applyURLParams() {
    const params = new URLSearchParams(window.location.search);
    const lvl = params.get('level');
    const cat = params.get('category');
    const id = params.get('id');
    const tab = params.get('tab');
    const view = params.get('view');

    if (lvl) this.currentLevel = lvl;
    if (cat) this.currentCategory = cat;
    if (tab && ['read', 'quiz', 'write'].includes(tab)) this.activeTab = tab;
    if (id) {
      this.lastArticleId = id;
      this.currentView = 'workspace';
    }
    if (view === 'workspace' || view === 'catalog') this.currentView = view;
  }

  bindDOMEvents() {
    // View Switcher buttons (Danh sách bài / Đang đọc)
    const btnCatalog = document.getElementById('btn-view-catalog');
    const btnReader = document.getElementById('btn-view-reader');
    if (btnCatalog) {
      btnCatalog.addEventListener('click', () => this.switchView('catalog'));
    }
    if (btnReader) {
      btnReader.addEventListener('click', () => {
        if (!this.currentArticle && this.filteredArticles.length > 0) {
          this.selectArticle(this.filteredArticles[0]);
        }
        this.switchView('workspace');
      });
    }

    // Back to catalog button
    const backCatBtn = document.getElementById('rd-back-to-catalog-btn');
    if (backCatBtn) {
      backCatBtn.addEventListener('click', () => this.switchView('catalog'));
    }

    // Level chips
    document.querySelectorAll('#rd-level-chips .rd-chip-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetLvl = btn.getAttribute('data-level') || 'all';
        if (targetLvl !== 'all' && targetLvl !== 'HSK 1' && targetLvl !== '1' && typeof window.isUserVip === 'function' && !window.isUserVip()) {
          if (typeof window.requireVip === 'function') {
            return window.requireVip(`Bài đọc ${targetLvl}`);
          }
        }
        document.querySelectorAll('#rd-level-chips .rd-chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentLevel = targetLvl;
        this.applyFilters();
      });
    });

    // Category chips
    document.querySelectorAll('#rd-category-chips .rd-chip-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('#rd-category-chips .rd-chip-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentCategory = btn.getAttribute('data-category') || 'all';
        this.applyFilters();
      });
    });

    // Search Input
    const searchInput = document.getElementById('rd-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = (e.target.value || '').trim().toLowerCase();
        this.applyFilters();
      });
    }

    // Article select dropdown
    const selectEl = document.getElementById('rd-article-select');
    if (selectEl) {
      selectEl.addEventListener('change', (e) => {
        const id = e.target.value;
        const found = this.articles.find(a => a.id === id);
        if (found) this.selectArticle(found);
      });
    }

    // Prev / Next article buttons
    const prevBtn = document.getElementById('rd-prev-article-btn');
    const nextBtn = document.getElementById('rd-next-article-btn');
    if (prevBtn) prevBtn.addEventListener('click', () => this.navigateArticle(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => this.navigateArticle(1));

    const randomBtn = document.getElementById('rd-random-article-btn');
    const wsRandomBtn = document.getElementById('rd-workspace-random-btn');
    if (randomBtn) randomBtn.addEventListener('click', () => this.openRandomArticle());
    if (wsRandomBtn) wsRandomBtn.addEventListener('click', () => this.openRandomArticle());

    // Continue study button
    const continueBtn = document.getElementById('rd-continue-study-btn');
    if (continueBtn) {
      continueBtn.addEventListener('click', () => {
        if (this.lastArticleId) {
          const found = this.articles.find(a => a.id === this.lastArticleId);
          if (found) {
            this.selectArticle(found);
            this.switchView('workspace');
            this.showToast(`Đã mở bài: ${found.title_vi || found.title_zh}`);
            return;
          }
        }
        const unread = this.articles.find(a => !this.readArticles.has(a.id));
        if (unread) {
          this.selectArticle(unread);
          this.switchView('workspace');
          this.showToast(`Đọc bài tiếp theo: ${unread.title_vi || unread.title_zh}`);
        } else if (this.articles[0]) {
          this.selectArticle(this.articles[0]);
          this.switchView('workspace');
        }
      });
    }

    // Main Mode Tabs (Đọc - Trả lời câu hỏi - Luyện viết)
    document.querySelectorAll('.rd-mode-tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = btn.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // Audio Play / Pause
    const playBtn = document.getElementById('rd-audio-play-btn');
    if (playBtn) {
      playBtn.addEventListener('click', () => this.toggleAudio());
    }

    // Audio Speed
    const speedBtn = document.getElementById('rd-audio-speed-btn');
    if (speedBtn) {
      speedBtn.addEventListener('click', () => {
        const speeds = [0.75, 1.0, 1.25];
        const curIdx = speeds.indexOf(this.audioSpeed);
        this.audioSpeed = speeds[(curIdx + 1) % speeds.length];
        speedBtn.textContent = `${this.audioSpeed}x`;
        if (this.isPlaying) {
          this.stopAudio();
          this.playAudio();
        }
        this.showToast(`Tốc độ phát: ${this.audioSpeed}x`);
      });
    }

    // Audio timeline click to seek
    const timelineEl = document.getElementById('rd-audio-timeline');
    if (timelineEl) {
      timelineEl.addEventListener('click', (e) => {
        const rect = timelineEl.getBoundingClientRect();
        const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const sentences = this.currentArticle?.sentences || [];
        if (sentences.length > 0) {
          const targetIdx = Math.min(sentences.length - 1, Math.floor(clickRatio * sentences.length));
          this.speakSentence(sentences[targetIdx].text_zh, targetIdx);
        }
      });
    }

    // Toggle Pinyin
    const pinyinBtn = document.getElementById('rd-toggle-pinyin-btn');
    if (pinyinBtn) {
      pinyinBtn.addEventListener('click', () => {
        this.showPinyin = !this.showPinyin;
        pinyinBtn.classList.toggle('active', this.showPinyin);
        const label = document.getElementById('rd-py-btn-text');
        if (label) label.textContent = this.showPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin';
        this.renderReadingContent();
        this.showToast(this.showPinyin ? 'Đã bật hiển thị Pinyin' : 'Đã ẩn Pinyin');
      });
    }

    // Mark as done buttons (top + bottom)
    const handleToggleMarkDone = () => {
      if (!this.currentArticle) return;
      if (this.readArticles.has(this.currentArticle.id)) {
        this.readArticles.delete(this.currentArticle.id);
        this.showToast('Đã bỏ đánh dấu hoàn thành');
      } else {
        this.readArticles.add(this.currentArticle.id);
        this.showToast('🎉 Đã đánh dấu hoàn thành bài đọc này!');
      }
      this.persistReadArticles();
    };

    const markDoneBtn = document.getElementById('rd-mark-done-btn');
    if (markDoneBtn) {
      markDoneBtn.addEventListener('click', handleToggleMarkDone);
    }

    const markDoneBottomBtn = document.getElementById('rd-mark-done-bottom-btn');
    if (markDoneBottomBtn) {
      markDoneBottomBtn.addEventListener('click', handleToggleMarkDone);
    }

    const nextRandomBottomBtn = document.getElementById('rd-next-random-bottom-btn');
    if (nextRandomBottomBtn) {
      nextRandomBottomBtn.addEventListener('click', () => {
        if (this.currentArticle && !this.readArticles.has(this.currentArticle.id)) {
          this.readArticles.add(this.currentArticle.id);
          this.persistReadArticles();
        }
        this.openRandomArticle();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Font size inc / dec
    const fontIncBtn = document.getElementById('rd-font-inc-btn');
    const fontDecBtn = document.getElementById('rd-font-dec-btn');
    if (fontIncBtn) {
      fontIncBtn.addEventListener('click', () => {
        this.fontSizeRem = Math.min(2.4, this.fontSizeRem + 0.15);
        const bodyEl = document.getElementById('rd-chinese-body');
        if (bodyEl) bodyEl.style.fontSize = `${this.fontSizeRem}rem`;
      });
    }
    if (fontDecBtn) {
      fontDecBtn.addEventListener('click', () => {
        this.fontSizeRem = Math.max(1.0, this.fontSizeRem - 0.15);
        const bodyEl = document.getElementById('rd-chinese-body');
        if (bodyEl) bodyEl.style.fontSize = `${this.fontSizeRem}rem`;
      });
    }

    // Translation Accordion toggle
    const transHeader = document.getElementById('rd-translation-header');
    if (transHeader) {
      transHeader.addEventListener('click', () => {
        const box = document.getElementById('rd-translation-accordion');
        if (box) box.classList.toggle('open');
      });
    }

    // Sidebar Accordions toggle
    ['inspector', 'vocab', 'idiom', 'phrase'].forEach(key => {
      const header = document.getElementById(`rd-side-${key}-header`);
      if (header) {
        header.addEventListener('click', () => {
          const card = document.getElementById(`rd-side-${key}-card`);
          if (card) card.classList.toggle('open');
        });
      }
    });

    // Dictionary Quick Search Box
    const searchDictInput = document.getElementById('rd-search-dict-input');
    const searchDictBtn = document.getElementById('rd-search-dict-btn');
    const handleSearchDict = () => {
      if (searchDictInput && searchDictInput.value.trim()) {
        this.inspectWord(searchDictInput.value.trim());
      }
    };
    if (searchDictBtn) searchDictBtn.addEventListener('click', handleSearchDict);
    if (searchDictInput) {
      searchDictInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleSearchDict();
      });
    }

    // Typing Mode: Hide Pinyin Checkbox
    const hidePyChk = document.getElementById('rd-hide-pinyin-chk');
    if (hidePyChk) {
      hidePyChk.addEventListener('change', (e) => {
        this.hideTypingPinyin = e.target.checked;
        const pinyinLine = document.getElementById('rd-cur-ghost-pinyin-text');
        if (pinyinLine) pinyinLine.style.opacity = this.hideTypingPinyin ? '0' : '1';
      });
    }

    // Typing Input Box
    const typingInput = document.getElementById('rd-typing-input-box');
    if (typingInput) {
      typingInput.addEventListener('input', (e) => this.handleTypingInput(e));
      typingInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.advanceTypingSentence();
        }
      });
    }
  }

  switchView(viewName) {
    this.currentView = viewName;
    if (viewName === 'workspace' && this.currentArticle) {
      this.randomSeenIds.add(this.currentArticle.id);
      this.persistRandomSeen();
    }
    const catSec = document.getElementById('rd-catalog-view-section');
    const workSec = document.getElementById('rd-workspace-view-section');
    const btnCat = document.getElementById('btn-view-catalog');
    const btnRead = document.getElementById('btn-view-reader');

    if (btnCat) btnCat.classList.toggle('active', viewName === 'catalog');
    if (btnRead) btnRead.classList.toggle('active', viewName === 'workspace');

    if (catSec) catSec.style.display = (viewName === 'catalog') ? 'flex' : 'none';
    if (workSec) workSec.style.display = (viewName === 'workspace') ? 'flex' : 'none';

    if (viewName === 'workspace') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  renderFilterPills() {
    document.querySelectorAll('#rd-level-chips .rd-chip-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-level') === this.currentLevel);
    });
    document.querySelectorAll('#rd-category-chips .rd-chip-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-category') === this.currentCategory);
    });
  }

  applyFilters() {
    this.filteredArticles = this.articles.filter(a => {
      if (this.currentLevel !== 'all' && a.level !== this.currentLevel) return false;
      if (this.currentCategory !== 'all' && a.category !== this.currentCategory) return false;
      if (this.searchQuery) {
        const query = this.searchQuery;
        const matchTitle = (a.title_zh && a.title_zh.toLowerCase().includes(query)) || (a.title_vi && a.title_vi.toLowerCase().includes(query));
        const matchContent = a.content_zh && a.content_zh.toLowerCase().includes(query);
        const matchVocab = Array.isArray(a.vocabulary) && a.vocabulary.some(v => v.word.includes(query) || (v.meaning && v.meaning.toLowerCase().includes(query)));
        if (!matchTitle && !matchContent && !matchVocab) return false;
      }
      return true;
    });

    const matchCountEl = document.getElementById('rd-matching-count-val');
    if (matchCountEl) matchCountEl.textContent = this.filteredArticles.length;

    this.renderCatalogGrid();
    this.renderArticleDropdown();

    if (this.filteredArticles.length > 0) {
      const stillThere = this.filteredArticles.find(a => this.currentArticle && a.id === this.currentArticle.id);
      if (stillThere) {
        this.selectArticle(stillThere, false);
      } else {
        const matchingLast = this.filteredArticles.find(a => a.id === this.lastArticleId);
        this.selectArticle(matchingLast || this.filteredArticles[0], false);
      }
    } else {
      this.currentArticle = null;
      this.renderEmptyState();
    }

    this.updateHeaderStats();
  }

  // -------------------------------------------------------------
  // VIEW MODE A: RENDER ARTICLE CATALOG GRID (DÀN RA NHƯ SHADOWING)
  // -------------------------------------------------------------

  persistReadArticles() {
    this._saveLocalReadingSnapshot();
    this._syncReadingToCloud(true);
    this.updateHeaderStats();
    this.updateMarkDoneButton();
    this.renderArticleDropdown();
    this.renderCatalogGrid();
  }

  persistRandomSeen() {
    this._saveLocalReadingSnapshot();
    this._syncReadingToCloud(true);
  }

  openRandomArticle() {
    const basePool = this.filteredArticles.length > 0 ? this.filteredArticles : this.articles;
    if (!basePool || basePool.length === 0) {
      this.showToast('Không có bài đọc nào trong bộ lọc hiện tại!');
      return;
    }
    const isVip = typeof window.isUserVip === 'function' ? window.isUserVip() : true;
    const accessible = basePool.filter(a => {
      const isFree = a.level === 'HSK 1' || a.level === '1' || a.level === 'HSK1';
      return isVip || isFree;
    });
    const pool = accessible.length > 0 ? accessible : basePool;
    const curId = this.currentArticle ? this.currentArticle.id : null;

    // 1. Prioritize articles not yet marked as read AND not recently shown by random
    const unreadUnseen = pool.filter(a => !this.readArticles.has(a.id) && !this.randomSeenIds.has(a.id) && a.id !== curId);
    // 2. Next: any unread article in current filter (reset seen history for this pool if all unread were already previewed)
    const unreadAll = pool.filter(a => !this.readArticles.has(a.id) && a.id !== curId);
    // 3. Fallback when 100% of filtered articles are already read: cycle through unseen articles without repeating
    let pickPool = unreadUnseen;
    let allReadInPool = false;

    if (pickPool.length === 0 && unreadAll.length > 0) {
      pool.forEach(a => this.randomSeenIds.delete(a.id));
      pickPool = unreadAll;
    } else if (pickPool.length === 0) {
      allReadInPool = true;
      const unseenRead = pool.filter(a => !this.randomSeenIds.has(a.id) && a.id !== curId);
      if (unseenRead.length > 0) {
        pickPool = unseenRead;
      } else {
        pool.forEach(a => this.randomSeenIds.delete(a.id));
        const others = pool.filter(a => a.id !== curId);
        pickPool = others.length > 0 ? others : pool;
      }
    }

    const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
    if (!chosen) return;

    this.randomSeenIds.add(chosen.id);
    this.persistRandomSeen();

    this.selectArticle(chosen);
    this.switchView('workspace');

    const remainingUnread = pool.filter(a => !this.readArticles.has(a.id) && a.id !== chosen.id).length;
    if (allReadInPool) {
      this.showToast(`🎉 Bạn đã đọc hết mục này! Ôn lại bài: ${chosen.title_vi || chosen.title_zh}`);
    } else {
      this.showToast(`🎲 Bài ngẫu nhiên (còn ${remainingUnread} bài chưa đọc): ${chosen.title_vi || chosen.title_zh}`);
    }
  }

  renderCatalogGrid() {
    const grid = document.getElementById('rd-catalog-cards-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (this.filteredArticles.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--rd-text-muted);">
          <i class="fa-solid fa-book-open" style="font-size: 2.5rem; margin-bottom: 12px; color: var(--rd-accent);"></i>
          <div style="font-size: 1.1rem; font-weight: 800;">Không tìm thấy bài đọc nào phù hợp với bộ lọc</div>
          <p style="font-size: 0.85rem; margin-top: 6px;">Hãy thử chọn cấp độ khác hoặc từ khóa tìm kiếm khác</p>
        </div>
      `;
      return;
    }

    const isDark = document.documentElement.classList.contains('dark');
    const catColors = isDark ? {
      daily: 'linear-gradient(135deg, #7c2d12 0%, #9a3412 45%, #ea580c 100%)',
      textbook: 'linear-gradient(135deg, #082f49 0%, #075985 45%, #0284c7 100%)',
      hskk: 'linear-gradient(135deg, #500724 0%, #9d174d 45%, #db2777 100%)',
      idiom: 'linear-gradient(135deg, #2e1065 0%, #5b21b6 45%, #8b5cf6 100%)',
      fairy_tale: 'linear-gradient(135deg, #022c22 0%, #065f46 45%, #10b981 100%)',
      news: 'linear-gradient(135deg, #450a0a 0%, #991b1b 45%, #ef4444 100%)'
    } : {
      daily: 'linear-gradient(135deg, #fb923c 0%, #f97316 50%, #ea580c 100%)',
      textbook: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 50%, #0369a1 100%)',
      hskk: 'linear-gradient(135deg, #f472b6 0%, #ec4899 50%, #db2777 100%)',
      idiom: 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 50%, #7c3aed 100%)',
      fairy_tale: 'linear-gradient(135deg, #34d399 0%, #10b981 50%, #059669 100%)',
      news: 'linear-gradient(135deg, #f87171 0%, #ef4444 50%, #dc2626 100%)'
    };

    const catIcons = {
      daily: 'fa-sun',
      textbook: 'fa-book-bookmark',
      hskk: 'fa-microphone-lines',
      idiom: 'fa-feather',
      fairy_tale: 'fa-wand-magic-sparkles',
      news: 'fa-newspaper'
    };

    const catCovers = {
      daily: '/assets/reading_daily.jpg',
      textbook: '/assets/reading_textbook.jpg',
      hskk: '/assets/reading_hskk.jpg',
      idiom: '/assets/reading_idiom.jpg',
      fairy_tale: '/assets/reading_fairy_tale.jpg',
      news: '/assets/reading_news.jpg'
    };

    this.filteredArticles.forEach((article) => {
      const isDone = this.readArticles.has(article.id);
      const card = document.createElement('div');
      card.className = 'rd-card-article';
      card.dataset.id = article.id;

      const coverImg = article.image || catCovers[article.category] || '/assets/reading_daily.jpg';
      const fallbackBg = catColors[article.category] || (isDark ? 'linear-gradient(135deg, #082f49, #0284c7)' : 'linear-gradient(135deg, #38bdf8, #0284c7)');
      const catIcon = catIcons[article.category] || 'fa-book-open';
      const vocabCount = Array.isArray(article.vocabulary) ? article.vocabulary.length : 0;

      const isFree = article.level === 'HSK 1' || article.level === '1' || article.level === 'HSK1';
      const isVipLocked = !isFree && typeof window.isUserVip === 'function' && !window.isUserVip();
      const vipBadgeHtml = isVipLocked ? `<span class="rd-badge-vip" style="background: rgba(245, 158, 11, 0.95); color: #000; font-weight: 800; font-size: 0.7rem; padding: 2px 7px; border-radius: 999px;"><i class="fa-solid fa-crown"></i> VIP</span>` : '';

      card.innerHTML = `
        <div class="rd-card-banner" style="background-image: url('${coverImg}'), ${fallbackBg};">
          <div class="rd-card-banner-overlay"></div>
          <div class="rd-card-banner-top">
            <span class="rd-badge-lvl">${article.level}</span>
            ${vipBadgeHtml}
            ${isDone ? '<span class="rd-badge-done"><i class="fa-solid fa-circle-check"></i> Đã đọc</span>' : ''}
          </div>
          <div class="rd-card-category-tag">
            <i class="fa-solid ${catIcon}"></i> ${article.category_name || 'Bài đọc'}
          </div>
        </div>

        <div class="rd-card-body">
          <div class="rd-card-title-zh">${article.title_zh}</div>
          <div class="rd-card-title-vi">${article.title_vi || ''}</div>
        </div>

        <div class="rd-card-footer">
          <div class="rd-card-meta">
            <span><i class="fa-solid fa-book-bookmark" style="color: var(--rd-accent);"></i> ${vocabCount} từ</span>
          </div>
          <button type="button" class="rd-card-btn-action" title="Đọc bài này">
            ${isVipLocked ? 'VIP <i class="fa-solid fa-crown"></i>' : 'Đọc <i class="fa-solid fa-arrow-right"></i>'}
          </button>
        </div>
      `;

      card.addEventListener('click', () => {
        this.selectArticle(article);
        this.switchView('workspace');
      });

      grid.appendChild(card);
    });
  }

  renderArticleDropdown() {
    const selectEl = document.getElementById('rd-article-select');
    if (!selectEl) return;
    selectEl.innerHTML = '';

    if (this.filteredArticles.length === 0) {
      selectEl.innerHTML = '<option value="">Không có bài đọc</option>';
      return;
    }

    this.filteredArticles.forEach((a) => {
      const opt = document.createElement('option');
      opt.value = a.id;
      const isDone = this.readArticles.has(a.id) ? '✅ ' : '';
      opt.textContent = `${isDone}[${a.level}] ${a.title_zh}`;
      selectEl.appendChild(opt);
    });

    if (this.currentArticle) {
      selectEl.value = this.currentArticle.id;
    }
  }

  selectArticle(article, shouldUpdateUI = true) {
    if (!article) return;
    const isFree = article.level === 'HSK 1' || article.level === '1' || article.level === 'HSK1';
    if (!isFree && typeof window.isUserVip === 'function' && !window.isUserVip()) {
      if (typeof window.requireVip === 'function') {
        window.requireVip(`Bài đọc ${article.level}`);
      }
      return;
    }
    this.currentArticle = article;
    this.lastArticleId = article.id;
    this._saveLocalReadingSnapshot();
    if (shouldUpdateUI && this.currentView === 'workspace') {
      this.randomSeenIds.add(article.id);
      this.persistRandomSeen();
    }

    const selectEl = document.getElementById('rd-article-select');
    if (selectEl && selectEl.value !== article.id) {
      selectEl.value = article.id;
    }

    this.stopAudio();
    this.removeFloatingInspector();
    const emptyTip = document.getElementById('rd-inspector-empty-tip');
    const resultBox = document.getElementById('rd-inspector-result');
    if (emptyTip) emptyTip.style.display = 'block';
    if (resultBox) resultBox.style.display = 'none';

    this.quizAnswers = {};
    this.renderArtBanner();
    this.renderReadingContent();
    this.renderTranslation();
    this.renderSidebarData();
    this.renderQuizMode();
    this.renderTypingMode();
    this.updateMarkDoneButton();
    this.updateNavButtons();
  }

  navigateArticle(direction) {
    if (this.filteredArticles.length === 0 || !this.currentArticle) return;
    const curIdx = this.filteredArticles.findIndex(a => a.id === this.currentArticle.id);
    if (curIdx === -1) return;
    const nextIdx = curIdx + direction;
    if (nextIdx >= 0 && nextIdx < this.filteredArticles.length) {
      this.selectArticle(this.filteredArticles[nextIdx]);
    }
  }

  updateNavButtons() {
    const curIdx = this.filteredArticles.findIndex(a => this.currentArticle && a.id === this.currentArticle.id);
    const prevBtn = document.getElementById('rd-prev-article-btn');
    const nextBtn = document.getElementById('rd-next-article-btn');
    if (prevBtn) prevBtn.disabled = (curIdx <= 0);
    if (nextBtn) nextBtn.disabled = (curIdx >= this.filteredArticles.length - 1 || curIdx === -1);
  }

  updateHeaderStats() {
    const readVal = document.getElementById('rd-read-count-val');
    const totalVal = document.getElementById('rd-total-count-val');
    if (readVal) readVal.textContent = this.readArticles.size;
    if (totalVal) totalVal.textContent = this.articles.length;
  }

  updateMarkDoneButton() {
    if (!this.currentArticle) return;
    const isDone = this.readArticles.has(this.currentArticle.id);

    const btn = document.getElementById('rd-mark-done-btn');
    if (btn) {
      btn.classList.toggle('active', isDone);
      btn.innerHTML = isDone
        ? '<i class="fa-solid fa-circle-check" style="color:#10b981;"></i> <span id="rd-done-btn-text">Đã đọc xong</span>'
        : '<i class="fa-regular fa-circle-check"></i> <span id="rd-done-btn-text">Đánh dấu đã đọc</span>';
    }

    const bottomBtn = document.getElementById('rd-mark-done-bottom-btn');
    if (bottomBtn) {
      bottomBtn.classList.toggle('is-done', isDone);
      bottomBtn.innerHTML = isDone
        ? '<i class="fa-solid fa-circle-check"></i> <span>Đã hoàn thành bài đọc này</span>'
        : '<i class="fa-regular fa-circle-check"></i> <span>Đánh dấu đã đọc bài này</span>';
    }
  }

  switchTab(tabKey) {
    this.activeTab = tabKey;
    document.querySelectorAll('.rd-mode-tab-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabKey);
    });

    const panes = {
      read: document.getElementById('view-mode-read'),
      quiz: document.getElementById('view-mode-quiz'),
      write: document.getElementById('view-mode-write')
    };

    Object.keys(panes).forEach(k => {
      if (panes[k]) panes[k].style.display = (k === tabKey ? 'block' : 'none');
    });

    if (tabKey === 'write') {
      const inp = document.getElementById('rd-typing-input-box');
      if (inp) inp.focus();
    }
  }

  // -------------------------------------------------------------
  // RENDERING FUNCTIONS
  // -------------------------------------------------------------

  renderArtBanner() {
    const a = this.currentArticle;
    if (!a) return;

    const tagEl = document.getElementById('rd-art-tag');
    const titleZhEl = document.getElementById('rd-art-title-zh');
    const titleViEl = document.getElementById('rd-art-title-vi');
    const bannerEl = document.getElementById('rd-art-banner');

    const catIcons = {
      daily: 'fa-sun',
      textbook: 'fa-book-bookmark',
      hskk: 'fa-microphone-lines',
      idiom: 'fa-feather',
      fairy_tale: 'fa-wand-magic-sparkles',
      news: 'fa-newspaper'
    };

    const isDark = document.documentElement.classList.contains('dark');

    const catColors = isDark ? {
      daily: 'linear-gradient(135deg, #7c2d12 0%, #9a3412 45%, #ea580c 100%)',
      textbook: 'linear-gradient(135deg, #082f49 0%, #075985 45%, #0284c7 100%)',
      hskk: 'linear-gradient(135deg, #500724 0%, #9d174d 45%, #db2777 100%)',
      idiom: 'linear-gradient(135deg, #2e1065 0%, #5b21b6 45%, #8b5cf6 100%)',
      fairy_tale: 'linear-gradient(135deg, #022c22 0%, #065f46 45%, #10b981 100%)',
      news: 'linear-gradient(135deg, #450a0a 0%, #991b1b 45%, #ef4444 100%)'
    } : {
      daily: 'linear-gradient(135deg, #fb923c 0%, #f97316 50%, #ea580c 100%)',
      textbook: 'linear-gradient(135deg, #38bdf8 0%, #0284c7 50%, #0369a1 100%)',
      hskk: 'linear-gradient(135deg, #f472b6 0%, #ec4899 50%, #db2777 100%)',
      idiom: 'linear-gradient(135deg, #a78bfa 0%, #8b5cf6 50%, #7c3aed 100%)',
      fairy_tale: 'linear-gradient(135deg, #34d399 0%, #10b981 50%, #059669 100%)',
      news: 'linear-gradient(135deg, #f87171 0%, #ef4444 50%, #dc2626 100%)'
    };

    if (tagEl) {
      tagEl.innerHTML = `<i class="fa-solid ${catIcons[a.category] || 'fa-book-open'}"></i> ${a.level} • ${a.category_name || 'BÀI ĐỌC'}`;
    }
    if (titleZhEl) titleZhEl.textContent = a.title_zh;
    if (titleViEl) titleViEl.textContent = a.title_vi || a.title_zh;
    if (bannerEl) {
      bannerEl.style.background = catColors[a.category] || (isDark ? 'linear-gradient(135deg, #1e293b, #334155)' : 'linear-gradient(135deg, #0284c7, #0369a1)');
    }

    const catCovers = {
      daily: '/assets/reading_daily.jpg',
      textbook: '/assets/reading_textbook.jpg',
      hskk: '/assets/reading_hskk.jpg',
      idiom: '/assets/reading_idiom.jpg',
      fairy_tale: '/assets/reading_fairy_tale.jpg',
      news: '/assets/reading_news.jpg'
    };
    const illusBox = document.getElementById('rd-article-illustration');
    const illusImg = document.getElementById('rd-article-illustration-img');
    const coverImg = a.image || catCovers[a.category] || '';
    if (illusBox && illusImg) {
      if (coverImg) {
        illusImg.src = coverImg;
        illusImg.alt = a.title_vi || a.title_zh || 'Minh họa bài đọc';
        illusBox.style.display = 'flex';
      } else {
        illusBox.style.display = 'none';
      }
    }
  }

  renderReadingContent() {
    const a = this.currentArticle;
    const bodyEl = document.getElementById('rd-chinese-body');
    if (!bodyEl || !a) return;

    bodyEl.innerHTML = '';
    const sentences = Array.isArray(a.sentences) && a.sentences.length > 0
      ? a.sentences
      : a.content_zh.split(/(?<=[。！？\n])/g).map((s, idx) => ({ index: idx, text_zh: s.trim(), pinyin: '', tokens: [] })).filter(s => s.text_zh);

    sentences.forEach((sObj, sIdx) => {
      const sSpan = document.createElement('span');
      sSpan.className = 'rd-chinese-sentence';
      sSpan.dataset.sidx = sIdx;
      sSpan.title = 'Nhấp đúp để nghe câu này';

      if (Array.isArray(sObj.tokens) && sObj.tokens.length > 0) {
        sObj.tokens.forEach(t => {
          const isPunct = /^[，。！？；：、“”‘’（）《》\s\-_~`.,!?:;]+$/.test(t.word);
          if (isPunct) {
            sSpan.appendChild(document.createTextNode(t.word));
          } else {
            const tokenSpan = document.createElement('span');
            tokenSpan.className = 'rd-word-token';
            tokenSpan.dataset.word = t.word;
            tokenSpan.title = `Bấm để tra từ "${t.word}"`;

            if (this.showPinyin && t.pinyin && t.pinyin.trim()) {
              tokenSpan.innerHTML = `<ruby>${t.word}<rt style="font-size:0.75rem;color:var(--rd-accent);user-select:none;">${t.pinyin}</rt></ruby>`;
            } else {
              tokenSpan.textContent = t.word;
            }

            tokenSpan.addEventListener('click', (e) => {
              e.stopPropagation();
              this.inspectWord(t.word, e, t);
            });

            sSpan.appendChild(tokenSpan);
          }
        });
      } else {
        sSpan.textContent = sObj.text_zh;
      }

      sSpan.addEventListener('dblclick', () => {
        this.speakSentence(sObj.text_zh, sIdx);
      });

      bodyEl.appendChild(sSpan);
      bodyEl.appendChild(document.createTextNode(' '));
    });

    bodyEl.onmouseup = (e) => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      if (text && /[\u4e00-\u9fa5]/.test(text) && text.length <= 15) {
        this.inspectWord(text, e);
      }
    };
  }

  normalizePinyin(py) {
    if (!py) return '';
    return py.toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[üǖǘǚǜ]/g, 'v')
      .replace(/\s+/g, '');
  }

  searchDictionary(query) {
    if (!query || !this.vocabDict) return null;
    const q = query.trim();
    if (!q) return null;

    // 1. Exact match Hanzi
    if (this.vocabDict[q]) return this.vocabDict[q];

    // 2. Normalized without punctuation
    const cleanQ = q.replace(/[.,!?:;="\'"()[\]{}，。！？；：\s\-_~`]/g, '');
    if (this.vocabDict[cleanQ]) return this.vocabDict[cleanQ];

    // 3. Pinyin match (e.g. nihao, ni hao, nǐ hǎo)
    const normQ = this.normalizePinyin(q);
    const pinyinMatch = Object.values(this.vocabDict).find(entry => {
      return this.normalizePinyin(entry.pinyin) === normQ;
    });
    if (pinyinMatch) return pinyinMatch;

    // 4. Starts with Hanzi (only for 2+ characters to prevent single character grabbing arbitrary words)
    if (cleanQ.length >= 2) {
      const prefixMatch = Object.values(this.vocabDict).find(entry => entry.word && entry.word.startsWith(cleanQ));
      if (prefixMatch) return prefixMatch;
    }

    // 5. Pinyin startsWith (at least 2 chars)
    if (normQ.length >= 2) {
      const pinyinPrefixMatch = Object.values(this.vocabDict).find(entry => {
        return entry.pinyin && this.normalizePinyin(entry.pinyin).startsWith(normQ);
      });
      if (pinyinPrefixMatch) return pinyinPrefixMatch;
    }

    return null;
  }

  inspectWord(word, e = null, tokenMeta = null) {
    if (!word) return;
    const cleanWord = word.trim();
    if (!cleanWord) return;

    this.activeInspectedWord = cleanWord;

    document.querySelectorAll('.rd-word-token').forEach(el => {
      if (el.dataset.word === cleanWord) {
        el.classList.add('active-inspected');
      } else {
        el.classList.remove('active-inspected');
      }
    });

    let entry = this.searchDictionary(cleanWord);

    if (!entry && this.currentArticle) {
      const allNotes = [
        ...(this.currentArticle.vocabulary || []),
        ...(this.currentArticle.idioms || []),
        ...(this.currentArticle.fixed_phrases || [])
      ];
      const match = allNotes.find(n => n.word === cleanWord || (cleanWord.length > 1 && (n.word.includes(cleanWord) || cleanWord.includes(n.word))));
      if (match) {
        entry = {
          word: match.word,
          pinyin: match.pinyin,
          meaning: match.meaning,
          pos: 'Từ trong bài',
          level: this.currentArticle.level || 'Bài học',
          example_zh: match.example_zh || '',
          example_vi: match.example_vi || ''
        };
      }
    }

    const posWords = ['Danh từ', 'Động từ', 'Tính từ', 'Phó từ', 'Đại từ', 'Lượng từ', 'Giới từ', 'Liên từ', 'Trợ từ', 'Thán từ', 'Số từ'];
    if (!entry && tokenMeta && (tokenMeta.pinyin || tokenMeta.meaning)) {
      const isPos = posWords.includes(tokenMeta.meaning?.trim());
      entry = {
        word: cleanWord,
        pinyin: tokenMeta.pinyin,
        meaning: isPos ? 'Đang tra nghĩa...' : (tokenMeta.meaning || 'Nghĩa từ vựng trong bài đọc'),
        pos: isPos ? tokenMeta.meaning : 'Từ vựng',
        level: this.currentArticle?.level || 'HSK'
      };
    }

    if (!entry && cleanWord.length > 1 && this.vocabDict) {
      const subEntries = [];
      for (const ch of cleanWord) {
        const found = this.searchDictionary(ch);
        if (found) subEntries.push(found);
      }
      if (subEntries.length > 0) {
        entry = {
          word: cleanWord,
          pinyin: subEntries.map(s => s.pinyin).join(' '),
          pos: 'Từ ghép',
          meaning: subEntries.map(s => `${s.word} (${s.pinyin}): ${s.meaning}`).join('; '),
          level: this.currentArticle?.level || 'Mở rộng'
        };
      }
    }

    if (!entry) {
      entry = {
        word: cleanWord,
        pinyin: tokenMeta?.pinyin || '',
        meaning: 'Đang tra cứu từ điển...',
        pos: 'Hán tự',
        level: 'Mở rộng'
      };
    }

    // Call backend dictionary lookup if meaning is incomplete or missing
    if (!entry.meaning || entry.meaning.includes('Đang') || entry.pos === 'Từ ghép') {
      fetch('/api/dict/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: cleanWord })
      })
      .then(r => r.json())
      .then(data => {
        if (data && data.success && this.activeInspectedWord === cleanWord) {
          if (data.meaning) {
            const meanEl = document.getElementById('rd-insp-meaning');
            if (meanEl) meanEl.textContent = data.meaning;
            entry.meaning = data.meaning;
          }
          if (data.pinyin) {
            const pyEl = document.getElementById('rd-insp-py');
            if (pyEl && (!entry.pinyin || entry.pinyin === cleanWord)) {
              pyEl.textContent = `[${data.pinyin}]`;
              entry.pinyin = data.pinyin;
            }
          }
          if (data.hskLevel) {
            const levelEl = document.getElementById('rd-insp-level');
            if (levelEl) levelEl.textContent = data.hskLevel;
          }
        }
      })
      .catch(() => {});
    }

    // 1. Update Sidebar Live Inspector Card
    const emptyTip = document.getElementById('rd-inspector-empty-tip');
    const resultBox = document.getElementById('rd-inspector-result');
    const zhEl = document.getElementById('rd-insp-zh');
    const pyEl = document.getElementById('rd-insp-py');
    const levelEl = document.getElementById('rd-insp-level');
    const posEl = document.getElementById('rd-insp-pos');
    const meanEl = document.getElementById('rd-insp-meaning');
    const exBox = document.getElementById('rd-insp-ex-box');
    const exZh = document.getElementById('rd-insp-ex-zh');
    const exPy = document.getElementById('rd-insp-ex-py');
    const exVi = document.getElementById('rd-insp-ex-vi');
    const noteBox = document.getElementById('rd-insp-note-box');
    const noteText = document.getElementById('rd-insp-note-text');
    const sideSpeakBtn = document.getElementById('rd-insp-side-speak-btn');

    if (emptyTip) emptyTip.style.display = 'none';
    if (resultBox) resultBox.style.display = 'flex';
    if (zhEl) zhEl.textContent = entry.word;
    if (pyEl) pyEl.textContent = entry.pinyin ? `[${entry.pinyin}]` : '';
    if (levelEl) levelEl.textContent = entry.level || 'HSK';
    if (posEl) posEl.textContent = entry.pos || '';
    if (meanEl) meanEl.textContent = entry.meaning || 'Nghĩa từ vựng';

    if (entry.example_zh && exBox && exZh && exVi) {
      exBox.style.display = 'flex';
      exZh.textContent = entry.example_zh;
      if (exPy) exPy.textContent = entry.example_py || '';
      exVi.textContent = entry.example_vi || '';
    } else if (exBox) {
      exBox.style.display = 'none';
    }

    if (entry.note && noteBox && noteText) {
      noteBox.style.display = 'block';
      noteText.textContent = `💡 ${entry.note}`;
    } else if (noteBox) {
      noteBox.style.display = 'none';
    }

    if (sideSpeakBtn) {
      sideSpeakBtn.onclick = (ev) => {
        ev.stopPropagation();
        this.speakText(entry.word);
      };
    }

    this.speakText(entry.word);

    // 2. Show Floating Popup near click position
    if (e) {
      this.showFloatingInspector(entry, e);
    }
  }

  showFloatingInspector(entry, e) {
    this.removeFloatingInspector();

    const popup = document.createElement('div');
    popup.id = 'rd-word-inspector-popup';
    popup.className = 'rd-word-inspector-popup';

    popup.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="display:flex;align-items:baseline;gap:8px;">
          <span style="font-family:var(--font-hanzi);font-size:1.4rem;font-weight:900;color:var(--rd-text-title);">${entry.word}</span>
          <span style="font-size:0.92rem;font-weight:800;color:var(--rd-accent);">${entry.pinyin ? `[${entry.pinyin}]` : ''}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="rd-item-speak-btn" id="rd-float-speak-btn" title="Nghe phát âm">
            <i class="fa-solid fa-volume-high"></i>
          </button>
          <button type="button" class="rd-item-speak-btn" id="rd-float-close-btn" title="Đóng" style="color:var(--rd-text-muted);">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-size:0.72rem;font-weight:800;background:var(--rd-accent-light);color:var(--rd-accent);padding:2px 8px;border-radius:6px;border:1px solid var(--rd-accent);">${entry.level || 'HSK'}</span>
        ${entry.pos ? `<span style="font-size:0.72rem;font-weight:700;color:var(--rd-text-muted);">${entry.pos}</span>` : ''}
      </div>
      <div style="font-size:0.92rem;font-weight:700;color:var(--rd-text-main);line-height:1.5;background:var(--rd-bg-card-sub);padding:8px 12px;border-radius:10px;border:1px solid var(--rd-border);">
        ${entry.meaning}
      </div>
      ${entry.example_zh ? `
        <div style="font-size:0.8rem;background:var(--rd-bg-input);padding:8px 10px;border-radius:8px;border:1px dashed var(--rd-border-sub);">
          <div style="font-weight:800;color:var(--rd-text-title);">${entry.example_zh}</div>
          <div style="color:var(--rd-text-sub);">${entry.example_vi || ''}</div>
        </div>
      ` : ''}
      ${entry.note ? `
        <div style="font-size:0.78rem;color:var(--rd-text-sub);background:rgba(2, 132, 199, 0.08);padding:6px 10px;border-radius:8px;border-left:3px solid var(--rd-accent);">
          💡 ${entry.note}
        </div>
      ` : ''}
    `;

    document.body.appendChild(popup);

    const rect = popup.getBoundingClientRect();
    let x = (e.clientX || (window.innerWidth / 2)) - 20;
    let y = (e.clientY || (window.innerHeight / 2)) + 15;

    if (x + rect.width > window.innerWidth - 20) {
      x = window.innerWidth - rect.width - 20;
    }
    if (y + rect.height > window.innerHeight - 20) {
      y = (e.clientY || 0) - rect.height - 15;
    }
    if (x < 15) x = 15;
    if (y < 15) y = 15;

    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;

    const spkBtn = popup.querySelector('#rd-float-speak-btn');
    if (spkBtn) spkBtn.onclick = (ev) => { ev.stopPropagation(); this.speakText(entry.word); };

    const clsBtn = popup.querySelector('#rd-float-close-btn');
    if (clsBtn) clsBtn.onclick = (ev) => { ev.stopPropagation(); this.removeFloatingInspector(); };

    const outsideListener = (ev) => {
      if (!popup.contains(ev.target)) {
        this.removeFloatingInspector();
        document.removeEventListener('click', outsideListener);
      }
    };
    setTimeout(() => {
      document.addEventListener('click', outsideListener);
    }, 100);
  }

  removeFloatingInspector() {
    const existing = document.getElementById('rd-word-inspector-popup');
    if (existing) existing.remove();
  }

  renderTranslation() {
    const a = this.currentArticle;
    const bodyEl = document.getElementById('rd-translation-body');
    if (bodyEl && a) {
      bodyEl.textContent = a.content_vi || 'Đang cập nhật bản dịch tiếng Việt...';
    }
  }

  renderSidebarData() {
    const a = this.currentArticle;
    if (!a) return;

    // 1. Vocab
    const vBadge = document.getElementById('rd-vocab-count-badge');
    const vBody = document.getElementById('rd-vocab-list-body');
    const vocabList = Array.isArray(a.vocabulary) ? a.vocabulary : [];
    if (vBadge) vBadge.textContent = vocabList.length;
    if (vBody) {
      vBody.innerHTML = '';
      if (vocabList.length === 0) {
        vBody.innerHTML = '<div style="padding:10px;color:var(--rd-text-muted);font-size:0.82rem;text-align:center;">Không có từ vựng riêng trong bài này.</div>';
      } else {
        vocabList.forEach(v => {
          const item = document.createElement('div');
          item.className = 'rd-item-card';
          item.innerHTML = `
            <div class="rd-item-top">
              <div>
                <span class="rd-item-zh">${v.word}</span>
                <span class="rd-item-py">[${v.pinyin}]</span>
              </div>
              <button type="button" class="rd-item-speak-btn" title="Nghe phát âm">
                <i class="fa-solid fa-volume-high"></i>
              </button>
            </div>
            <div class="rd-item-meaning">${v.meaning}</div>
          `;
          const sBtn = item.querySelector('.rd-item-speak-btn');
          if (sBtn) sBtn.onclick = (e) => { e.stopPropagation(); this.speakText(v.word); };
          item.onclick = () => this.speakText(v.word);
          vBody.appendChild(item);
        });
      }
    }

    // 2. Idioms
    const iBadge = document.getElementById('rd-idiom-count-badge');
    const iBody = document.getElementById('rd-idiom-list-body');
    const idiomList = Array.isArray(a.idioms) ? a.idioms : [];
    if (iBadge) iBadge.textContent = idiomList.length;
    if (iBody) {
      iBody.innerHTML = '';
      if (idiomList.length === 0) {
        iBody.innerHTML = '<div style="padding:10px;color:var(--rd-text-muted);font-size:0.82rem;text-align:center;">Bài đọc này không có thành ngữ 4 chữ.</div>';
      } else {
        idiomList.forEach(i => {
          const item = document.createElement('div');
          item.className = 'rd-item-card';
          item.innerHTML = `
            <div class="rd-item-top">
              <div>
                <span class="rd-item-zh" style="color:var(--rd-accent-gold);">${i.word}</span>
                <span class="rd-item-py" style="color:var(--rd-accent-gold);">[${i.pinyin}]</span>
              </div>
              <button type="button" class="rd-item-speak-btn" title="Nghe phát âm">
                <i class="fa-solid fa-volume-high"></i>
              </button>
            </div>
            <div class="rd-item-meaning">${i.meaning}</div>
          `;
          const sBtn = item.querySelector('.rd-item-speak-btn');
          if (sBtn) sBtn.onclick = (e) => { e.stopPropagation(); this.speakText(i.word); };
          item.onclick = () => this.speakText(i.word);
          iBody.appendChild(item);
        });
      }
    }

    // 3. Fixed Phrases / Quán dụng ngữ
    const pBadge = document.getElementById('rd-phrase-count-badge');
    const pBody = document.getElementById('rd-phrase-list-body');
    const phraseList = Array.isArray(a.fixed_phrases) ? a.fixed_phrases : [];
    if (pBadge) pBadge.textContent = phraseList.length;
    if (pBody) {
      pBody.innerHTML = '';
      if (phraseList.length === 0) {
        pBody.innerHTML = '<div style="padding:10px;color:var(--rd-text-muted);font-size:0.82rem;text-align:center;">Không có quán dụng ngữ trong bài này.</div>';
      } else {
        phraseList.forEach(p => {
          const item = document.createElement('div');
          item.className = 'rd-item-card';
          item.innerHTML = `
            <div class="rd-item-top">
              <div>
                <span class="rd-item-zh" style="color:var(--rd-accent-green);">${p.word}</span>
                <span class="rd-item-py" style="color:var(--rd-accent-green);">[${p.pinyin || ''}]</span>
              </div>
              <button type="button" class="rd-item-speak-btn" title="Nghe phát âm">
                <i class="fa-solid fa-volume-high"></i>
              </button>
            </div>
            <div class="rd-item-meaning">${p.meaning}</div>
          `;
          const sBtn = item.querySelector('.rd-item-speak-btn');
          if (sBtn) sBtn.onclick = (e) => { e.stopPropagation(); this.speakText(p.word); };
          item.onclick = () => this.speakText(p.word);
          pBody.appendChild(item);
        });
      }
    }
  }

  // -------------------------------------------------------------
  // TAB 2: COMPREHENSION QUIZ MODE
  // -------------------------------------------------------------

  renderQuizMode() {
    const a = this.currentArticle;
    const wrap = document.getElementById('rd-quiz-workspace');
    if (!wrap || !a) return;

    wrap.innerHTML = '';
    const questions = Array.isArray(a.questions) ? a.questions : [];

    if (questions.length === 0) {
      wrap.innerHTML = '<div style="text-align:center;padding:30px;color:var(--rd-text-muted);">Đang chuẩn bị câu hỏi trắc nghiệm cho bài học này...</div>';
      return;
    }

    // Shuffle options per question so correct answers are randomized across A/B/C/D
    const shuffledQuestions = questions.map((q) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      const origAnswerIdx = Number(q.answer_index) || 0;
      const tagged = opts.map((opt, idx) => ({ opt, isCorrect: idx === origAnswerIdx }));
      for (let i = tagged.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
      }
      return {
        ...q,
        options: tagged.map(t => t.opt),
        answer_index: Math.max(0, tagged.findIndex(t => t.isCorrect))
      };
    });

    shuffledQuestions.forEach((q, qIdx) => {
      const card = document.createElement('div');
      card.className = 'rd-quiz-card';

      const optHTML = q.options.map((opt, oIdx) => {
        const text = typeof opt === 'string' ? opt : (opt.text_zh || opt.text || '');
        return `
          <button type="button" class="rd-quiz-opt-btn" data-qidx="${qIdx}" data-oidx="${oIdx}">
            <span><span class="rd-quiz-opt-letter">${String.fromCharCode(65 + oIdx)}.</span>${text}</span>
            <i class="fa-regular fa-circle"></i>
          </button>
        `;
      }).join('');

      const questionText = q.question_zh || `第 ${qIdx + 1} 题`;

      card.innerHTML = `
        <div class="rd-quiz-q-title">
          <span>第 ${qIdx + 1} 题：</span>
          <div>${questionText}</div>
        </div>
        <div class="rd-quiz-options-list">${optHTML}</div>
        <div class="rd-quiz-explain-box" id="rd-explain-${qIdx}">
          💡 <strong>解析:</strong> ${q.explanation_vi || ''}
        </div>
      `;

      card.querySelectorAll('.rd-quiz-opt-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const oIdx = parseInt(btn.getAttribute('data-oidx'), 10);
          const isCorrect = (oIdx === q.answer_index);
          this.quizAnswers[qIdx] = oIdx;

          card.querySelectorAll('.rd-quiz-opt-btn').forEach(b => {
            b.disabled = true;
            const idx = parseInt(b.getAttribute('data-oidx'), 10);
            if (idx === q.answer_index) {
              b.classList.add('correct');
              b.querySelector('i').className = 'fa-solid fa-circle-check';
            }
          });

          if (!isCorrect) {
            btn.classList.add('wrong');
            btn.querySelector('i').className = 'fa-solid fa-circle-xmark';
          }

          const expBox = card.querySelector(`#rd-explain-${qIdx}`);
          if (expBox) expBox.style.display = 'block';

          if (isCorrect) {
            this.showToast('🎉 Chính xác!');
          } else {
            this.showToast('Chưa chính xác, hãy xem lại giải thích nhé!', true);
          }

          this.checkQuizCompletion(shuffledQuestions);
        });
      });

      wrap.appendChild(card);
    });
  }

  checkQuizCompletion(questions) {
    if (Object.keys(this.quizAnswers).length === questions.length) {
      let correctCount = 0;
      questions.forEach((q, idx) => {
        if (this.quizAnswers[idx] === q.answer_index) correctCount++;
      });

      const wrap = document.getElementById('rd-quiz-workspace');
      if (!wrap) return;

      const scoreBanner = document.createElement('div');
      scoreBanner.className = 'rd-quiz-card';
      scoreBanner.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.35))';
      scoreBanner.style.borderColor = '#10b981';
      scoreBanner.style.textAlign = 'center';
      scoreBanner.style.padding = '24px';
      scoreBanner.innerHTML = `
        <h3 style="font-size:1.3rem;font-weight:900;color:#059669;margin-bottom:8px;">
          🏆 Kết quả: Đúng ${correctCount} / ${questions.length} câu (${Math.round((correctCount / questions.length) * 100)}%)
        </h3>
        <p style="font-size:0.92rem;color:var(--rd-text-main);margin-bottom:14px;">
          ${correctCount === questions.length ? 'Xuất sắc! Bạn đã hiểu toàn bộ nội dung bài đọc.' : 'Rất tốt! Bạn có thể xem lại các phần giải thích ở trên.'}
        </p>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
          <button type="button" class="rd-continue-btn" id="rd-reset-quiz-btn">
            <i class="fa-solid fa-rotate-right"></i> Làm lại bài trắc nghiệm
          </button>
          <button type="button" class="rd-next-random-bottom-btn" id="rd-quiz-next-random-btn">
            <i class="fa-solid fa-shuffle"></i> Bài ngẫu nhiên tiếp theo
          </button>
        </div>
      `;

      wrap.appendChild(scoreBanner);

      const resetBtn = scoreBanner.querySelector('#rd-reset-quiz-btn');
      if (resetBtn) {
        resetBtn.onclick = () => {
          this.quizAnswers = {};
          this.renderQuizMode();
        };
      }

      const nextRandomQuizBtn = scoreBanner.querySelector('#rd-quiz-next-random-btn');
      if (nextRandomQuizBtn) {
        nextRandomQuizBtn.onclick = () => {
          if (this.currentArticle && !this.readArticles.has(this.currentArticle.id)) {
            this.readArticles.add(this.currentArticle.id);
            this.persistReadArticles();
          }
          this.switchTab('read');
          this.openRandomArticle();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        };
      }

      if (correctCount >= Math.ceil(questions.length * 0.6)) {
        this.readArticles.add(this.currentArticle.id);
        this.persistReadArticles();
      }
    }
  }

  // -------------------------------------------------------------
  // TAB 3: DICTATION & TYPING PRACTICE MODE (Ảnh 2)
  // -------------------------------------------------------------

  renderTypingMode() {
    const a = this.currentArticle;
    const container = document.getElementById('rd-ghost-text-container');
    const input = document.getElementById('rd-typing-input-box');
    if (!container || !a) return;

    this.typingSentenceIndex = 0;
    this.typingSentences = Array.isArray(a.sentences) && a.sentences.length > 0
      ? a.sentences
      : a.content_zh.split(/(?<=[。！？\n])/g).map((s, idx) => ({ index: idx, text_zh: s.trim(), pinyin: '' })).filter(s => s.text_zh);
    
    if (input) input.value = '';

    this.renderGhostSentences();
    this.updateTypingProgress();
  }

  renderGhostSentences() {
    const container = document.getElementById('rd-ghost-text-container');
    if (!container || !this.typingSentences) return;
    container.innerHTML = '';

    const currentObj = this.typingSentences[this.typingSentenceIndex] || { text_zh: '', pinyin: '' };
    const currentSentence = currentObj.text_zh || '';
    const currentPinyin = currentObj.pinyin || '';

    const block = document.createElement('div');
    block.className = 'rd-ghost-sentence-block';

    const isPunct = (ch) => /[.,!?:;="\'"()[\]{}，。！？；：\s\-_~`]/.test(ch);
    let cleanCharIdx = 0;
    const hanziSpanHTML = Array.from(currentSentence).map((ch) => {
      if (isPunct(ch)) {
        return `<span class="rd-char-span is-punct">${ch}</span>`;
      } else {
        const cIdx = cleanCharIdx++;
        const isTarget = (cIdx === 0);
        return `<span class="rd-char-span is-char${isTarget ? ' current-target' : ''}" data-cidx="${cIdx}">${ch}</span>`;
      }
    }).join('');

    block.innerHTML = `
      <div class="rd-ghost-pinyin-line" id="rd-cur-ghost-pinyin">
        <span style="color:var(--rd-text-muted);font-size:0.85rem;margin-right:8px;">[Câu ${this.typingSentenceIndex + 1}/${this.typingSentences.length}]:</span>
        <span id="rd-cur-ghost-pinyin-text" style="opacity:${this.hideTypingPinyin ? '0' : '1'};transition:opacity 0.2s;">
          ${currentPinyin || 'Pinyin'}
        </span>
      </div>
      <div class="rd-ghost-hanzi-line" id="rd-cur-ghost-hanzi">
        ${hanziSpanHTML}
      </div>
    `;

    container.appendChild(block);
  }

  handleTypingInput(e) {
    const val = (e.target.value || '').trim();
    if (!this.typingSentences) return;

    const curObj = this.typingSentences[this.typingSentenceIndex] || { text_zh: '', pinyin: '' };
    const curSentence = curObj.text_zh || '';
    const cleanCur = curSentence.replace(/[.,!?:;="\'"()[\]{}，。！？；：\s\-_~`]/g, '');
    const cleanVal = val.replace(/[.,!?:;="\'"()[\]{}，。！？；：\s\-_~`]/g, '');

    const charSpans = document.querySelectorAll('#rd-cur-ghost-hanzi .rd-char-span.is-char');
    let hasWrong = false;

    charSpans.forEach((span, idx) => {
      if (idx < cleanVal.length) {
        if (cleanVal[idx] === cleanCur[idx]) {
          span.className = 'rd-char-span is-char typed-correct';
        } else {
          span.className = 'rd-char-span is-char typed-wrong';
          hasWrong = true;
        }
      } else if (idx === cleanVal.length && !hasWrong) {
        span.className = 'rd-char-span is-char current-target';
      } else {
        span.className = 'rd-char-span is-char';
      }
    });

    const inputBox = e.target;
    if (hasWrong) {
      inputBox.classList.add('has-wrong-char');
      inputBox.classList.add('wrong-shake');
      setTimeout(() => inputBox.classList.remove('wrong-shake'), 300);
    } else {
      inputBox.classList.remove('has-wrong-char');
    }

    if (cleanVal.length > 0 && cleanCur.startsWith(cleanVal)) {
      if (cleanVal.length === cleanCur.length) {
        this.showToast('🎉 Hoàn thành câu!');
        this.speakText(curSentence);
        setTimeout(() => this.advanceTypingSentence(), 400);
      }
    }

    this.updateTypingProgress();
  }

  advanceTypingSentence() {
    if (this.typingSentenceIndex < this.typingSentences.length - 1) {
      this.typingSentenceIndex++;
      const input = document.getElementById('rd-typing-input-box');
      if (input) {
        input.value = '';
        input.classList.remove('has-wrong-char');
      }
      this.renderGhostSentences();
      this.updateTypingProgress();
      this.showToast(`Chuyển sang câu ${this.typingSentenceIndex + 1}/${this.typingSentences.length}`);
    } else {
      this.showToast('🏆 Xuất sắc! Bạn đã gõ xong toàn bộ bài đọc!');
      this.readArticles.add(this.currentArticle.id);
      localStorage.setItem('reading_completed_articles', JSON.stringify([...this.readArticles]));
      this.updateHeaderStats();
      this.updateMarkDoneButton();
      this.renderCatalogGrid();
    }
  }

  updateTypingProgress() {
    const textEl = document.getElementById('rd-typing-progress-text');
    if (!textEl || !this.typingSentences || this.typingSentences.length === 0) return;
    const pct = Math.round(((this.typingSentenceIndex) / this.typingSentences.length) * 100);
    textEl.textContent = `Tiến độ: ${pct}% (Câu ${this.typingSentenceIndex + 1}/${this.typingSentences.length})`;
  }

  // -------------------------------------------------------------
  // AUDIO & SPEECH SYNTHESIS
  // -------------------------------------------------------------

  toggleAudio() {
    if (this.isPlaying) {
      this.stopAudio();
    } else {
      this.playAudio();
    }
  }

  playAudio() {
    if (!this.currentArticle || !('speechSynthesis' in window)) {
      this.showToast('Trình duyệt không hỗ trợ phát âm thanh Web Speech', true);
      return;
    }

    window.speechSynthesis.cancel();
    const text = this.currentArticle.content_zh;
    this.speechUtterance = new SpeechSynthesisUtterance(text);
    this.speechUtterance.lang = 'zh-CN';
    this.speechUtterance.rate = this.audioSpeed;

    this.speechUtterance.onstart = () => {
      this.isPlaying = true;
      this.updatePlayButton();
      this.startTimelineSim();
    };

    this.speechUtterance.onend = () => {
      this.stopAudio();
      if (this.currentArticle && !this.readArticles.has(this.currentArticle.id)) {
        this.readArticles.add(this.currentArticle.id);
        this.persistReadArticles();
        this.showToast('🎉 Đã nghe xong & tự động đánh dấu đã đọc bài này!');
      } else {
        this.showToast('Đã đọc xong bài');
      }
    };

    this.speechUtterance.onerror = () => {
      this.stopAudio();
    };

    window.speechSynthesis.speak(this.speechUtterance);
  }

  stopAudio() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isPlaying = false;
    this.updatePlayButton();
    this.resetTimeline();
    document.querySelectorAll('.rd-chinese-sentence').forEach(s => s.classList.remove('active-speaking'));
  }

  updatePlayButton() {
    const btn = document.getElementById('rd-audio-play-btn');
    if (btn) {
      btn.innerHTML = `<i class="fa-solid fa-${this.isPlaying ? 'pause' : 'play'}"></i>`;
      btn.title = this.isPlaying ? 'Tạm dừng' : 'Phát âm thanh bài đọc';
    }
  }

  startTimelineSim() {
    const fill = document.getElementById('rd-audio-timeline-fill');
    const curTime = document.getElementById('rd-audio-current-time');
    const totTime = document.getElementById('rd-audio-total-time');
    if (!fill) return;

    const estDuration = Math.max(15, Math.round((this.currentArticle.content_zh.length * 0.28) / this.audioSpeed));
    if (totTime) totTime.textContent = this.formatTime(estDuration);

    let start = Date.now();
    if (this._timeTimer) clearInterval(this._timeTimer);

    this._timeTimer = setInterval(() => {
      if (!this.isPlaying) {
        clearInterval(this._timeTimer);
        return;
      }
      const elapsed = (Date.now() - start) / 1000;
      const pct = Math.min(100, (elapsed / estDuration) * 100);
      fill.style.width = `${pct}%`;
      if (curTime) curTime.textContent = this.formatTime(elapsed);

      if (elapsed >= estDuration) {
        clearInterval(this._timeTimer);
      }
    }, 200);
  }

  resetTimeline() {
    if (this._timeTimer) clearInterval(this._timeTimer);
    const fill = document.getElementById('rd-audio-timeline-fill');
    const curTime = document.getElementById('rd-audio-current-time');
    if (fill) fill.style.width = '0%';
    if (curTime) curTime.textContent = '0:00';
  }

  formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  speakSentence(sentence, sIdx) {
    if (!sentence || !('speechSynthesis' in window)) return;
    this.stopAudio();

    document.querySelectorAll('.rd-chinese-sentence').forEach(s => s.classList.remove('active-speaking'));
    const targetSpan = document.querySelector(`.rd-chinese-sentence[data-sidx="${sIdx}"]`);
    if (targetSpan) targetSpan.classList.add('active-speaking');

    setTimeout(() => {
      try {
        const u = new SpeechSynthesisUtterance(sentence);
        u.lang = 'zh-CN';
        u.rate = this.audioSpeed;
        u.onend = () => {
          if (targetSpan) targetSpan.classList.remove('active-speaking');
        };
        u.onerror = () => {
          if (targetSpan) targetSpan.classList.remove('active-speaking');
        };
        window.speechSynthesis.speak(u);
      } catch (e) {
        if (targetSpan) targetSpan.classList.remove('active-speaking');
      }
    }, 60);
  }

  speakText(text) {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setTimeout(() => {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = 0.9;
        window.speechSynthesis.speak(u);
      } catch (e) { }
    }, 60);
  }

  showToast(msg, isError = false) {
    const toast = document.getElementById('rd-toast');
    const msgEl = document.getElementById('rd-toast-msg');
    if (!toast || !msgEl) return;

    msgEl.textContent = msg;
    toast.style.borderColor = isError ? '#ef4444' : 'var(--rd-accent)';
    const icon = toast.querySelector('i');
    if (icon) icon.className = isError ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-check';
    if (icon) icon.style.color = isError ? '#ef4444' : '#10b981';

    toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  renderEmptyState() {
    const bodyEl = document.getElementById('rd-chinese-body');
    if (bodyEl) bodyEl.innerHTML = '<div style="padding:40px;text-align:center;color:var(--rd-text-muted);">Không tìm thấy bài đọc nào phù hợp với bộ lọc hiện tại.</div>';
  }
}

// Auto init on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  window.readingApp = new ReadingPracticeApp();
});
