var H=Object.defineProperty;var M=(e,n,a)=>n in e?H(e,n,{enumerable:!0,configurable:!0,writable:!0,value:a}):e[n]=a;var d=(e,n,a)=>M(e,typeof n!="symbol"?n+"":n,a);import"./modulepreload-polyfill-B5Qt9EMX.js";import"./global_sidebar-CRZEJxKz.js";import"./main-C3nxctRh.js";import{G as m,M as A,S as B,C as z,R as _}from"./games-data-BSexaiL6.js";import"./vendor-BfYXEYrK.js";import"./hsk-grammar-data-DLPb-ska.js";import"./vendor-pinyin-8j6EPWD4.js";class j extends m{constructor(n,a,t,s={}){super("quizzy",n,a,t,s)}}class y extends m{constructor(n,a,t,s={}){super("chicken",n,a,t,s)}}d(y,"BASE_URL","/godot_chicken/index.html"),d(y,"ASPECT",[960,540]);class w extends m{constructor(n,a,t,s={}){super("maze",n,a,t,s)}}d(w,"BASE_URL","/godot_maze/index.html"),d(w,"ASPECT",[960,540]);class b extends m{constructor(n,a,t,s={}){super("uhon",n,a,t,s)}}d(b,"BASE_URL","/godot_uhon/index.html"),d(b,"ASPECT",[960,540]);const x=[{key:"quiz",name:"Quizzy",desc:"Trắc nghiệm chọn đáp án",icon:"fa-gamepad",tone:"blue",cover:"quizzy",engine:j},{key:"mahjong",name:"Mạt Chược",desc:"Nối cặp chữ Hán và nghĩa",icon:"fa-clone",tone:"amber",cover:"mahjong",engine:A},{key:"snake",name:"Nuôi Rắn",desc:"Điều khiển rắn ăn đáp án đúng",icon:"fa-worm",tone:"green",cover:"snake",engine:B},{key:"cannon",name:"Bắn Từ Vựng",desc:"Gõ pinyin (có bàn phím ảo) để bắn từ",icon:"fa-crosshairs",tone:"rose",cover:"cannon",engine:z},{key:"racing",name:"Đua Xe",desc:"Lái xe vào làn có đáp án đúng",icon:"fa-car-side",tone:"blue",cover:"racing",engine:_},{key:"chicken",name:"Bắn Gà",desc:"Kéo ná bắn gà mang đáp án đúng",icon:"fa-crosshairs",tone:"amber",cover:"chicken",engine:y},{key:"maze",name:"Mê Cung",desc:"Tìm cổng có đáp án đúng, né quái vật",icon:"fa-dungeon",tone:"green",cover:"maze",engine:w},{key:"uhon",name:"Đại Chiến U Hồn",desc:"Đặt gấu trúc đúng hàng để hạ u hồn, lưu tiến trình theo chặng",icon:"fa-ghost",tone:"rose",cover:"uhon",engine:b}],R=[{name:"Leo Trường Thành",desc:"Trả lời A/B/C/D, ai leo cao hơn thắng",cover:"climb"},{name:"Phá Thành",desc:"Nhập pinyin để bắn, phá thành đối thủ",cover:"siege"}],N=[{name:"Lắc đầu chọn đáp án",icon:"fa-camera"},{name:"Chém hoa quả bằng tay",icon:"fa-hand-pointer"},{name:"Hứng trái cây bằng mũi",icon:"fa-basket-shopping"}],P=["1","2","3","4","5","6","7-9"],I=[["week","Tuần này"],["month","Tháng này"],["all","Toàn thời gian"]],L=5,c=document.getElementById("ga-view"),g=document.getElementById("ga-play"),u=document.getElementById("ga-title");let r="1",$="week",v=0,o=null;const T=e=>String(e).replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]);function S(){const e=localStorage.getItem("session_token");return e?{Authorization:`Bearer ${e}`,"x-session-token":e}:{}}function k(e,n){typeof window.showToast=="function"&&window.showToast(e,n)}function G(){const[e,n]=location.hash.replace(/^#/,"").split("/");if(e==="doi-khang")return{name:"versus"};if(e!=="thi-dau")return{name:"menu"};const a=x.find(t=>t.key===n);return a?{name:"arena",game:a}:{name:"list"}}function q(){l();const e=G();e.name==="menu"?O():e.name==="list"?U():e.name==="versus"?V():K(e.game),window.scrollTo(0,0)}function O(){u.textContent="Game";const e=(n,a,t,s,i)=>`
    <a class="ga-mode ga-tone-${a}" href="${n}">
      <span class="ga-mode-icon"><i class="fa-solid ${t}"></i></span>
      <strong>${s}</strong>
      <span>${i}</span>
    </a>`;c.innerHTML=`
    <div class="ga-modes">
      <!-- Tạm ẩn: Game ôn tập -->
      ${e("#thi-dau","blue","fa-trophy","Game xếp hạng","1 người chơi: chọn cấp độ HSK và đua bảng xếp hạng")}
      ${e("#doi-khang","amber","fa-users","Game đối kháng","2 người chơi đấu trực tiếp: leo Vạn Lý Trường Thành, phá thành")}
      ${e("/shop-games.html","rose","fa-store","Game nhập vai","Tình huống thực tế: quán trà sữa, tạp hóa, nông trại…")}
    </div>`}function V(){u.textContent="Game đối kháng (2 người)",c.innerHTML=`
    <div class="ga-games">
      ${R.map(e=>`
        <div class="ga-game ga-game-soon ga-game-cover">
          <img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="" loading="lazy">
          <span><strong>${e.name}</strong><small>${e.desc} · Sắp ra mắt</small></span>
        </div>`).join("")}
    </div>`}function U(){u.textContent="Game xếp hạng (1 người)",c.innerHTML=`
    <div class="ga-games">
      ${x.map(e=>`
        <a class="ga-game ga-tone-${e.tone}" href="#thi-dau/${e.key}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="" loading="lazy">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </a>`).join("")}
    </div>
    <h2 class="ga-soon-title">Sắp ra mắt</h2>
    <div class="ga-games">
      ${N.map(e=>`
        <div class="ga-game ga-game-soon">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>Đang phát triển</small></span>
        </div>`).join("")}
    </div>`}function K(e){u.textContent="Game xếp hạng (1 người)",c.innerHTML=`
    <div class="ga-arena">
      <aside class="ga-side">
        <div class="ga-card ga-pick ga-tone-${e.tone}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </div>
        <div class="ga-card ga-levels">
          <h2>Chọn cấp độ xếp hạng</h2>
          <div class="ga-level-list">
            ${P.map(n=>`<button type="button" data-level="${n}" class="${n===r?"active":""}">HSK ${n}</button>`).join("")}
          </div>
        </div>
      </aside>
      <section class="ga-card ga-board">
        <h2 id="ga-board-title">Bảng xếp hạng – HSK ${r}</h2>
        <div class="ga-tabs">
          ${I.map(([n,a])=>`<button type="button" data-period="${n}" class="${n===$?"active":""}">${a}</button>`).join("")}
        </div>
        <div class="ga-table-wrap">
          <table class="ga-table">
            <thead><tr><th>#</th><th>Người chơi</th><th>Điểm</th></tr></thead>
            <tbody id="ga-rows"></tbody>
          </table>
        </div>
        <button type="button" class="ga-start" id="ga-start"><i class="fa-solid fa-play"></i> Bắt đầu</button>
      </section>
    </div>`,c.querySelector(".ga-level-list").addEventListener("click",n=>{const a=n.target.closest("[data-level]");a&&(r=a.dataset.level,c.querySelectorAll("[data-level]").forEach(t=>t.classList.toggle("active",t===a)),c.querySelector("#ga-board-title").textContent=`Bảng xếp hạng – HSK ${r}`,h(e.key))}),c.querySelector(".ga-tabs").addEventListener("click",n=>{const a=n.target.closest("[data-period]");a&&($=a.dataset.period,c.querySelectorAll("[data-period]").forEach(t=>t.classList.toggle("active",t===a)),h(e.key))}),c.querySelector("#ga-start").addEventListener("click",()=>C(e)),h(e.key)}function D(e){const n=e.rank<=3?`<span class="ga-crown ga-crown-${e.rank}"><i class="fa-solid fa-crown"></i><b>${e.rank}</b></span>`:e.rank,a=e.picture?`<img src="${T(e.picture)}" alt="" referrerpolicy="no-referrer">`:'<span class="ga-avatar"><i class="fa-solid fa-user"></i></span>';return`<tr class="${e.isMe?"ga-me":""}">
    <td>${n}</td>
    <td><span class="ga-player">${a}<span>${T(e.name)}${e.isMe?" (bạn)":""}</span></span></td>
    <td>${Number(e.score).toLocaleString("vi-VN")}</td>
  </tr>`}async function h(e){const n=document.getElementById("ga-rows");if(!n)return;const a=++v,t=s=>{n.innerHTML=`<tr><td colspan="3" class="ga-note">${s}</td></tr>`};t("Đang tải…");try{const s=await fetch(`/api/arena/leaderboard?game=${e}&level=${r}&period=${$}`,{headers:S()});if(!s.ok)throw new Error(s.status);const i=await s.json();if(a!==v)return;const p=i.top.slice(0,L);i.me&&i.me.rank>L&&p.push(i.me),p.length?n.innerHTML=p.map(D).join(""):t("Chưa có ai chơi. Hãy là người đầu tiên!")}catch{a===v&&t("Không tải được bảng xếp hạng.")}}async function E(e,n,a){try{const t=await fetch("/api/arena/score",{method:"POST",headers:{"Content-Type":"application/json",...S()},body:JSON.stringify({game:e,level:n,score:a})});if(!t.ok){const i=new Error("HTTP "+t.status);throw i.status=t.status,i}const s=await t.json();s.newBest&&k(`Kỷ lục mới của bạn: ${s.best.toLocaleString("vi-VN")} điểm!`),h(e)}catch(t){console.warn("[arena] gửi điểm lỗi:",e,n,a,t);const s=t&&t.status===401?" (phiên đăng nhập hết hạn, hãy đăng nhập lại)":t&&t.status?` (mã lỗi ${t.status})`:" (lỗi mạng)";k("Chưa lưu được điểm lên bảng xếp hạng"+s+".",!0)}}async function C(e){if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("chơi Game xếp hạng",()=>C(e));return}if(r!=="1"&&typeof window.isUserVip=="function"&&!window.isUserVip()){typeof window.requireVip=="function"&&window.requireVip(`Game xếp hạng HSK ${r}`);return}if(o)return;const n=o={game:e,level:r};if(!e.engine){const s=new URLSearchParams({arena:"1",level:n.level,version:"3.0",mode:"zh-vi",autostart:"1"});f(`<iframe class="ga-frame" src="/quiz-game.html?${s}" allow="autoplay" title="${e.name}"></iframe>`);return}f('<p class="ga-loading">Đang tải từ vựng…</p>');let a=[];try{a=(await(await fetch(`/api/vocabulary?level=${n.level}&version=3.0&curriculum=hsk`,{headers:S()})).json()).filter(i=>i.word&&i.pinyin&&i.meaning)}catch{}if(o!==n)return;if(a.length<12){l(),k("Không tải được từ vựng cho cấp độ này.",!0);return}f('<div class="notebook-games-hub-wrapper"><div class="games-hub-content"><div id="game-active-viewport" class="game-active-viewport"></div></div></div>');const t=g.querySelector("#game-active-viewport");n.engine=new e.engine(t,a,l,{competitive:!0,onScore:s=>E(e.key,n.level,s)}),n.engine.start()}function f(e){g.innerHTML=`<button type="button" class="ga-exit"><i class="fa-solid fa-xmark"></i> Thoát</button>${e}`,g.querySelector(".ga-exit").addEventListener("click",l),g.hidden=!1,document.body.classList.add("ga-playing")}function l(){const e=o;if(e){if(o=null,e.engine)try{e.engine.stopAndExit()}catch(n){console.warn("Stop game failed:",n)}else e.pendingScore&&E(e.game.key,e.level,e.pendingScore);g.hidden=!0,g.innerHTML="",document.body.classList.remove("ga-playing"),h(e.game.key)}}window.addEventListener("message",e=>{const n=g.querySelector("iframe");!o||!n||e.source!==n.contentWindow||e.origin!==location.origin||!e.data||(e.data.type==="ARENA_SCORE"&&e.data.level===o.level?e.data.done?(o.pendingScore=0,e.data.score>0&&E(o.game.key,o.level,e.data.score)):o.pendingScore=e.data.score:(e.data.type==="CLOSE_GAME_IFRAME"||e.data.type==="EXIT_GAME")&&l())});window.exitNotebookGamesHub=l;document.getElementById("ga-back").addEventListener("click",()=>{const e=G();o?l():e.name==="arena"?location.hash="thi-dau":e.name==="versus"||e.name==="list"?location.hash="":location.href="/index.html"});window.addEventListener("hashchange",q);window.addEventListener("pagehide",l);q();
