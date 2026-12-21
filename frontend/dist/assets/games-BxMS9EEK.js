import"./modulepreload-polyfill-B5Qt9EMX.js";import"./global_sidebar-BYvbskjy.js";import"./main-Bv4dZtrM.js";import{G as T,M as x,S as G,C as q,R as H}from"./games-data-Cxs_2VEa.js";import"./vendor-BfYXEYrK.js";import"./hsk-grammar-data-DLPb-ska.js";import"./vendor-pinyin-8j6EPWD4.js";class M extends T{constructor(n,t,a,i={}){super("quizzy",n,t,a,i)}}const k=[{key:"quiz",name:"Quizzy",desc:"Trắc nghiệm chọn đáp án",icon:"fa-gamepad",tone:"blue",cover:"quizzy",engine:M},{key:"mahjong",name:"Mạt Chược",desc:"Nối cặp chữ Hán và nghĩa",icon:"fa-clone",tone:"amber",cover:"mahjong",engine:x},{key:"snake",name:"Nuôi Rắn",desc:"Điều khiển rắn ăn đáp án đúng",icon:"fa-worm",tone:"green",cover:"snake",engine:G},{key:"cannon",name:"Bắn Từ Vựng",desc:"Gõ pinyin (có bàn phím ảo) để bắn từ",icon:"fa-crosshairs",tone:"rose",cover:"cannon",engine:q},{key:"racing",name:"Đua Xe",desc:"Lái xe vào làn có đáp án đúng",icon:"fa-car-side",tone:"blue",cover:"racing",engine:H}],j=[{name:"Leo Trường Thành",desc:"Trả lời A/B/C/D, ai leo cao hơn thắng",cover:"climb"},{name:"Phá Thành",desc:"Nhập pinyin để bắn, phá thành đối thủ",cover:"siege"}],C=[{name:"Bắn Gà",icon:"fa-jet-fighter-up"},{name:"Lắc đầu chọn đáp án",icon:"fa-camera"},{name:"Chém hoa quả bằng tay",icon:"fa-hand-pointer"},{name:"Hứng trái cây bằng mũi",icon:"fa-basket-shopping"}],B=["1","2","3","4","5","6","7-9"],z=[["week","Tuần này"],["month","Tháng này"],["all","Toàn thời gian"]],$=5,r=document.getElementById("ga-view"),d=document.getElementById("ga-play"),m=document.getElementById("ga-title");let c="1",v="week",h=0,o=null;const b=e=>String(e).replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function y(){const e=localStorage.getItem("session_token");return e?{Authorization:`Bearer ${e}`,"x-session-token":e}:{}}function f(e,n){typeof window.showToast=="function"&&window.showToast(e,n)}function S(){const[e,n]=location.hash.replace(/^#/,"").split("/");if(e==="doi-khang")return{name:"versus"};if(e!=="thi-dau")return{name:"menu"};const t=k.find(a=>a.key===n);return t?{name:"arena",game:t}:{name:"list"}}function E(){l();const e=S();e.name==="menu"?N():e.name==="list"?I():e.name==="versus"?A():O(e.game),window.scrollTo(0,0)}function N(){m.textContent="Game";const e=(n,t,a,i,s)=>`
    <a class="ga-mode ga-tone-${t}" href="${n}">
      <span class="ga-mode-icon"><i class="fa-solid ${a}"></i></span>
      <strong>${i}</strong>
      <span>${s}</span>
    </a>`;r.innerHTML=`
    <div class="ga-modes">
      <!-- Tạm ẩn: Game ôn tập -->
      ${e("#thi-dau","blue","fa-trophy","Game xếp hạng","1 người chơi: chọn cấp độ HSK và đua bảng xếp hạng")}
      ${e("#doi-khang","amber","fa-users","Game đối kháng","2 người chơi đấu trực tiếp: leo Vạn Lý Trường Thành, phá thành")}
      ${e("/shop-games.html","rose","fa-store","Game nhập vai","Tình huống thực tế: quán trà sữa, tạp hóa, nông trại…")}
    </div>`}function A(){m.textContent="Game đối kháng (2 người)",r.innerHTML=`
    <div class="ga-games">
      ${j.map(e=>`
        <div class="ga-game ga-game-soon ga-game-cover">
          <img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="" loading="lazy">
          <span><strong>${e.name}</strong><small>${e.desc} · Sắp ra mắt</small></span>
        </div>`).join("")}
    </div>`}function I(){m.textContent="Game xếp hạng (1 người)",r.innerHTML=`
    <div class="ga-games">
      ${k.map(e=>`
        <a class="ga-game ga-tone-${e.tone}" href="#thi-dau/${e.key}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="" loading="lazy">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </a>`).join("")}
    </div>
    <h2 class="ga-soon-title">Sắp ra mắt</h2>
    <div class="ga-games">
      ${C.map(e=>`
        <div class="ga-game ga-game-soon">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>Đang phát triển</small></span>
        </div>`).join("")}
    </div>`}function O(e){m.textContent="Game xếp hạng (1 người)",r.innerHTML=`
    <div class="ga-arena">
      <aside class="ga-side">
        <div class="ga-card ga-pick ga-tone-${e.tone}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </div>
        <div class="ga-card ga-levels">
          <h2>Chọn cấp độ xếp hạng</h2>
          <div class="ga-level-list">
            ${B.map(n=>`<button type="button" data-level="${n}" class="${n===c?"active":""}">HSK ${n}</button>`).join("")}
          </div>
        </div>
      </aside>
      <section class="ga-card ga-board">
        <h2 id="ga-board-title">Bảng xếp hạng – HSK ${c}</h2>
        <div class="ga-tabs">
          ${z.map(([n,t])=>`<button type="button" data-period="${n}" class="${n===v?"active":""}">${t}</button>`).join("")}
        </div>
        <div class="ga-table-wrap">
          <table class="ga-table">
            <thead><tr><th>#</th><th>Người chơi</th><th>Điểm</th></tr></thead>
            <tbody id="ga-rows"></tbody>
          </table>
        </div>
        <button type="button" class="ga-start" id="ga-start"><i class="fa-solid fa-play"></i> Bắt đầu</button>
      </section>
    </div>`,r.querySelector(".ga-level-list").addEventListener("click",n=>{const t=n.target.closest("[data-level]");t&&(c=t.dataset.level,r.querySelectorAll("[data-level]").forEach(a=>a.classList.toggle("active",a===t)),r.querySelector("#ga-board-title").textContent=`Bảng xếp hạng – HSK ${c}`,g(e.key))}),r.querySelector(".ga-tabs").addEventListener("click",n=>{const t=n.target.closest("[data-period]");t&&(v=t.dataset.period,r.querySelectorAll("[data-period]").forEach(a=>a.classList.toggle("active",a===t)),g(e.key))}),r.querySelector("#ga-start").addEventListener("click",()=>L(e)),g(e.key)}function R(e){const n=e.rank<=3?`<span class="ga-crown ga-crown-${e.rank}"><i class="fa-solid fa-crown"></i><b>${e.rank}</b></span>`:e.rank,t=e.picture?`<img src="${b(e.picture)}" alt="" referrerpolicy="no-referrer">`:'<span class="ga-avatar"><i class="fa-solid fa-user"></i></span>';return`<tr class="${e.isMe?"ga-me":""}">
    <td>${n}</td>
    <td><span class="ga-player">${t}<span>${b(e.name)}${e.isMe?" (bạn)":""}</span></span></td>
    <td>${Number(e.score).toLocaleString("vi-VN")}</td>
  </tr>`}async function g(e){const n=document.getElementById("ga-rows");if(!n)return;const t=++h,a=i=>{n.innerHTML=`<tr><td colspan="3" class="ga-note">${i}</td></tr>`};a("Đang tải…");try{const i=await fetch(`/api/arena/leaderboard?game=${e}&level=${c}&period=${v}`,{headers:y()});if(!i.ok)throw new Error(i.status);const s=await i.json();if(t!==h)return;const p=s.top.slice(0,$);s.me&&s.me.rank>$&&p.push(s.me),p.length?n.innerHTML=p.map(R).join(""):a("Chưa có ai chơi. Hãy là người đầu tiên!")}catch{t===h&&a("Không tải được bảng xếp hạng.")}}async function w(e,n,t){try{const a=await fetch("/api/arena/score",{method:"POST",headers:{"Content-Type":"application/json",...y()},body:JSON.stringify({game:e,level:n,score:t})});if(!a.ok){const s=new Error("HTTP "+a.status);throw s.status=a.status,s}const i=await a.json();i.newBest&&f(`Kỷ lục mới của bạn: ${i.best.toLocaleString("vi-VN")} điểm!`),g(e)}catch(a){console.warn("[arena] gửi điểm lỗi:",e,n,t,a);const i=a&&a.status===401?" (phiên đăng nhập hết hạn, hãy đăng nhập lại)":a&&a.status?` (mã lỗi ${a.status})`:" (lỗi mạng)";f("Chưa lưu được điểm lên bảng xếp hạng"+i+".",!0)}}async function L(e){if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("chơi Game xếp hạng",()=>L(e));return}if(c!=="1"&&typeof window.isUserVip=="function"&&!window.isUserVip()){typeof window.requireVip=="function"&&window.requireVip(`Game xếp hạng HSK ${c}`);return}if(o)return;const n=o={game:e,level:c};if(!e.engine){const i=new URLSearchParams({arena:"1",level:n.level,version:"3.0",mode:"zh-vi",autostart:"1"});u(`<iframe class="ga-frame" src="/quiz-game.html?${i}" allow="autoplay" title="${e.name}"></iframe>`);return}u('<p class="ga-loading">Đang tải từ vựng…</p>');let t=[];try{t=(await(await fetch(`/api/vocabulary?level=${n.level}&version=3.0&curriculum=hsk`,{headers:y()})).json()).filter(s=>s.word&&s.pinyin&&s.meaning)}catch{}if(o!==n)return;if(t.length<12){l(),f("Không tải được từ vựng cho cấp độ này.",!0);return}u('<div class="notebook-games-hub-wrapper"><div class="games-hub-content"><div id="game-active-viewport" class="game-active-viewport"></div></div></div>');const a=d.querySelector("#game-active-viewport");n.engine=new e.engine(a,t,l,{competitive:!0,onScore:i=>w(e.key,n.level,i)}),n.engine.start()}function u(e){d.innerHTML=`<button type="button" class="ga-exit"><i class="fa-solid fa-xmark"></i> Thoát</button>${e}`,d.querySelector(".ga-exit").addEventListener("click",l),d.hidden=!1,document.body.classList.add("ga-playing")}function l(){const e=o;if(e){if(o=null,e.engine)try{e.engine.stopAndExit()}catch(n){console.warn("Stop game failed:",n)}else e.pendingScore&&w(e.game.key,e.level,e.pendingScore);d.hidden=!0,d.innerHTML="",document.body.classList.remove("ga-playing"),g(e.game.key)}}window.addEventListener("message",e=>{const n=d.querySelector("iframe");!o||!n||e.source!==n.contentWindow||e.origin!==location.origin||!e.data||(e.data.type==="ARENA_SCORE"&&e.data.level===o.level?e.data.done?(o.pendingScore=0,e.data.score>0&&w(o.game.key,o.level,e.data.score)):o.pendingScore=e.data.score:(e.data.type==="CLOSE_GAME_IFRAME"||e.data.type==="EXIT_GAME")&&l())});window.exitNotebookGamesHub=l;document.getElementById("ga-back").addEventListener("click",()=>{const e=S();o?l():e.name==="arena"?location.hash="thi-dau":e.name==="versus"||e.name==="list"?location.hash="":location.href="/index.html"});window.addEventListener("hashchange",E);window.addEventListener("pagehide",l);E();
