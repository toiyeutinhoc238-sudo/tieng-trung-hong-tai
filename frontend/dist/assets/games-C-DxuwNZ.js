import"./modulepreload-polyfill-B5Qt9EMX.js";import"./global_sidebar-MBqKVXfT.js";import"./main-h0zuL1fJ.js";import{M as T,S as x,C as G}from"./games-data-Bkh-qTBE.js";import"./vendor-BfYXEYrK.js";import"./hsk-grammar-data-DLPb-ska.js";import"./vendor-pinyin-haNF1LmB.js";const k=[{key:"quiz",name:"Quizzy",desc:"Trắc nghiệm chọn đáp án",icon:"fa-gamepad",tone:"blue"},{key:"mahjong",name:"Mạt Chược",desc:"Nối cặp chữ Hán và nghĩa",icon:"fa-clone",tone:"amber",engine:T},{key:"snake",name:"Nuôi Rắn",desc:"Điều khiển rắn ăn đáp án đúng",icon:"fa-worm",tone:"green",engine:x},{key:"cannon",name:"Bắn Từ Vựng",desc:"Gõ pinyin để bắn từ (cần bàn phím)",icon:"fa-crosshairs",tone:"rose",engine:G}],q=[{name:"Đua Xe",icon:"fa-car-side"},{name:"Bắn Gà",icon:"fa-jet-fighter-up"},{name:"Lắc đầu chọn đáp án",icon:"fa-camera"},{name:"Chém hoa quả bằng tay",icon:"fa-hand-pointer"},{name:"Hứng trái cây bằng mũi",icon:"fa-basket-shopping"}],H=["1","2","3","4","5","6","7-9"],M=[["week","Tuần này"],["month","Tháng này"],["all","Toàn thời gian"]],b=5,r=document.getElementById("ga-view"),d=document.getElementById("ga-play"),v=document.getElementById("ga-title");let c="1",h="week",p=0,o=null;const $=e=>String(e).replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function y(){const e=localStorage.getItem("session_token");return e?{Authorization:`Bearer ${e}`,"x-session-token":e}:{}}function f(e,n){typeof window.showToast=="function"&&window.showToast(e,n)}function S(){const[e,n]=location.hash.replace(/^#/,"").split("/");if(e!=="thi-dau")return{name:"menu"};const t=k.find(a=>a.key===n);return t?{name:"arena",game:t}:{name:"list"}}function E(){l();const e=S();e.name==="menu"?C():e.name==="list"?B():j(e.game),window.scrollTo(0,0)}function C(){v.textContent="Game";const e=(n,t,a,i,s)=>`
    <a class="ga-mode ga-tone-${t}" href="${n}">
      <span class="ga-mode-icon"><i class="fa-solid ${a}"></i></span>
      <strong>${i}</strong>
      <span>${s}</span>
    </a>`;r.innerHTML=`
    <div class="ga-modes">
      ${e("/index.html?tab=flashcards","green","fa-book-open","Game ôn tập","Chọn bài trong Sổ tay rồi chơi, không tính xếp hạng")}
      ${e("#thi-dau","blue","fa-trophy","Game thi đấu","Chọn game, chọn cấp độ HSK và đua bảng xếp hạng")}
      ${e("/shop-games.html","rose","fa-store","Game nhập vai","Tình huống thực tế: quán trà sữa, tạp hóa, nông trại…")}
    </div>`}function B(){v.textContent="Game thi đấu",r.innerHTML=`
    <div class="ga-games">
      ${k.map(e=>`
        <a class="ga-game ga-tone-${e.tone}" href="#thi-dau/${e.key}">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </a>`).join("")}
    </div>
    <h2 class="ga-soon-title">Sắp ra mắt</h2>
    <div class="ga-games">
      ${q.map(e=>`
        <div class="ga-game ga-game-soon">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>Đang phát triển</small></span>
        </div>`).join("")}
    </div>`}function j(e){v.textContent="Game thi đấu",r.innerHTML=`
    <div class="ga-arena">
      <aside class="ga-side">
        <div class="ga-card ga-pick ga-tone-${e.tone}">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </div>
        <div class="ga-card ga-levels">
          <h2>Chọn cấp độ thi đấu</h2>
          <div class="ga-level-list">
            ${H.map(n=>`<button type="button" data-level="${n}" class="${n===c?"active":""}">HSK ${n}</button>`).join("")}
          </div>
        </div>
      </aside>
      <section class="ga-card ga-board">
        <h2 id="ga-board-title">Bảng xếp hạng – HSK ${c}</h2>
        <div class="ga-tabs">
          ${M.map(([n,t])=>`<button type="button" data-period="${n}" class="${n===h?"active":""}">${t}</button>`).join("")}
        </div>
        <div class="ga-table-wrap">
          <table class="ga-table">
            <thead><tr><th>#</th><th>Người chơi</th><th>Điểm</th></tr></thead>
            <tbody id="ga-rows"></tbody>
          </table>
        </div>
        <button type="button" class="ga-start" id="ga-start"><i class="fa-solid fa-play"></i> Bắt đầu</button>
      </section>
    </div>`,r.querySelector(".ga-level-list").addEventListener("click",n=>{const t=n.target.closest("[data-level]");t&&(c=t.dataset.level,r.querySelectorAll("[data-level]").forEach(a=>a.classList.toggle("active",a===t)),r.querySelector("#ga-board-title").textContent=`Bảng xếp hạng – HSK ${c}`,g(e.key))}),r.querySelector(".ga-tabs").addEventListener("click",n=>{const t=n.target.closest("[data-period]");t&&(h=t.dataset.period,r.querySelectorAll("[data-period]").forEach(a=>a.classList.toggle("active",a===t)),g(e.key))}),r.querySelector("#ga-start").addEventListener("click",()=>L(e)),g(e.key)}function I(e){const n=e.rank<=3?`<span class="ga-crown ga-crown-${e.rank}"><i class="fa-solid fa-crown"></i><b>${e.rank}</b></span>`:e.rank,t=e.picture?`<img src="${$(e.picture)}" alt="" referrerpolicy="no-referrer">`:'<span class="ga-avatar"><i class="fa-solid fa-user"></i></span>';return`<tr class="${e.isMe?"ga-me":""}">
    <td>${n}</td>
    <td><span class="ga-player">${t}<span>${$(e.name)}${e.isMe?" (bạn)":""}</span></span></td>
    <td>${Number(e.score).toLocaleString("vi-VN")}</td>
  </tr>`}async function g(e){const n=document.getElementById("ga-rows");if(!n)return;const t=++p,a=i=>{n.innerHTML=`<tr><td colspan="3" class="ga-note">${i}</td></tr>`};a("Đang tải…");try{const i=await fetch(`/api/arena/leaderboard?game=${e}&level=${c}&period=${h}`,{headers:y()});if(!i.ok)throw new Error(i.status);const s=await i.json();if(t!==p)return;const u=s.top.slice(0,b);s.me&&s.me.rank>b&&u.push(s.me),u.length?n.innerHTML=u.map(I).join(""):a("Chưa có ai thi đấu. Hãy là người đầu tiên!")}catch{t===p&&a("Không tải được bảng xếp hạng.")}}async function w(e,n,t){try{const a=await fetch("/api/arena/score",{method:"POST",headers:{"Content-Type":"application/json",...y()},body:JSON.stringify({game:e,level:n,score:t})});if(!a.ok)throw new Error(a.status);const i=await a.json();i.newBest&&f(`Kỷ lục mới của bạn: ${i.best.toLocaleString("vi-VN")} điểm!`),g(e)}catch{f("Chưa lưu được điểm lên bảng xếp hạng.",!0)}}async function L(e){if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("chơi Game thi đấu",()=>L(e));return}if(c!=="1"&&typeof window.isUserVip=="function"&&!window.isUserVip()){typeof window.requireVip=="function"&&window.requireVip(`Game thi đấu HSK ${c}`);return}if(o)return;const n=o={game:e,level:c};if(!e.engine){const i=new URLSearchParams({arena:"1",level:n.level,version:"3.0",mode:"zh-vi",autostart:"1"});m(`<iframe class="ga-frame" src="/quiz-game.html?${i}" allow="autoplay" title="${e.name}"></iframe>`);return}m('<p class="ga-loading">Đang tải từ vựng…</p>');let t=[];try{t=(await(await fetch(`/api/vocabulary?level=${n.level}&version=3.0&curriculum=hsk`,{headers:y()})).json()).filter(s=>s.word&&s.pinyin&&s.meaning)}catch{}if(o!==n)return;if(t.length<12){l(),f("Không tải được từ vựng cho cấp độ này.",!0);return}m('<div class="notebook-games-hub-wrapper"><div class="games-hub-content"><div id="game-active-viewport" class="game-active-viewport"></div></div></div>');const a=d.querySelector("#game-active-viewport");n.engine=new e.engine(a,t,l,{competitive:!0,onScore:i=>w(e.key,n.level,i)}),n.engine.start()}function m(e){d.innerHTML=`<button type="button" class="ga-exit"><i class="fa-solid fa-xmark"></i> Thoát</button>${e}`,d.querySelector(".ga-exit").addEventListener("click",l),d.hidden=!1,document.body.classList.add("ga-playing")}function l(){const e=o;if(e){if(o=null,e.engine)try{e.engine.stopAndExit()}catch(n){console.warn("Stop game failed:",n)}else e.pendingScore&&w(e.game.key,e.level,e.pendingScore);d.hidden=!0,d.innerHTML="",document.body.classList.remove("ga-playing"),g(e.game.key)}}window.addEventListener("message",e=>{const n=d.querySelector("iframe");!o||!n||e.source!==n.contentWindow||e.origin!==location.origin||!e.data||(e.data.type==="ARENA_SCORE"&&e.data.level===o.level?e.data.done?(o.pendingScore=0,e.data.score>0&&w(o.game.key,o.level,e.data.score)):o.pendingScore=e.data.score:(e.data.type==="CLOSE_GAME_IFRAME"||e.data.type==="EXIT_GAME")&&l())});window.exitNotebookGamesHub=l;document.getElementById("ga-back").addEventListener("click",()=>{const e=S();o?l():e.name==="arena"?location.hash="thi-dau":e.name==="list"?location.hash="":location.href="/index.html"});window.addEventListener("hashchange",E);window.addEventListener("pagehide",l);E();
