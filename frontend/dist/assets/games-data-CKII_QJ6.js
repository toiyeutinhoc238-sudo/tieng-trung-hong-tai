const x="/godot_games/index.html",S=[480,800];class w{constructor(e,t,n,s,i={}){this.gameKey=e,this.container=t,this.rawWords=(Array.isArray(n)?n:[]).filter(o=>o&&o.word&&o.pinyin&&o.meaning),this.words=this.rawWords.map(o=>({word:String(o.word),pinyin:String(o.pinyin),meaning:String(o.meaning)})),this.onExit=s,this.options=i||{},this.iframe=null,this.onMessage=null,this.scores=new Map,this.reportedRuns=new Set,this.render()}render(){const[e,t]=this.constructor.ASPECT||S;this.container.innerHTML=`
      <div class="godot-wrap" style="position:relative;width:min(100%, calc((100vh - 46px) * ${e/t}));min-width:280px;aspect-ratio:${e}/${t};margin:0 auto;background:#0f172a;border-radius:0;overflow:hidden;">
        <div class="godot-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`,this.wrap=this.container.querySelector(".godot-wrap")}start(){if(this.words.length<4){this.wrap.innerHTML='<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="godot-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>',this.wrap.querySelector(".godot-leave").addEventListener("click",()=>this.stopAndExit());return}this.iframe=document.createElement("iframe"),this.iframe.src=`${this.constructor.BASE_URL||x}?g=${encodeURIComponent(this.gameKey)}`,this.iframe.title=this.gameKey,this.iframe.setAttribute("allow","autoplay; fullscreen"),this.iframe.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;",this.wrap.appendChild(this.iframe),this.onMessage=e=>{if(e.origin!==location.origin||!this.iframe||e.source!==this.iframe.contentWindow)return;const t=e.data;if(!(!t||typeof t!="object"))switch(t.type){case"game-ready":{const n=this.wrap.querySelector(".godot-loading");n&&n.remove(),this.iframe.contentWindow.postMessage({type:"game-init",json:JSON.stringify(this.words),competitive:!!this.options.competitive},location.origin);break}case"game-progress":this.scores.set(t.run,Number(t.score)||0);break;case"game-score":this.scores.set(t.run,Number(t.score)||0),this.reportScore(t.run);break;case"game-word":this.recordWord(t.word,!!t.ok);break;case"game-exit":this.stopAndExit();break}},window.addEventListener("message",this.onMessage)}recordWord(e,t){const n=this.rawWords.find(i=>i.word===e);if(!n)return;const s=t?window.recordWordMemorized:window.recordWordWrong;if(typeof s=="function")try{s(n)}catch{}}reportScore(e){const t=this.scores.get(e);this.reportedRuns.has(e)||!(t>0)||!this.options.onScore||(this.reportedRuns.add(e),this.options.onScore(t))}stopAndExit(){for(const t of this.scores.keys())this.reportScore(t);this.onMessage&&window.removeEventListener("message",this.onMessage),this.onMessage=null,this.iframe&&(this.iframe.src="about:blank",this.iframe.remove(),this.iframe=null);const e=this.onExit;this.onExit=null,typeof e=="function"&&e()}}class T extends w{constructor(e,t,n,s={}){super("cannon",e,t,n,s)}}class k extends w{constructor(e,t,n,s={}){super("snake",e,t,n,s)}}const C="/godot_racing/index.html";class L{constructor(e,t,n,s={}){this.container=e,this.words=(Array.isArray(t)?t:[]).filter(i=>i&&i.word&&i.pinyin&&i.meaning).map(i=>({word:String(i.word),pinyin:String(i.pinyin),meaning:String(i.meaning)})),this.onExit=n,this.options=s||{},this.iframe=null,this.onMessage=null,this.scores=new Map,this.reportedRuns=new Set,this.render()}render(){this.container.innerHTML=`
      <div class="race-wrap" style="position:relative;width:min(100%, calc((100vh - 46px) * 0.6));min-width:280px;aspect-ratio:480/800;margin:0 auto;background:#0f172a;border-radius:0;overflow:hidden;">
        <div class="race-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`,this.wrap=this.container.querySelector(".race-wrap")}start(){if(this.words.length<4){this.wrap.innerHTML='<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="race-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>',this.wrap.querySelector(".race-leave").addEventListener("click",()=>this.stopAndExit());return}this.iframe=document.createElement("iframe"),this.iframe.src=C,this.iframe.title="Đua Xe Từ Vựng",this.iframe.setAttribute("allow","autoplay; fullscreen"),this.iframe.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;",this.wrap.appendChild(this.iframe),this.onMessage=e=>{if(e.origin!==location.origin||!this.iframe||e.source!==this.iframe.contentWindow)return;const t=e.data;if(!(!t||typeof t!="object"))if(t.type==="racing-ready"){const n=this.wrap.querySelector(".race-loading");n&&n.remove(),this.iframe.contentWindow.postMessage({type:"racing-words",json:JSON.stringify(this.words)},location.origin)}else t.type==="racing-progress"?this.scores.set(t.run,Number(t.score)||0):t.type==="racing-score"?(this.scores.set(t.run,Number(t.score)||0),this.reportScore(t.run)):t.type==="racing-exit"&&this.stopAndExit()},window.addEventListener("message",this.onMessage)}reportScore(e){const t=this.scores.get(e);this.reportedRuns.has(e)||!(t>0)||!this.options.onScore||(this.reportedRuns.add(e),this.options.onScore(t))}stopAndExit(){for(const t of this.scores.keys())this.reportScore(t);this.onMessage&&window.removeEventListener("message",this.onMessage),this.onMessage=null,this.iframe&&(this.iframe.src="about:blank",this.iframe.remove(),this.iframe=null);const e=this.onExit;this.onExit=null,typeof e=="function"&&e()}}class E{constructor(){this.ctx=null}init(){if(!this.ctx){const e=window.AudioContext||window.webkitAudioContext;e&&(this.ctx=new e)}}playTone(e,t,n,s=null,i=.18){try{if(this.init(),!this.ctx)return;this.ctx.state==="suspended"&&this.ctx.resume();const o=this.ctx.createOscillator(),a=this.ctx.createGain();o.type=t,o.frequency.setValueAtTime(e,this.ctx.currentTime),s&&o.frequency.exponentialRampToValueAtTime(s,this.ctx.currentTime+n),a.gain.setValueAtTime(i,this.ctx.currentTime),a.gain.exponentialRampToValueAtTime(.001,this.ctx.currentTime+n),o.connect(a),a.connect(this.ctx.destination),o.start(),o.stop(this.ctx.currentTime+n)}catch{}}playSelect(){this.playTone(480,"sine",.09,680,.15)}playMatch(){this.playTone(523.25,"triangle",.18,659.25,.22),setTimeout(()=>{this.playTone(783.99,"sine",.25,1046.5,.25)},60)}playMismatch(){this.playTone(220,"sawtooth",.18,140,.16)}playPowerup(){this.playTone(400,"sine",.28,880,.22)}playBomb(){this.playTone(180,"sawtooth",.35,60,.3)}playWarning(){this.playTone(587.33,"sine",.12,880,.2)}playUrgentTick(){this.playTone(950,"triangle",.06,1200,.06)}playGameOver(){this.playTone(320,"sawtooth",.35,90,.35)}}const v=[{word:"苹果",pinyin:"píngguǒ",meaning:"quả táo"},{word:"香蕉",pinyin:"xiāngjiāo",meaning:"quả chuối"},{word:"西瓜",pinyin:"xīguā",meaning:"dưa hấu"},{word:"葡萄",pinyin:"pútao",meaning:"quả nho"},{word:"学校",pinyin:"xuéxiào",meaning:"trường học"},{word:"老师",pinyin:"lǎoshī",meaning:"giáo viên"},{word:"学生",pinyin:"xuéshēng",meaning:"học sinh"},{word:"朋友",pinyin:"péngyou",meaning:"bạn bè"},{word:"汉语",pinyin:"hànyǔ",meaning:"tiếng Hán"},{word:"谢谢",pinyin:"xièxie",meaning:"cảm ơn"},{word:"再见",pinyin:"zàijiàn",meaning:"tạm biệt"},{word:"喜欢",pinyin:"xǐhuan",meaning:"thích"},{word:"喝茶",pinyin:"hē chá",meaning:"uống trà"},{word:"吃饭",pinyin:"chī fàn",meaning:"ăn cơm"},{word:"中国",pinyin:"zhōngguó",meaning:"Trung Quốc"},{word:"高兴",pinyin:"gāoxìng",meaning:"vui vẻ"}];class M{constructor(e,t,n,s={}){this.options=s,this.container=e,this.rawWords=Array.isArray(t)&&t.length>=4?t:v,this.onExit=n,this.sfx=new E,this.rows=6,this.cols=8,this.grid=[],this.score=0,this.combo=0,this.maxCombo=0,this.timeLeft=100,this.pairsLeft=0,this.totalPairs=0,this.isPaused=!1,this.isRunning=!1,this.isStopping=!1,this.playMode=s.competitive?"challenge":localStorage.getItem("mahjong_play_mode")||"practice";const i=localStorage.getItem("mahjong_pair_mode");if(this.pairMode=["hanzi-meaning","hanzi-pinyin","pinyin-meaning"].includes(i)?i:"hanzi-meaning",this.autoSpeech=localStorage.getItem("mahjong_auto_speech")!=="false",this.selectedTile=null,this.isResolvingMatch=!1,this.clearedWordsSet=new Set,this.hintCount=3,this.shuffleCount=3,this.bombCount=2,this.timerInterval=null,"speechSynthesis"in window)try{window.speechSynthesis.getVoices(),typeof window.speechSynthesis.onvoiceschanged<"u"&&(window.speechSynthesis.onvoiceschanged=()=>{try{window.speechSynthesis.getVoices()}catch{}})}catch{}this.renderLayout(),this.bindEvents()}renderLayout(){this.container.innerHTML=`
      <div class="mahjong-game-wrapper">
        <!-- TOP HUD -->
        <div class="mahjong-hud-bar">
          <button type="button" id="mahjong-top-back-btn" class="btn btn-outline btn-sm" style="display: flex; align-items: center; gap: 6px; font-weight: 700; border-radius: 50px;">
            <i class="fa-solid fa-arrow-left"></i> Đổi Game
          </button>

          <div class="hud-item-title">
            <span style="font-size: 1.4rem;">🀄</span>
            <strong style="color: #10b981;">MẠT CHƯỢC</strong>
          </div>

          <select id="mahjong-pair-mode" title="Chọn kiểu nối" style="font-weight: 800; border-radius: 50px; padding: 5px 10px; cursor: pointer; background: rgba(15,23,42,0.6); color: #e2e8f0; border: 1px solid rgba(148,163,184,0.5);">
            <option value="hanzi-meaning"${this.pairMode==="hanzi-meaning"?" selected":""}>Hán ↔ Nghĩa</option>
            <option value="hanzi-pinyin"${this.pairMode==="hanzi-pinyin"?" selected":""}>Hán ↔ Pinyin</option>
            <option value="pinyin-meaning"${this.pairMode==="pinyin-meaning"?" selected":""}>Pinyin ↔ Nghĩa</option>
          </select>
          <!-- Play Mode Toggle Button -->
          <button type="button" id="mahjong-mode-toggle-btn" class="btn btn-outline btn-sm" title="Chuyển chế độ Kiểm tra (Không giới hạn giờ) / Thi đấu (Đếm ngược)" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 800; border-radius: 50px; cursor: pointer; padding: 5px 12px;">
            <span id="mahjong-mode-icon-text">${this.playMode==="practice"?'<i class="fa-solid fa-infinity" style="color: #10b981;"></i> <span style="color:#10b981;">Kiểm tra</span>':'<i class="fa-solid fa-trophy" style="color: #fbbf24;"></i> <span style="color:#fbbf24;">Thi đấu</span>'}</span>
          </button>

          <!-- Auto Speech Toggle Button -->
          <button type="button" id="mahjong-speech-toggle-btn" class="btn btn-outline btn-sm" title="Bật/Tắt tự động phát âm ngay khi nối cặp từ vựng" style="display: inline-flex; align-items: center; gap: 6px; font-weight: 800; border-radius: 50px; cursor: pointer; padding: 5px 12px;">
            <i class="fa-solid ${this.autoSpeech?"fa-volume-high":"fa-volume-xmark"}" id="mahjong-speech-icon" style="color: ${this.autoSpeech?"#22c55e":"#94a3b8"};"></i>
            <span id="mahjong-speech-text" style="font-size: 0.78rem;">${this.autoSpeech?"Đọc":"Tắt đọc"}</span>
          </button>

          <div class="hud-item" id="mahjong-level-badge" style="background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; color: #10b981; font-weight: 800; padding: 4px 12px; border-radius: 20px; font-size: 0.82rem;">
            MÀN 1/1
          </div>

          <div class="hud-item hud-progress" style="display: flex; align-items: center; gap: 6px;">
            <i class="fa-solid fa-book-open" style="color: #7c3aed;"></i>
            <span class="hud-label">TIẾN TRÌNH:</span>
            <span class="hud-value" id="mahjong-progress-val">0/0 từ</span>
          </div>

          <div class="hud-item hud-score">
            <i class="fa-solid fa-star" style="color: #fbbf24;"></i>
            <span class="hud-label">ĐIỂM:</span>
            <span class="hud-value" id="mahjong-score-val">0</span>
          </div>

          <div class="hud-item hud-combo">
            <i class="fa-solid fa-fire" style="color: #f97316;"></i>
            <span class="hud-label">ĐÃ NỐI:</span>
            <span class="hud-value" id="mahjong-pairs-val">0/0 cặp</span>
          </div>

          <div class="hud-item hud-timer" title="Thời gian của màn chơi này">
            <i class="fa-solid fa-clock" style="color: #0284c7;"></i>
            <span class="hud-label">THỜI GIAN:</span>
            <span class="hud-value" id="mahjong-timer-val">${this.playMode==="practice"?"♾️ Vô hạn":"01:40"}</span>
          </div>

          <div style="margin-left: auto; display: flex; align-items: center; gap: 8px;">
            <button type="button" id="mahjong-pause-btn" class="btn btn-outline btn-sm" title="Tạm dừng"><i class="fa-solid fa-pause"></i></button>
            <button type="button" id="mahjong-back-hub-top-btn" class="btn btn-secondary btn-sm" title="Đổi trò chơi khác" style="display: flex; align-items: center; gap: 6px; font-weight: 700; border-radius: 50px; padding: 6px 14px;">
              <i class="fa-solid fa-arrow-left"></i> Đổi Game
            </button>
            <button type="button" id="mahjong-exit-btn" class="btn btn-outline btn-sm" title="Thoát về sổ tay"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>

        <!-- MAIN MAHJONG ARENA & TOOLBAR -->
        <div class="mahjong-arena-layout">
          <!-- BOARD CONTAINER WITH CANVAS FOR LASER CONNECTORS -->
          <div class="mahjong-board-container" id="mahjong-board-container">
            <canvas id="mahjong-line-canvas" class="mahjong-line-canvas"></canvas>
            <div id="mahjong-tiles-grid" class="mahjong-tiles-grid"></div>
          </div>

          <!-- RIGHT TOOLBAR: SKILL ITEMS -->
          <div class="mahjong-tools-panel">
            <div class="tool-sec-title">VẬT PHẨM TRỢ GIÚP</div>

            <!-- Tool 1: Kính lúp (Hint) -->
            <button type="button" class="mahjong-tool-card" id="tool-hint" title="Gợi ý cặp nối">
              <div class="tool-icon" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8;">
                <i class="fa-solid fa-magnifying-glass"></i>
              </div>
              <div class="tool-info">
                <div class="tool-name">KÍNH LÚP</div>
                <div class="tool-desc">Tìm 1 cặp nối được</div>
              </div>
              <div class="tool-badge" id="badge-hint">x3</div>
            </button>

            <!-- Tool 2: Gió lốc (Shuffle) -->
            <button type="button" class="mahjong-tool-card" id="tool-shuffle" title="Đảo lại bàn cờ">
              <div class="tool-icon" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">
                <i class="fa-solid fa-shuffle"></i>
              </div>
              <div class="tool-info">
                <div class="tool-name">GIÓ LỐC</div>
                <div class="tool-desc">Xáo lại vị trí bàn cờ</div>
              </div>
              <div class="tool-badge" id="badge-shuffle">x3</div>
            </button>

            <!-- Tool 3: Bom hóa giải (Bomb) -->
            <button type="button" class="mahjong-tool-card" id="tool-bomb" title="Phá 1 cặp bất kỳ">
              <div class="tool-icon" style="background: rgba(239, 68, 68, 0.15); color: #ef4444;">
                <i class="fa-solid fa-bomb"></i>
              </div>
              <div class="tool-info">
                <div class="tool-name">BOM THẦN KỲ</div>
                <div class="tool-desc">Triệt tiêu 1 cặp ngay</div>
              </div>
              <div class="tool-badge" id="badge-bomb">x2</div>
            </button>

            <div class="mahjong-rules-tip">
              <strong>💡 QUY TẮC NỐI:</strong><br>
              Nối 2 quân cùng từ vựng (Chữ Hán ↔ Nghĩa hoặc Chữ Hán ↔ Pinyin) theo đường đi không quá 2 góc gập (3 đoạn thẳng).
            </div>
          </div>
        </div>

        <!-- MODAL OVERLAY -->
        <div id="mahjong-modal-overlay" class="cannon-modal-overlay" style="display: none;">
          <div class="cannon-result-card">
            <button type="button" id="mahjong-modal-close-x" class="result-modal-close-btn" title="Đóng">&times;</button>
            <div id="mahjong-result-icon" class="result-icon">🀄</div>
            <h2 id="mahjong-result-title" class="result-title">Hoàn Thành Bàn Cờ!</h2>
            <p id="mahjong-result-desc" class="result-desc">Bạn đã xuất sắc dọn sạch toàn bộ quân cờ mạt chược!</p>
            
            <div class="result-stats-grid">
              <div class="stat-pill">
                <span class="label">Tổng Điểm</span>
                <span class="val" id="mahjong-res-score">0</span>
              </div>
              <div class="stat-pill">
                <span class="label">Combo Cao Nhất</span>
                <span class="val" id="mahjong-res-combo">0</span>
              </div>
              <div class="stat-pill">
                <span class="label">Cặp Đã Nối</span>
                <span class="val" id="mahjong-res-pairs">0</span>
              </div>
            </div>

            <!-- BẢNG TỔNG KẾT TỪ VỰNG ĐÚNG / SAI -->
            <div id="mahjong-words-summary-wrap"></div>

            <div class="result-beta-note">
              <i class="fa-solid fa-flask"></i> <strong>Chế độ luyện tập:</strong> Hãy tiếp tục trau dồi vốn từ vựng HSK của bạn!
            </div>

            <div class="cannon-result-card-actions">
              <button type="button" id="mahjong-retry-btn" class="btn btn-primary"><i class="fa-solid fa-rotate-right"></i> Chơi Lại</button>
              <button type="button" id="mahjong-back-hub-btn" class="btn btn-secondary"><i class="fa-solid fa-gamepad"></i> Đổi Trò Chơi</button>
              <button type="button" id="mahjong-finish-btn" class="btn btn-outline"><i class="fa-solid fa-book-bookmark"></i> Quay Lại Sổ Tay</button>
            </div>
          </div>
        </div>
      </div>
    `}bindEvents(){const e=this.container.querySelector("#mahjong-top-back-btn"),t=this.container.querySelector("#mahjong-back-hub-top-btn"),n=this.container.querySelector("#mahjong-pause-btn"),s=this.container.querySelector("#mahjong-exit-btn"),i=this.container.querySelector("#mahjong-modal-close-x"),o=this.container.querySelector("#mahjong-retry-btn"),a=this.container.querySelector("#mahjong-back-hub-btn"),c=this.container.querySelector("#mahjong-finish-btn"),r=this.container.querySelector("#tool-hint"),l=this.container.querySelector("#tool-shuffle"),d=this.container.querySelector("#tool-bomb"),u=this.container.querySelector("#mahjong-pair-mode");u&&u.addEventListener("change",()=>{this.pairMode=u.value,localStorage.setItem("mahjong_pair_mode",this.pairMode),this.showToast("🔄 Đổi kiểu nối — ván mới bắt đầu!"),this.start()});const g=this.container.querySelector("#mahjong-mode-toggle-btn");g&&g.addEventListener("click",f=>{if(f.preventDefault(),this.options.competitive)return;this.playMode=this.playMode==="practice"?"challenge":"practice",localStorage.setItem("mahjong_play_mode",this.playMode);const p=this.container.querySelector("#mahjong-mode-icon-text");p&&(p.innerHTML=this.playMode==="practice"?'<i class="fa-solid fa-infinity" style="color: #10b981;"></i> <span style="color:#10b981;">Kiểm tra</span>':'<i class="fa-solid fa-trophy" style="color: #fbbf24;"></i> <span style="color:#fbbf24;">Thi đấu</span>'),this.updateHUD(),this.startTimers(),this.showToast(this.playMode==="practice"?"🎯 Chế độ Kiểm tra (♾️ Không giới hạn thời gian)":"🏆 Chế độ Thi đấu (⏱️ Đếm ngược thời gian)")});const h=this.container.querySelector("#mahjong-speech-toggle-btn");h&&h.addEventListener("click",f=>{f.preventDefault(),this.autoSpeech=!this.autoSpeech,localStorage.setItem("mahjong_auto_speech",this.autoSpeech?"true":"false");const p=this.container.querySelector("#mahjong-speech-icon"),b=this.container.querySelector("#mahjong-speech-text");p&&(p.className=`fa-solid ${this.autoSpeech?"fa-volume-high":"fa-volume-xmark"}`,p.style.color=this.autoSpeech?"#22c55e":"#94a3b8"),b&&(b.textContent=this.autoSpeech?"Đọc":"Tắt đọc"),this.showToast(this.autoSpeech?"🔊 Đã bật phát âm từ vựng":"🔇 Đã tắt phát âm")}),e&&e.addEventListener("click",()=>this.stopAndExit()),t&&t.addEventListener("click",()=>this.stopAndExit()),n&&n.addEventListener("click",()=>this.togglePause()),s&&s.addEventListener("click",()=>{this.stopAndExit(),typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}),i&&i.addEventListener("click",()=>{this.stopAndExit(),typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}),o&&o.addEventListener("click",()=>this.restart()),a&&a.addEventListener("click",()=>this.stopAndExit()),c&&c.addEventListener("click",()=>{this.stopAndExit(),typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}),r&&r.addEventListener("click",()=>this.useHint()),l&&l.addEventListener("click",()=>this.useShuffle()),d&&d.addEventListener("click",()=>this.useBomb())}start(){this.timerInterval&&(clearInterval(this.timerInterval),this.timerInterval=null),this.isStopping=!1,this.scoreReported=!1,this.isRunning=!0,this.isPaused=!1,this.score=0,this.combo=0,this.maxCombo=0,this.timeLeft=100,this.hintCount=3,this.shuffleCount=3,this.bombCount=2,this.selectedTile=null,this.isResolvingMatch=!1,this.totalWordsCount=(this.rawWords||[]).length,this.totalLevels=Math.max(1,Math.ceil(this.totalWordsCount/12)),this.currentLevel=1,this.unplayedWordsPool=[...this.rawWords||[]].sort(()=>Math.random()-.5),this.totalUniqueWordsCleared=0,this.currentLevelNewWordsCount=0;const e=this.container.querySelector("#mahjong-modal-overlay");if(e&&e.style.setProperty("display","none","important"),"speechSynthesis"in window)try{window.speechSynthesis.getVoices();const n=new SpeechSynthesisUtterance("");window.speechSynthesis.speak(n)}catch{}const t=this.container.querySelector(".hud-timer");t&&t.classList.remove("timer-warning-60","timer-warning-30","timer-urgent-10"),this.initBoard(),this.updateHUD(),this.startTimers()}startTimers(){this.timerInterval&&clearInterval(this.timerInterval),this.playMode!=="practice"&&(this.timerInterval=setInterval(()=>{!this.isRunning||this.isPaused||(this.timeLeft--,this.handleTimeCountdownAlert(this.timeLeft),this.timeLeft<=0&&this.gameOver(!1),this.updateHUD())},1e3))}handleTimeCountdownAlert(e){const t=this.container.querySelector(".hud-timer");e===60?(this.sfx&&this.sfx.playWarning&&this.sfx.playWarning(),this.showToast("⏳ Còn 60 giây!"),t&&(t.classList.add("timer-warning-60"),setTimeout(()=>t&&t.classList.remove("timer-warning-60"),2e3))):e===30?(this.sfx&&this.sfx.playWarning&&this.sfx.playWarning(),this.showToast("⚠️ Còn 30 giây! Hãy tăng tốc!"),t&&t.classList.add("timer-warning-30")):e<=10&&e>=1&&(this.sfx&&this.sfx.playUrgentTick&&this.sfx.playUrgentTick(),t&&t.classList.add("timer-urgent-10"),this.showCenterCountdownTick(e))}showCenterCountdownTick(e){let t=this.container.querySelector(".game-center-countdown-tick");t||(t=document.createElement("div"),t.className="game-center-countdown-tick",(this.container.querySelector("#mahjong-board-container")||this.container).appendChild(t)),t.textContent=e,t.classList.remove("tick-anim"),t.offsetWidth,t.classList.add("tick-anim")}initBoard(){const e=this.rows-2,t=this.cols-2,s=e*t/2;if(!this.unplayedWordsPool||this.unplayedWordsPool.length===0){this.gameOver(!0);return}const i=this.unplayedWordsPool.splice(0,Math.min(s,this.unplayedWordsPool.length));this.currentLevelNewWordsCount=i.length;const o=[...i];let a=0;for(;o.length<s;){const r=this.rawWords[a%this.rawWords.length]||v[a%v.length];o.push(r),a++}this.totalPairs=s,this.pairsLeft=s;const c=[];for(let r=0;r<s;r++){const l=o[r],d="pair_"+r+"_"+Date.now(),u=l.word||l.hanzi||l.char||l.text||"汉字",g=l.pinyin||"hànzì",h=l.meaning||l.vietnamese||l.vi||"từ vựng",f={hanzi:u,pinyin:g,meaning:h},[p,b]=this.pairMode.split("-").map(y=>y==="hanzi"?"hanzi":y);[p,b].forEach(y=>c.push({pairId:d,word:u,text:f[y],type:y,pinyin:g,meaning:h}))}c.sort(()=>.5-Math.random()),this.grid=[];for(let r=0;r<this.rows;r++){this.grid[r]=[];for(let l=0;l<this.cols;l++)if(r===0||r===this.rows-1||l===0||l===this.cols-1)this.grid[r][l]=null;else{const d=c.pop();this.grid[r][l]=d?{...d,r,c:l}:null}}this.ensureSolvableBoard(),this.renderBoard()}ensureSolvableBoard(){let e=this.findAnyValidPair(),t=0;for(;!e&&t<10;){const n=[];for(let s=1;s<this.rows-1;s++)for(let i=1;i<this.cols-1;i++)this.grid[s][i]&&n.push(this.grid[s][i]);n.sort(()=>.5-Math.random());for(let s=1;s<this.rows-1;s++)for(let i=1;i<this.cols-1;i++)if(this.grid[s][i]){const o=n.pop();o.r=s,o.c=i,this.grid[s][i]=o}e=this.findAnyValidPair(),t++}}renderBoard(){const e=this.container.querySelector("#mahjong-tiles-grid");if(e){e.style.gridTemplateColumns=`repeat(${this.cols-2}, 1fr)`,e.style.gridTemplateRows=`repeat(${this.rows-2}, 1fr)`,e.innerHTML="";for(let t=1;t<this.rows-1;t++)for(let n=1;n<this.cols-1;n++){const s=this.grid[t][n],i=document.createElement("button");if(i.type="button",i.id=`tile_${t}_${n}`,i.className=`mahjong-tile ${s?"type-"+s.type:"cleared"}`,s){const o=s.type==="hanzi"?"HÁN":s.type==="pinyin"?"PINYIN":"NGHĨA";i.innerHTML=`
            <span class="tile-inner-text">${s.text}</span>
            <span class="tile-type-tag">${o}</span>
          `,i.addEventListener("click",a=>{a.preventDefault(),this.handleTileClick(t,n)})}else i.disabled=!0;e.appendChild(i)}this.updateSelectionHighlights()}}handleTileClick(e,t){if(this.isResolvingMatch||!this.isRunning||this.isPaused)return;const n=this.grid[e][t];if(n)if(!this.selectedTile)this.sfx.playSelect(),this.selectedTile={r:e,c:t},this.updateSelectionHighlights();else{if(this.selectedTile.r===e&&this.selectedTile.c===t){this.sfx.playSelect(),this.selectedTile=null,this.updateSelectionHighlights();return}const s=this.selectedTile,i=this.grid[s.r][s.c];if(i&&i.pairId===n.pairId){const o=this.findOnetPath(s.r,s.c,e,t);o?this.handleMatch(s,{r:e,c:t},o):(this.sfx.playMismatch(),this.triggerTileShake(e,t),this.showToast("⚠️ Bị cản đường! Nối không quá 2 góc gập."),this.selectedTile={r:e,c:t},this.updateSelectionHighlights())}else this.sfx.playMismatch(),this.triggerTileShake(e,t),this.selectedTile={r:e,c:t},this.updateSelectionHighlights()}}triggerTileShake(e,t){const n=this.container.querySelector(`#tile_${e}_${t}`);n&&(n.classList.remove("shake-tile"),n.offsetWidth,n.classList.add("shake-tile"),setTimeout(()=>n.classList.remove("shake-tile"),380))}updateSelectionHighlights(){if(this.container.querySelectorAll(".mahjong-tile").forEach(e=>e.classList.remove("selected","hint-pulse")),this.selectedTile){const e=this.container.querySelector(`#tile_${this.selectedTile.r}_${this.selectedTile.c}`);e&&e.classList.add("selected")}}findOnetPath(e,t,n,s){if(this.canConnectDirect(e,t,n,s))return[{r:e,c:t},{r:n,c:s}];if(this.isEmptyCell(e,s)&&this.canConnectDirect(e,t,e,s)&&this.canConnectDirect(e,s,n,s))return[{r:e,c:t},{r:e,c:s},{r:n,c:s}];if(this.isEmptyCell(n,t)&&this.canConnectDirect(e,t,n,t)&&this.canConnectDirect(n,t,n,s))return[{r:e,c:t},{r:n,c:t},{r:n,c:s}];for(let i=0;i<this.cols;i++)if(!(i===t||i===s)&&this.isEmptyCell(e,i)&&this.isEmptyCell(n,i)&&this.canConnectDirect(e,t,e,i)&&this.canConnectDirect(e,i,n,i)&&this.canConnectDirect(n,i,n,s))return[{r:e,c:t},{r:e,c:i},{r:n,c:i},{r:n,c:s}];for(let i=0;i<this.rows;i++)if(!(i===e||i===n)&&this.isEmptyCell(i,t)&&this.isEmptyCell(i,s)&&this.canConnectDirect(e,t,i,t)&&this.canConnectDirect(i,t,i,s)&&this.canConnectDirect(i,s,n,s))return[{r:e,c:t},{r:i,c:t},{r:i,c:s},{r:n,c:s}];return null}isEmptyCell(e,t){return e<0||e>=this.rows||t<0||t>=this.cols?!0:this.grid[e][t]===null}canConnectDirect(e,t,n,s){if(e===n){const i=Math.min(t,s),o=Math.max(t,s);for(let a=i+1;a<o;a++)if(!this.isEmptyCell(e,a))return!1;return!0}if(t===s){const i=Math.min(e,n),o=Math.max(e,n);for(let a=i+1;a<o;a++)if(!this.isEmptyCell(a,t))return!1;return!0}return!1}handleMatch(e,t,n){this.isResolvingMatch=!0;const s=this.grid[e.r][e.c],i=this.grid[t.r][t.c];this.sfx.playMatch(),this.score+=25+this.combo*10,this.combo++,this.pairsLeft--,this.combo>this.maxCombo&&(this.maxCombo=this.combo);const o=s&&s.word||i&&i.word||(s&&s.type==="hanzi"?s.text:"")||(i&&i.type==="hanzi"?i.text:"")||s&&(s.hanzi||s.text)||i&&(i.hanzi||i.text)||"";o&&(this.clearedWordsSet.add(o),typeof window.recordWordMemorized=="function"&&window.recordWordMemorized({word:o,pinyin:(s==null?void 0:s.pinyin)||(i==null?void 0:i.pinyin),meaning:(s==null?void 0:s.meaning)||(i==null?void 0:i.meaning)}));const a=this.container.querySelector(`#tile_${e.r}_${e.c}`),c=this.container.querySelector(`#tile_${t.r}_${t.c}`);a&&a.classList.add("matched-glow"),c&&c.classList.add("matched-glow"),this.drawLaserPath(n),this.autoSpeech&&o&&this.speakWordInstant(o),setTimeout(()=>{a&&a.classList.add("matched-vanish"),c&&c.classList.add("matched-vanish")},180),setTimeout(()=>{this.clearLaserPath(),this.grid[e.r][e.c]=null,this.grid[t.r][t.c]=null,this.selectedTile=null,this.isResolvingMatch=!1,this.renderBoard(),this.updateHUD(),this.pairsLeft<=0?(this.totalUniqueWordsCleared+=this.currentLevelNewWordsCount,this.unplayedWordsPool&&this.unplayedWordsPool.length>0?(this.currentLevel++,this.sfx.playPowerup(),this.timeLeft=Math.min(150,this.timeLeft+50),this.showToast(`🎉 XUẤT SẮC QUA MÀN ${this.currentLevel-1}! Sang Màn ${this.currentLevel}/${this.totalLevels} (${this.unplayedWordsPool.length} từ tiếp theo)...`),this.initBoard(),this.updateHUD()):this.gameOver(!0)):!this.findAnyValidPair()&&this.pairsLeft>0&&(this.showToast("🔄 Tự động xáo trộn cờ vì không còn đường đi!"),this.autoShuffleBoard())},380)}speakWordInstant(e){if(!e)return;const t=String(e).replace(/<[^>]*>/g,"").replace(/[\(\uff08][^\)\uff09]*[\)\uff09]/g,"").trim();if(t){if("speechSynthesis"in window)try{window.speechSynthesis.cancel();const n=new SpeechSynthesisUtterance(t);n.lang="zh-CN",n.rate=.95,n.pitch=1;const s=window.speechSynthesis.getVoices();if(s&&s.length>0){const i=s.find(o=>o.lang==="zh-CN"||o.lang==="zh"||o.lang&&o.lang.startsWith("zh"));i&&(n.voice=i)}window.speechSynthesis.speak(n);return}catch(n){console.warn("Mahjong speakWordInstant error:",n)}if(typeof window.speakWordInstant=="function")try{window.speakWordInstant(t);return}catch{}if(typeof window.speakText=="function")try{window.speakText(t)}catch{}}}getPointCoordinates(e,t){const n=this.container.querySelector("#mahjong-board-container"),s=this.container.querySelector("#mahjong-tiles-grid");if(!n||!s)return{x:0,y:0};const i=n.getBoundingClientRect(),o=s.getBoundingClientRect(),a=this.container.querySelector(`#tile_${e}_${t}`);if(a){const h=a.getBoundingClientRect();return{x:h.left+h.width/2-i.left,y:h.top+h.height/2-i.top}}const c=this.cols-2,r=this.rows-2,l=o.width/c,d=o.height/r;let u=0,g=0;return t===0?u=o.left-i.left-18:t===this.cols-1?u=o.right-i.left+18:u=o.left-i.left+(t-1+.5)*l,e===0?g=o.top-i.top-18:e===this.rows-1?g=o.bottom-i.top+18:g=o.top-i.top+(e-1+.5)*d,{x:u,y:g}}drawLaserPath(e){const t=this.container.querySelector("#mahjong-line-canvas"),n=this.container.querySelector("#mahjong-board-container");if(!t||!n||!e||e.length<2)return;const s=n.getBoundingClientRect();t.width=s.width,t.height=s.height;const i=t.getContext("2d"),o=e.map(a=>this.getPointCoordinates(a.r,a.c));i.clearRect(0,0,t.width,t.height),i.save(),i.beginPath(),o.forEach((a,c)=>{c===0?i.moveTo(a.x,a.y):i.lineTo(a.x,a.y)}),i.lineCap="round",i.lineJoin="round",i.lineWidth=14,i.strokeStyle="rgba(56, 189, 248, 0.4)",i.shadowColor="#38bdf8",i.shadowBlur=18,i.stroke(),i.restore(),i.save(),i.beginPath(),o.forEach((a,c)=>{c===0?i.moveTo(a.x,a.y):i.lineTo(a.x,a.y)}),i.lineCap="round",i.lineJoin="round",i.lineWidth=5,i.strokeStyle="#22d3ee",i.shadowColor="#06b6d4",i.shadowBlur=8,i.stroke(),i.restore(),i.save(),i.beginPath(),o.forEach((a,c)=>{c===0?i.moveTo(a.x,a.y):i.lineTo(a.x,a.y)}),i.lineCap="round",i.lineJoin="round",i.lineWidth=2.2,i.strokeStyle="#ffffff",i.stroke(),i.restore(),o.forEach(a=>{i.save(),i.beginPath(),i.arc(a.x,a.y,6,0,Math.PI*2),i.fillStyle="#ffffff",i.shadowColor="#38bdf8",i.shadowBlur=12,i.fill(),i.restore()})}clearLaserPath(){const e=this.container.querySelector("#mahjong-line-canvas");e&&e.getContext("2d").clearRect(0,0,e.width,e.height)}findAnyValidPair(){for(let e=1;e<this.rows-1;e++)for(let t=1;t<this.cols-1;t++){const n=this.grid[e][t];if(n)for(let s=1;s<this.rows-1;s++)for(let i=1;i<this.cols-1;i++){if(e===s&&t===i)continue;const o=this.grid[s][i];if(!o||n.pairId!==o.pairId)continue;const a=this.findOnetPath(e,t,s,i);if(a)return{tile1:{r:e,c:t},tile2:{r:s,c:i},path:a}}}return null}useHint(){if(!this.isRunning||this.isPaused)return;if(this.hintCount<=0){this.showToast("Đã dùng hết Kính Lúp gợi ý!");return}const e=this.findAnyValidPair();if(e){this.hintCount--,this.sfx.playPowerup();const t=this.container.querySelector(`#tile_${e.tile1.r}_${e.tile1.c}`),n=this.container.querySelector(`#tile_${e.tile2.r}_${e.tile2.c}`);t&&t.classList.add("hint-pulse"),n&&n.classList.add("hint-pulse"),this.updateHUD(),this.showToast("🔍 Đã tìm thấy 1 cặp có thể nối!")}else this.showToast("Không còn cặp nối trực tiếp, hãy dùng Gió Lốc đảo bài!")}useShuffle(){if(!(!this.isRunning||this.isPaused)){if(this.shuffleCount<=0){this.showToast("Đã dùng hết Gió Lốc đảo bài!");return}this.shuffleCount--,this.sfx.playPowerup(),this.autoShuffleBoard(),this.updateHUD(),this.showToast("🌪️ Đã xáo trộn lại toàn bộ bàn cờ!")}}autoShuffleBoard(){const e=[];for(let t=1;t<this.rows-1;t++)for(let n=1;n<this.cols-1;n++)this.grid[t][n]&&e.push(this.grid[t][n]);e.sort(()=>.5-Math.random());for(let t=1;t<this.rows-1;t++)for(let n=1;n<this.cols-1;n++)if(this.grid[t][n]){const s=e.pop();s.r=t,s.c=n,this.grid[t][n]=s}this.ensureSolvableBoard(),this.selectedTile=null,this.renderBoard()}useBomb(){if(!(!this.isRunning||this.isPaused)){if(this.bombCount<=0){this.showToast("Đã dùng hết Bom Thần Kỳ!");return}for(let e=1;e<this.rows-1;e++)for(let t=1;t<this.cols-1;t++){const n=this.grid[e][t];if(n)for(let s=1;s<this.rows-1;s++)for(let i=1;i<this.cols-1;i++){if(e===s&&t===i)continue;const o=this.grid[s][i];if(o&&n.pairId===o.pairId){this.bombCount--,this.sfx.playBomb(),this.handleMatch({r:e,c:t},{r:s,c:i},[{r:e,c:t},{r:s,c:i}]),this.showToast("💣 Bom Thần Kỳ đã hóa giải 1 cặp!");return}}}}}updateHUD(){const e=this.container.querySelector("#mahjong-score-val"),t=this.container.querySelector("#mahjong-pairs-val"),n=this.container.querySelector("#mahjong-timer-val"),s=this.container.querySelector("#mahjong-level-badge"),i=this.container.querySelector("#mahjong-progress-val"),o=this.container.querySelector("#badge-hint"),a=this.container.querySelector("#badge-shuffle"),c=this.container.querySelector("#badge-bomb");if(e&&(e.textContent=this.score),t&&(t.textContent=`${this.totalPairs-this.pairsLeft}/${this.totalPairs} cặp (Còn ${this.pairsLeft} cặp)`),s&&(s.textContent=`MÀN ${this.currentLevel}/${this.totalLevels}`),i){const r=Math.floor((this.totalPairs-this.pairsLeft)*(this.currentLevelNewWordsCount/this.totalPairs)),l=Math.min(this.totalWordsCount,this.totalUniqueWordsCleared+r);i.textContent=`${l}/${this.totalWordsCount} từ`}if(n)if(this.playMode==="practice")n.textContent="♾️ Vô hạn";else{const r=Math.floor(this.timeLeft/60),l=this.timeLeft%60;n.textContent=`${String(r).padStart(2,"0")}:${String(l).padStart(2,"0")}`}o&&(o.textContent=`x${this.hintCount}`),a&&(a.textContent=`x${this.shuffleCount}`),c&&(c.textContent=`x${this.bombCount}`)}showToast(e){typeof window.showToast=="function"&&window.showToast(e)}togglePause(){this.isPaused=!this.isPaused;const e=this.container.querySelector("#mahjong-pause-btn");e&&(e.innerHTML=`<i class="fa-solid fa-${this.isPaused?"play":"pause"}"></i>`),this.showToast(this.isPaused?"Đã tạm dừng game ⏸":"Tiếp tục chơi ▶️")}reportScore(){this.scoreReported||!(this.score>0)||!this.options.onScore||(this.scoreReported=!0,this.options.onScore(this.score))}gameOver(e){this.reportScore(),this.isRunning=!1,this.timerInterval&&clearInterval(this.timerInterval);const t=this.container.querySelector("#mahjong-modal-overlay"),n=this.container.querySelector("#mahjong-result-icon"),s=this.container.querySelector("#mahjong-result-title"),i=this.container.querySelector("#mahjong-result-desc"),o=this.container.querySelector("#mahjong-res-score"),a=this.container.querySelector("#mahjong-res-combo"),c=this.container.querySelector("#mahjong-res-pairs");if(t){t.style.setProperty("display","flex","important"),e?this.sfx&&this.sfx.playMatch&&this.sfx.playMatch():this.sfx&&this.sfx.playGameOver&&this.sfx.playGameOver(),n&&(n.textContent=e?"👑":"⏰"),s&&(s.textContent=e?"Đại Sư Mạt Chược - Hoàn Thành Xuất Sắc!":"Hết Giờ - Kết Thúc Lượt Chơi!"),i&&(i.textContent=e?`Bạn đã xuất sắc vượt qua toàn bộ ${this.totalLevels} Màn chơi và hoàn thành ${this.totalWordsCount}/${this.totalWordsCount} từ vựng!`:"Hãy tận dụng Kính Lúp và Gió Lốc để nối nhanh hơn nhé!"),o&&(o.textContent=this.score),a&&(a.textContent=this.maxCombo),c&&(c.textContent=`${this.totalWordsCount}/${this.totalWordsCount} từ (${this.currentLevel} Màn)`);const r=t.querySelector("#mahjong-words-summary-wrap");r&&this.renderWordSummaryList(r,this.rawWords,this.clearedWordsSet);const l=t.querySelector("#mahjong-modal-close-x"),d=t.querySelector("#mahjong-retry-btn"),u=t.querySelector("#mahjong-back-hub-btn"),g=t.querySelector("#mahjong-finish-btn");l&&(l.onclick=h=>{h.preventDefault(),h.stopPropagation(),this.stopAndExit(),typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}),d&&(d.onclick=h=>{h.preventDefault(),h.stopPropagation(),this.restart()}),u&&(u.onclick=h=>{h.preventDefault(),h.stopPropagation(),this.stopAndExit()}),g&&(g.onclick=h=>{h.preventDefault(),h.stopPropagation(),this.stopAndExit(),typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()})}}renderWordSummaryList(e,t,n){if(!e)return;const s=t.length,i=t.filter(r=>n.has(r.word)).length,o=s-i;e.innerHTML=`
      <div class="game-results-word-summary">
        <div class="summary-tabs-header">
          <button type="button" class="summary-tab-btn active" data-tab="all">
            <i class="fa-solid fa-list-check"></i> Tất cả (${s})
          </button>
          <button type="button" class="summary-tab-btn correct-tab" data-tab="correct">
            <i class="fa-solid fa-circle-check"></i> Đúng (${i})
          </button>
          <button type="button" class="summary-tab-btn wrong-tab" data-tab="wrong">
            <i class="fa-solid fa-circle-xmark"></i> Sai / Cần ôn (${o})
          </button>
        </div>
        <div class="summary-words-list"></div>
      </div>
    `;const a=e.querySelector(".summary-words-list"),c=r=>{a.innerHTML="";const l=t.filter(d=>{const u=n.has(d.word);return r==="correct"?u:r==="wrong"?!u:!0});if(l.length===0){a.innerHTML='<div style="text-align: center; color: #94a3b8; padding: 20px; font-size: 0.85rem;">Không có từ vựng nào trong mục này.</div>';return}l.forEach(d=>{const u=n.has(d.word),g=document.createElement("div");g.className=`summary-word-card ${u?"is-correct":"is-wrong"}`,g.innerHTML=`
          <div class="sw-badge ${u?"badge-correct":"badge-wrong"}">
            <i class="fa-solid fa-${u?"check":"xmark"}"></i> ${u?"Đúng":"Sai"}
          </div>
          <div class="sw-main">
            <div class="sw-hanzi">${d.word}</div>
            <div class="sw-pinyin">${d.pinyin?`[ ${d.pinyin} ]`:""}</div>
            <div class="sw-meaning">${d.meaning||""}</div>
          </div>
          <button type="button" class="sw-speak-btn" title="Nghe phát âm">
            <i class="fa-solid fa-volume-high"></i>
          </button>
        `;const h=g.querySelector(".sw-speak-btn");h&&(h.onclick=f=>{f.stopPropagation(),this.speakWordInstant(d.word)}),a.appendChild(g)})};c("all"),e.querySelectorAll(".summary-tab-btn").forEach(r=>{r.addEventListener("click",l=>{l.preventDefault(),e.querySelectorAll(".summary-tab-btn").forEach(d=>d.classList.remove("active")),r.classList.add("active"),c(r.dataset.tab)})})}restart(){this.reportScore();const e=this.container.querySelector("#mahjong-modal-overlay");e&&e.style.setProperty("display","none","important"),this.start()}stopAndExit(){if(this.grid&&typeof window.recordWordWrong=="function"){const t=new Map;for(let n=0;n<this.rows;n++)for(let s=0;s<this.cols;s++){const i=this.grid[n]?this.grid[n][s]:null;i&&i.word&&(!this.clearedWordsSet||!this.clearedWordsSet.has(i.word))&&t.set(i.word,i)}t.forEach(n=>{window.recordWordWrong({word:n.word,pinyin:n.pinyin,meaning:n.meaning})})}this.reportScore(),this.isRunning=!1,this.isStopping=!0,this.timerInterval&&(clearInterval(this.timerInterval),this.timerInterval=null);const e=this.container.querySelector("#mahjong-modal-overlay");e&&e.style.setProperty("display","none","important"),typeof this.onExit=="function"&&this.onExit()}}class j{constructor(e,t={}){this.container=e;const n=t.words||[];this.words=n.map(s=>{if(!s)return null;const i=(s.word||s.hanzi||s.text||"").trim(),o=(s.pinyin||"").trim(),a=(s.meaning||s.vietnamese||(Array.isArray(s.translations)?s.translations.join(", "):"")||"").trim();return{...s,id:s.id||s._id||i,_id:s._id,word:i,pinyin:o,meaning:a}}).filter(s=>s&&s.word&&(s.meaning||s.pinyin)),this.notebookTitle=t.title||"Sổ tay Từ Vựng",this.notebookDesc=t.desc||"Ôn tập tương tác trực tiếp",this.notebookKey=t.notebookKey||"",this.hskVersion=t.hskVersion||"3.0",this.currentUser=t.currentUser||null,this.onExit=t.onExit||(()=>{}),this.currentGameEngine=null,this.activeGameType=null,this.messageListener=null,this.render()}render(){this.container.innerHTML=`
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
    `,this.bindHubEvents()}renderSelectorCards(){return`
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
    `}bindHubEvents(){const e=this.container.querySelector("#games-hub-back-btn");e&&e.addEventListener("click",s=>{s.preventDefault(),this.exitHub()});const t=this.container.querySelector("#btn-choose-quiz");t&&t.addEventListener("click",s=>{s.preventDefault(),this.launchGame("quiz")}),[{id:"#btn-choose-cannon",type:"cannon"},{id:"#btn-choose-snake",type:"snake"},{id:"#btn-choose-mahjong",type:"mahjong"},{id:"#btn-choose-racing",type:"racing"}].forEach(s=>{const i=this.container.querySelector(s.id);i&&i.addEventListener("click",o=>{o.preventDefault(),this.launchGame(s.type)})})}launchGame(e){if(!(typeof window.isUserLoggedIn=="function"?window.isUserLoggedIn():this.currentUser&&this.currentUser.email)){typeof window.openLoginPrompt=="function"?window.openLoginPrompt("chơi Đấu Trường Game",()=>this.launchGame(e)):typeof window.openAuthRequiredModal=="function"&&window.openAuthRequiredModal();return}if(this.words.length<2){typeof window.showToast=="function"&&window.showToast("Cần ít nhất 2 từ vựng trong sổ tay này để chơi game!",!0);return}const n=this.container.querySelector("#games-hub-content");if(!n)return;if(this.activeGameType=e,e==="quiz"){try{Array.isArray(this.words)&&this.words.length>0&&(sessionStorage.setItem("notebook_quiz_custom_words",JSON.stringify(this.words)),sessionStorage.setItem("notebook_quiz_custom_title",this.title||"Ôn Tập Sổ Tay"))}catch{}const o=new URLSearchParams;o.set("source","notebook"),o.set("no_score","true"),this.notebookKey&&(o.set("notebook",this.notebookKey),this.notebookKey.startsWith("hsk:")?o.set("level",this.notebookKey.replace("hsk:","")):this.notebookKey.startsWith("yct:")?o.set("level","yct"+this.notebookKey.replace("yct:","")):isNaN(this.notebookKey)||o.set("level",this.notebookKey)),this.hskVersion&&o.set("version",this.hskVersion),n.innerHTML=`
        <div class="embedded-quiz-wrapper" style="width: 100%; display: flex; flex-direction: column; gap: 10px;">
          <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(255, 255, 255, 0.15); border-radius: 14px; padding: 8px 16px;">
            <button type="button" id="btn-quiz-return-hub" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; gap: 6px; border-radius: 50px; font-weight: 700; cursor: pointer;">
              <i class="fa-solid fa-arrow-left"></i> Đổi Trò Chơi
            </button>
            <div style="font-size: 0.9rem; font-weight: 800; color: #fbbf24; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-gamepad" style="color: #6366f1;"></i> ${this.title?`Quiz Game: ${this.title}`:"Đấu Trường Quiz Game (Ôn Tập Sổ Tay)"}
            </div>
            <button type="button" id="btn-quiz-exit-all" class="btn btn-outline btn-sm" style="border-radius: 50px; font-weight: 700; cursor: pointer;">
              <i class="fa-solid fa-book-bookmark"></i> Sổ Tay
            </button>
          </div>
          <iframe id="notebook-quiz-iframe" src="/quiz-game.html?${o.toString()}" style="width: 100%; height: clamp(700px, 86vh, 860px); min-height: 700px; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 18px; background: #0f172a;" frameborder="0" allow="autoplay"></iframe>
        </div>
      `;const a=n.querySelector("#btn-quiz-return-hub");a&&(a.onclick=r=>{r.preventDefault(),this.returnToSelector()});const c=n.querySelector("#btn-quiz-exit-all");c&&(c.onclick=r=>{r.preventDefault(),this.exitHub()}),this.messageListener||(this.messageListener=r=>{r.data&&(r.data.type==="CLOSE_GAME_IFRAME"||r.data.type==="EXIT_GAME")&&this.returnToSelector()},window.addEventListener("message",this.messageListener));return}n.innerHTML='<div id="game-active-viewport" class="game-active-viewport"></div>';const s=n.querySelector("#game-active-viewport"),i=()=>this.returnToSelector();e==="cannon"?this.currentGameEngine=new T(s,this.words,i):e==="snake"?this.currentGameEngine=new k(s,this.words,i):e==="racing"?this.currentGameEngine=new L(s,this.words,i):e==="mahjong"&&(this.currentGameEngine=new M(s,this.words,i)),this.currentGameEngine&&this.currentGameEngine.start&&this.currentGameEngine.start()}returnToSelector(){const e=this.currentGameEngine;if(this.currentGameEngine=null,this.activeGameType=null,e&&e.stopAndExit)try{e.stopAndExit()}catch(t){console.warn("Error stopping engine on returnToSelector:",t)}this.messageListener&&(window.removeEventListener("message",this.messageListener),this.messageListener=null),this.render()}exitHub(){const e=this.currentGameEngine;if(this.currentGameEngine=null,this.activeGameType=null,e&&e.stopAndExit)try{e.stopAndExit()}catch(t){console.warn("Error stopping engine on exitHub:",t)}if(this.messageListener&&(window.removeEventListener("message",this.messageListener),this.messageListener=null),this.onExit)try{this.onExit()}catch(t){console.warn("Error calling onExit:",t)}typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}}export{T as C,w as G,M,j as N,L as R,k as S};
