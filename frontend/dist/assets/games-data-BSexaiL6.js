const h="/godot_games/index.html",g=[480,800];class l{constructor(t,e,s,i,n={}){this.gameKey=t,this.container=e,this.rawWords=(Array.isArray(s)?s:[]).filter(r=>r&&r.word&&r.pinyin&&r.meaning),this.words=this.rawWords.map(r=>({word:String(r.word),pinyin:String(r.pinyin),meaning:String(r.meaning)})),this.onExit=i,this.options=n||{},this.iframe=null,this.onMessage=null,this.scores=new Map,this.reportedRuns=new Set,this.render()}render(){const[t,e]=this.constructor.ASPECT||g;this.container.innerHTML=`
      <div class="godot-wrap" style="position:relative;width:min(100%, calc((100vh - 46px) * ${t/e}));min-width:280px;aspect-ratio:${t}/${e};margin:0 auto;background:#0f172a;border-radius:0;overflow:hidden;">
        <div class="godot-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`,this.wrap=this.container.querySelector(".godot-wrap")}start(){if(this.words.length<4){this.wrap.innerHTML='<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="godot-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>',this.wrap.querySelector(".godot-leave").addEventListener("click",()=>this.stopAndExit());return}this.iframe=document.createElement("iframe"),this.iframe.src=`${this.constructor.BASE_URL||h}?g=${encodeURIComponent(this.gameKey)}`,this.iframe.title=this.gameKey,this.iframe.setAttribute("allow","autoplay; fullscreen"),this.iframe.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;",this.wrap.appendChild(this.iframe),this.onMessage=t=>{if(t.origin!==location.origin||!this.iframe||t.source!==this.iframe.contentWindow)return;const e=t.data;if(!(!e||typeof e!="object"))switch(e.type){case"game-ready":{const s=this.wrap.querySelector(".godot-loading");s&&s.remove(),this.iframe.contentWindow.postMessage({type:"game-init",json:JSON.stringify(this.words),competitive:!!this.options.competitive},location.origin);break}case"game-progress":this.scores.set(e.run,Number(e.score)||0);break;case"game-score":this.scores.set(e.run,Number(e.score)||0),this.reportScore(e.run);break;case"game-word":this.recordWord(e.word,!!e.ok);break;case"game-exit":this.stopAndExit();break}},window.addEventListener("message",this.onMessage)}recordWord(t,e){const s=this.rawWords.find(n=>n.word===t);if(!s)return;const i=e?window.recordWordMemorized:window.recordWordWrong;if(typeof i=="function")try{i(s)}catch{}}reportScore(t){const e=this.scores.get(t);this.reportedRuns.has(t)||!(e>0)||!this.options.onScore||(this.reportedRuns.add(t),this.options.onScore(e))}stopAndExit(){for(const e of this.scores.keys())this.reportScore(e);this.onMessage&&window.removeEventListener("message",this.onMessage),this.onMessage=null,this.iframe&&(this.iframe.src="about:blank",this.iframe.remove(),this.iframe=null);const t=this.onExit;this.onExit=null,typeof t=="function"&&t()}}class u extends l{constructor(t,e,s,i={}){super("cannon",t,e,s,i)}}class f extends l{constructor(t,e,s,i={}){super("snake",t,e,s,i)}}const p="/godot_racing/index.html";class m{constructor(t,e,s,i={}){this.container=t,this.words=(Array.isArray(e)?e:[]).filter(n=>n&&n.word&&n.pinyin&&n.meaning).map(n=>({word:String(n.word),pinyin:String(n.pinyin),meaning:String(n.meaning)})),this.onExit=s,this.options=i||{},this.iframe=null,this.onMessage=null,this.scores=new Map,this.reportedRuns=new Set,this.render()}render(){this.container.innerHTML=`
      <div class="race-wrap" style="position:relative;width:min(100%, calc((100vh - 46px) * 0.6));min-width:280px;aspect-ratio:480/800;margin:0 auto;background:#0f172a;border-radius:0;overflow:hidden;">
        <div class="race-loading" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-weight:800;font-family:'Be Vietnam Pro',system-ui,sans-serif;">Đang tải game…</div>
      </div>`,this.wrap=this.container.querySelector(".race-wrap")}start(){if(this.words.length<4){this.wrap.innerHTML='<div style="position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;color:#fff;text-align:center;padding:16px;"><h3 style="margin:0">Chưa đủ từ vựng để chơi</h3><p style="margin:0">Cần ít nhất 4 từ.</p><button type="button" class="race-leave" style="padding:10px 22px;border-radius:12px;border:none;background:#475569;color:#fff;font-weight:900;cursor:pointer;">Quay lại</button></div>',this.wrap.querySelector(".race-leave").addEventListener("click",()=>this.stopAndExit());return}this.iframe=document.createElement("iframe"),this.iframe.src=p,this.iframe.title="Đua Xe Từ Vựng",this.iframe.setAttribute("allow","autoplay; fullscreen"),this.iframe.style.cssText="position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#0f172a;",this.wrap.appendChild(this.iframe),this.onMessage=t=>{if(t.origin!==location.origin||!this.iframe||t.source!==this.iframe.contentWindow)return;const e=t.data;if(!(!e||typeof e!="object"))if(e.type==="racing-ready"){const s=this.wrap.querySelector(".race-loading");s&&s.remove(),this.iframe.contentWindow.postMessage({type:"racing-words",json:JSON.stringify(this.words)},location.origin)}else e.type==="racing-progress"?this.scores.set(e.run,Number(e.score)||0):e.type==="racing-score"?(this.scores.set(e.run,Number(e.score)||0),this.reportScore(e.run)):e.type==="racing-exit"&&this.stopAndExit()},window.addEventListener("message",this.onMessage)}reportScore(t){const e=this.scores.get(t);this.reportedRuns.has(t)||!(e>0)||!this.options.onScore||(this.reportedRuns.add(t),this.options.onScore(e))}stopAndExit(){for(const e of this.scores.keys())this.reportScore(e);this.onMessage&&window.removeEventListener("message",this.onMessage),this.onMessage=null,this.iframe&&(this.iframe.src="about:blank",this.iframe.remove(),this.iframe=null);const t=this.onExit;this.onExit=null,typeof t=="function"&&t()}}class b extends l{constructor(t,e,s,i={}){super("mahjong",t,e,s,i)}}class y{constructor(t,e={}){this.container=t;const s=e.words||[];this.words=s.map(i=>{if(!i)return null;const n=(i.word||i.hanzi||i.text||"").trim(),r=(i.pinyin||"").trim(),c=(i.meaning||i.vietnamese||(Array.isArray(i.translations)?i.translations.join(", "):"")||"").trim();return{...i,id:i.id||i._id||n,_id:i._id,word:n,pinyin:r,meaning:c}}).filter(i=>i&&i.word&&(i.meaning||i.pinyin)),this.notebookTitle=e.title||"Sổ tay Từ Vựng",this.notebookDesc=e.desc||"Ôn tập tương tác trực tiếp",this.notebookKey=e.notebookKey||"",this.hskVersion=e.hskVersion||"3.0",this.currentUser=e.currentUser||null,this.onExit=e.onExit||(()=>{}),this.currentGameEngine=null,this.activeGameType=null,this.messageListener=null,this.render()}render(){this.container.innerHTML=`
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
    `}bindHubEvents(){const t=this.container.querySelector("#games-hub-back-btn");t&&t.addEventListener("click",i=>{i.preventDefault(),this.exitHub()});const e=this.container.querySelector("#btn-choose-quiz");e&&e.addEventListener("click",i=>{i.preventDefault(),this.launchGame("quiz")}),[{id:"#btn-choose-cannon",type:"cannon"},{id:"#btn-choose-snake",type:"snake"},{id:"#btn-choose-mahjong",type:"mahjong"},{id:"#btn-choose-racing",type:"racing"}].forEach(i=>{const n=this.container.querySelector(i.id);n&&n.addEventListener("click",r=>{r.preventDefault(),this.launchGame(i.type)})})}launchGame(t){if(!(typeof window.isUserLoggedIn=="function"?window.isUserLoggedIn():this.currentUser&&this.currentUser.email)){typeof window.openLoginPrompt=="function"?window.openLoginPrompt("chơi Đấu Trường Game",()=>this.launchGame(t)):typeof window.openAuthRequiredModal=="function"&&window.openAuthRequiredModal();return}if(this.words.length<2){typeof window.showToast=="function"&&window.showToast("Cần ít nhất 2 từ vựng trong sổ tay này để chơi game!",!0);return}const s=this.container.querySelector("#games-hub-content");if(!s)return;if(this.activeGameType=t,t==="quiz"){try{Array.isArray(this.words)&&this.words.length>0&&(sessionStorage.setItem("notebook_quiz_custom_words",JSON.stringify(this.words)),sessionStorage.setItem("notebook_quiz_custom_title",this.title||"Ôn Tập Sổ Tay"))}catch{}const r=new URLSearchParams;r.set("source","notebook"),r.set("no_score","true"),this.notebookKey&&(r.set("notebook",this.notebookKey),this.notebookKey.startsWith("hsk:")?r.set("level",this.notebookKey.replace("hsk:","")):this.notebookKey.startsWith("yct:")?r.set("level","yct"+this.notebookKey.replace("yct:","")):isNaN(this.notebookKey)||r.set("level",this.notebookKey)),this.hskVersion&&r.set("version",this.hskVersion),s.innerHTML=`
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
          <iframe id="notebook-quiz-iframe" src="/quiz-game.html?${r.toString()}" style="width: 100%; height: clamp(700px, 86vh, 860px); min-height: 700px; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 18px; background: #0f172a;" frameborder="0" allow="autoplay"></iframe>
        </div>
      `;const c=s.querySelector("#btn-quiz-return-hub");c&&(c.onclick=o=>{o.preventDefault(),this.returnToSelector()});const d=s.querySelector("#btn-quiz-exit-all");d&&(d.onclick=o=>{o.preventDefault(),this.exitHub()}),this.messageListener||(this.messageListener=o=>{o.data&&(o.data.type==="CLOSE_GAME_IFRAME"||o.data.type==="EXIT_GAME")&&this.returnToSelector()},window.addEventListener("message",this.messageListener));return}s.innerHTML='<div id="game-active-viewport" class="game-active-viewport"></div>';const i=s.querySelector("#game-active-viewport"),n=()=>this.returnToSelector();t==="cannon"?this.currentGameEngine=new u(i,this.words,n):t==="snake"?this.currentGameEngine=new f(i,this.words,n):t==="racing"?this.currentGameEngine=new m(i,this.words,n):t==="mahjong"&&(this.currentGameEngine=new b(i,this.words,n)),this.currentGameEngine&&this.currentGameEngine.start&&this.currentGameEngine.start()}returnToSelector(){const t=this.currentGameEngine;if(this.currentGameEngine=null,this.activeGameType=null,t&&t.stopAndExit)try{t.stopAndExit()}catch(e){console.warn("Error stopping engine on returnToSelector:",e)}this.messageListener&&(window.removeEventListener("message",this.messageListener),this.messageListener=null),this.render()}exitHub(){const t=this.currentGameEngine;if(this.currentGameEngine=null,this.activeGameType=null,t&&t.stopAndExit)try{t.stopAndExit()}catch(e){console.warn("Error stopping engine on exitHub:",e)}if(this.messageListener&&(window.removeEventListener("message",this.messageListener),this.messageListener=null),this.onExit)try{this.onExit()}catch(e){console.warn("Error calling onExit:",e)}typeof window.exitNotebookGamesHub=="function"&&window.exitNotebookGamesHub()}}export{u as C,l as G,b as M,y as N,m as R,f as S};
