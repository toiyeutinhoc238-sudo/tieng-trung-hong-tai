var Q=Object.defineProperty;var J=(e,t,n)=>t in e?Q(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var u=(e,t,n)=>J(e,typeof t!="symbol"?t+"":t,n);import"./presence-BD4zUA_x.js";import"./global_sidebar-OapmTsdc.js";import"./main-CjLgT0cz.js";import{G as x,Q as X,M as F,S as Z,C as Y,R as tt}from"./games-data-CSZw7iJR.js";import"./vendor-BfYXEYrK.js";import"./vocab_fetch-D4gvJzzm.js";import"./hsk-grammar-data-DLPb-ska.js";import"./vendor-pinyin-8j6EPWD4.js";class $ extends x{constructor(t,n,i,s={}){super("chicken",t,n,i,s)}}u($,"BASE_URL","/godot_chicken/index.html"),u($,"ASPECT",[960,540]);class S extends x{constructor(t,n,i,s={}){super("maze",t,n,i,s)}}u(S,"BASE_URL","/godot_maze/index.html"),u(S,"ASPECT",[960,540]);class L extends x{constructor(t,n,i,s={}){super("uhon",t,n,i,s)}}u(L,"BASE_URL","/godot_uhon/index.html"),u(L,"ASPECT",[960,540]);const I=[{key:"climb",name:"Leo Trường Thành",desc:"Trả lời A/B/C/D, ai leo cao hơn thắng",tone:"blue",rules:["Hai người cùng một chữ, chọn đúng nghĩa để leo 1 bậc","Mỗi câu 10 giây, tổng cộng 20 câu","Bằng bậc thì ai trả lời nhanh hơn thắng"]},{key:"siege",name:"Phá Thành",desc:"Nhập pinyin để bắn, phá thành đối thủ",tone:"rose",rules:["Gõ đúng pinyin của chữ (không cần dấu) để bắn, mỗi phát trừ 5 máu","Đúng 10 từ liền nhau thì khóa đối thủ 5 giây","Thành nào sập trước là thua, mỗi trận tối đa 3 phút"]}],_=["1","2","3","4","5","6","7-9"],et=[["easy","Dễ"],["medium","Vừa"],["hard","Khó"]],R=/^[A-HJ-NP-Z2-9]{5}$/,V="Gõ pinyin…",nt=/[\u0300-\u0303\u0306\u0309\u031b\u0323\u0111]/,f=e=>String(e).replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]),K=(e,t)=>{var n;return(n=window.showToast)==null?void 0:n.call(window,e,t)};let v=_.includes(localStorage.getItem("versus_level"))?localStorage.getItem("versus_level"):"1",m=null;const N=e=>e!=="1"&&typeof window.isUserVip=="function"&&!window.isUserVip();function g(e,t){var n,i;if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){(n=window.openLoginPrompt)==null||n.call(window,"chơi Game đối kháng",()=>g(e,t));return}if(t.mode!=="join"&&N(v)){(i=window.requireVip)==null||i.call(window,`Game đối kháng HSK ${v}`);return}O(),m=new st(e,{game:e.key,level:v,...t})}function O(){m==null||m.leave()}function it(e,t,n=""){const i=I.find(o=>o.key===t),s=String(n).toUpperCase();e.innerHTML=`
    <div class="vs-lobby ga-tone-${i.tone}">
      <aside class="ga-side">
        <div class="ga-card ga-pick">
          <img class="ga-cover" src="/assets/cover_${i.key}.jpg" alt="">
          <span><strong>${i.name}</strong><small>${i.desc}</small></span>
        </div>
        <div class="ga-card vs-rules">
          <h2>Luật chơi</h2>
          <ul>${i.rules.map(o=>`<li>${o}</li>`).join("")}</ul>
        </div>
      </aside>
      <section class="ga-card vs-ways">
        ${R.test(s)?`
        <div class="vs-invite">
          <p>Bạn được mời vào phòng <b>${s}</b></p>
          <button type="button" data-join="${s}"><i class="fa-solid fa-door-open"></i> Vào phòng đấu</button>
        </div>`:""}
        <h2>Cấp độ từ vựng</h2>
        <div class="ga-level-list vs-levels">
          ${_.map(o=>`<button type="button" data-level="${o}" class="${o===v?"active":""}">HSK ${o}${N(o)?' <i class="fa-solid fa-lock"></i>':""}</button>`).join("")}
        </div>
        <h2>Chọn cách chơi</h2>
        <button type="button" class="vs-way" data-mode="quick">
          <i class="fa-solid fa-bolt"></i>
          <span><strong>Ghép ngẫu nhiên</strong><small>Đấu với người đang chờ ở cùng cấp độ</small></span>
        </button>
        <button type="button" class="vs-way" data-mode="create">
          <i class="fa-solid fa-user-plus"></i>
          <span><strong>Tạo phòng, mời bạn</strong><small>Gửi đường link hoặc mã phòng cho bạn của bạn</small></span>
        </button>
        <div class="vs-way vs-solo">
          <i class="fa-solid fa-robot"></i>
          <span><strong>Luyện với máy</strong><small>Vào đấu ngay, không cần chờ</small></span>
          <div class="vs-bots">${et.map(([o,l])=>`<button type="button" data-bot="${o}">${l}</button>`).join("")}</div>
        </div>
        <form class="vs-join">
          <label for="vs-code">Có mã phòng?</label>
          <input id="vs-code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QXA">
          <button type="submit">Vào phòng</button>
        </form>
      </section>
    </div>`;const a=e.querySelector(".vs-lobby");a.addEventListener("click",o=>{const l=o.target.closest("button");if(!l)return;const{level:q,mode:C,bot:H,join:z}=l.dataset;q?(v=q,localStorage.setItem("versus_level",v),a.querySelectorAll("[data-level]").forEach(j=>j.classList.toggle("active",j===l))):C?g(i,{mode:C}):H?g(i,{mode:"bot",bot:H}):z&&g(i,{mode:"join",code:z})}),a.querySelector(".vs-join").addEventListener("submit",o=>{o.preventDefault();const l=a.querySelector("#vs-code").value.trim().toUpperCase();if(!R.test(l))return K("Mã phòng gồm 5 chữ hoặc số.",!0);g(i,{mode:"join",code:l})})}class st{constructor(t,n){this.game=t,this.request=n,this.code=n.code||"",this.phase="lobby",this.seat=0,this.matched=!1,this.ready=!1,this.queue=[],this.word=-1,this.lockedUntil=0,this.tries=0,this.build(),this.panel('<div class="vs-ring"></div><h2>Đang kết nối…</h2><div class="vs-actions"><button type="button" data-act="back">Huỷ</button></div>'),this.connect(n)}find(t){return this.el.querySelector(t)}build(){var n,i;const t=document.createElement("div");t.className="vs-screen",t.innerHTML=`
      <div class="vs-stage">
        <iframe class="vs-game" src="/godot_versus/index.html?g=${this.game.key}" title="${this.game.name}" allow="autoplay"></iframe>
        <button type="button" class="vs-tap" aria-label="Gõ pinyin" hidden></button>
        <button type="button" class="vs-quit" aria-label="Rời trận"><i class="fa-solid fa-xmark"></i></button>
        <div class="vs-panel" hidden></div>
        <div class="vs-net" hidden></div>
      </div>
      ${this.game.key==="siege"?`
      <form class="vs-typing" autocomplete="off">
        <input type="text" name="pinyin" inputmode="latin" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="send" maxlength="60" placeholder="${V}" aria-label="Gõ pinyin" disabled>
        <button type="submit" class="vs-fire" disabled><i class="fa-solid fa-burst"></i> Bắn</button>
        <button type="button" class="vs-skip" disabled>Bỏ qua</button>
        <p class="vs-ime" hidden>Bộ gõ tiếng Việt đang bật: vẫn chấm được, nhưng tắt đi (Unikey: Ctrl + Shift) sẽ chuẩn hơn.</p>
      </form>`:""}`,document.body.appendChild(t),document.body.classList.add("ga-playing","vs-playing"),this.el=t,this.frame=this.find(".vs-game"),this.input=this.find(".vs-typing input"),t.addEventListener("click",s=>this.clicked(s)),this.input&&this.buildTyping(),this.onMessage=s=>this.fromGame(s),this.onKey=s=>this.fromKey(s),this.onResize=()=>this.layout(),window.addEventListener("message",this.onMessage),window.addEventListener("keydown",this.onKey),window.addEventListener("resize",this.onResize),(n=window.visualViewport)==null||n.addEventListener("resize",this.onResize),(i=window.visualViewport)==null||i.addEventListener("scroll",this.onResize),this.layout()}buildTyping(){const t=this.find(".vs-typing");t.querySelectorAll("button").forEach(n=>n.addEventListener("pointerdown",i=>i.preventDefault())),t.addEventListener("submit",n=>{n.preventDefault();const i=this.input.value.trim();i&&this.canType()&&this.send({t:"type",n:this.word,text:i}),this.focusInput()}),this.find(".vs-skip").addEventListener("click",()=>{this.canType()&&(this.send({t:"skip",n:this.word}),this.input.value="",this.focusInput())}),this.input.addEventListener("input",()=>{this.input.classList.remove("vs-wrong");const n=this.find(".vs-ime"),i=!nt.test(this.input.value.toLowerCase().normalize("NFD"));n.hidden!==i&&(n.hidden=i,this.layout())}),this.find(".vs-tap").addEventListener("click",()=>this.focusInput())}canType(){return this.phase==="play"&&this.word>=0&&Date.now()>=this.lockedUntil}focusInput(){var t;(t=this.input)==null||t.focus({preventScroll:!0})}typing(t){if(!this.input)return;const n=!this.input.disabled;this.el.querySelectorAll(".vs-typing input, .vs-typing button").forEach(i=>{i.disabled=!t}),this.find(".vs-tap").hidden=!t,t&&!n&&this.focusInput(),t||this.input.blur()}layout(){const t=window.visualViewport;t&&(this.el.style.height=`${t.height}px`,this.el.style.top=`${t.offsetTop}px`);const n=this.find(".vs-stage"),i=Math.min(n.clientWidth,n.clientHeight)/720,s=this.find(".vs-quit");s.style.top=`${Math.round(Math.max(48,124*i))}px`,s.style.right=`${Math.max(6,Math.round(14*i))}px`}panel(t){const n=this.find(".vs-panel");clearInterval(this.ticker),n.hidden=t===null,n.innerHTML=t===null?"":`<div class="vs-box">${t}</div>`}net(t){const n=this.find(".vs-net");n.hidden=!t,n.textContent=t||""}clicked(t){var i,s,a;if(t.target.closest(".vs-quit"))return this.askQuit();const n=(i=t.target.closest("[data-act]"))==null?void 0:i.dataset.act;if(n)if(n==="stay")this.panel(null);else if(n==="back")this.leave();else if(n==="bot")g(this.game,{mode:"bot",bot:"medium"});else if(n==="login")this.close(),(s=window.openLoginPrompt)==null||s.call(window,"chơi Game đối kháng");else if(n==="copy"){const o=this.find(".vs-link input");(a=navigator.clipboard)==null||a.writeText(o.value).then(()=>K("Đã sao chép đường link mời.")).catch(()=>o.select())}else n==="share"&&navigator.share({title:`${this.game.name} – đấu với mình nhé`,url:this.find(".vs-link input").value}).catch(()=>{})}askQuit(){if(this.phase!=="play"&&this.phase!=="matched")return this.leave();this.panel(`
      <h2>Rời trận đấu?</h2>
      <p>${this.vsBot?"Trận với máy sẽ dừng lại.":"Rời bây giờ sẽ tính là bạn thua."}</p>
      <div class="vs-actions">
        <button type="button" class="vs-main" data-act="stay">Chơi tiếp</button>
        <button type="button" data-act="back">Rời trận</button>
      </div>`)}showWaiting(t){if(t.kind==="create"){const i=`${location.origin}/games.html#doi-khang/${this.game.key}/${t.code}`;this.panel(`
        <p>Mã phòng · HSK ${f(t.level)}</p>
        <p class="vs-code">${f(t.code)}</p>
        <p>Gửi đường link cho bạn của bạn, hai người vào đủ là đấu ngay.</p>
        <div class="vs-link"><input type="text" readonly value="${f(i)}" aria-label="Đường link mời"><button type="button" data-act="copy">Sao chép</button></div>
        <div class="vs-actions">
          ${navigator.share?'<button type="button" class="vs-main" data-act="share"><i class="fa-solid fa-share-nodes"></i> Gửi cho bạn</button>':""}
          <button type="button" data-act="back">Huỷ phòng</button>
        </div>
        <p class="vs-wait">Đang chờ bạn vào phòng…</p>`);return}this.panel(`
      <div class="vs-ring"></div>
      <h2>Đang tìm đối thủ HSK ${f(t.level)}…</h2>
      <p class="vs-wait">Đã chờ <b>0</b> giây</p>
      <div class="vs-actions">
        <button type="button" data-act="bot">Đấu với máy luôn</button>
        <button type="button" data-act="back">Huỷ</button>
      </div>`);let n=0;this.ticker=setInterval(()=>{const i=this.find(".vs-wait b");i&&(i.textContent=++n)},1e3)}connect(t){const n=new WebSocket(`${location.protocol==="https:"?"wss":"ws"}://${location.host}/ws/versus`);this.ws=n,n.addEventListener("open",()=>n.send(JSON.stringify({t:"hello",token:localStorage.getItem("session_token")||"",...t}))),n.addEventListener("message",i=>{if(n!==this.ws)return;let s;try{s=JSON.parse(i.data)}catch{return}this.fromServer(s)}),n.addEventListener("close",()=>{n===this.ws&&this.dropped()})}send(t){var n;((n=this.ws)==null?void 0:n.readyState)===WebSocket.OPEN&&this.ws.send(JSON.stringify(t))}closeSocket(){const t=this.ws;this.ws=null,t==null||t.close()}fromServer(t){switch(this.tries=0,this.net(""),t.t){case"waiting":return this.code=t.code||this.code,this.showWaiting(t);case"matched":this.matched=!0,this.code=t.code,this.seat=t.you,this.vsBot=t.players.some(n=>n.bot),(this.phase==="lobby"||this.phase==="over")&&(this.phase="matched"),this.panel(null),this.toGame(t),this.ready&&this.send({t:"ready"});return;case"countdown":this.phase="play",this.word=-1,this.unlock(),this.panel(null),this.input&&(this.input.value=""),this.typing(!0);break;case"q":this.phase="play",this.input&&(this.word=t.n,this.input.value="",this.input.classList.remove("vs-wrong"),this.typing(!0));break;case"state":this.phase="play",this.typing(!0);break;case"miss":this.shake();break;case"lock":t.seat===this.seat&&this.lock(t.ms);break;case"end":this.phase="over",this.unlock(),this.typing(!1),this.input&&(this.input.value="",this.input.classList.remove("vs-wrong"),this.input.placeholder="Trận đã xong",this.find(".vs-ime").hidden=!0),this.panel(null);break;case"error":return this.fail(t)}this.toGame(t)}dropped(){if(this.phase!=="dead"){if(this.phase==="over")return this.toGame({t:"left"});if(this.tries>=8)return this.fail({message:"Mất kết nối với máy chủ. Bạn thử lại sau nhé."});this.tries+=1,this.net("Mất kết nối, đang nối lại…"),this.retry=setTimeout(()=>this.connect(this.matched?{...this.request,mode:"resume",code:this.code}:this.request),900*this.tries)}}fail(t){this.phase="dead",this.typing(!1),this.net(""),this.closeSocket(),this.panel(`
      <h2>${f(t.message||"Có lỗi xảy ra.")}</h2>
      <div class="vs-actions">
        ${["timeout","no-room","full"].includes(t.code)?'<button type="button" class="vs-main" data-act="bot">Luyện với máy</button>':""}
        ${t.code==="auth"?'<button type="button" class="vs-main" data-act="login">Đăng nhập lại</button>':""}
        <button type="button" data-act="back">Quay lại</button>
      </div>`)}shake(){this.input&&(this.input.classList.remove("vs-wrong"),this.input.offsetWidth,this.input.classList.add("vs-wrong"),this.input.select())}lock(t){this.input&&(this.lockedUntil=Date.now()+t,this.input.readOnly=!0,this.input.value="",this.input.placeholder="Đang bị khóa…",clearTimeout(this.unlockTimer),this.unlockTimer=setTimeout(()=>this.unlock(),t))}unlock(){clearTimeout(this.unlockTimer),this.lockedUntil=0,this.input&&(this.input.readOnly=!1,this.input.placeholder=V)}toGame(t){var n;if(!this.ready)return void this.queue.push(t);(n=this.frame.contentWindow)==null||n.postMessage({type:"vs-msg",json:JSON.stringify(t)},location.origin)}fromGame(t){var i;if(t.origin!==location.origin||t.source!==this.frame.contentWindow||!t.data)return;const n=t.data;if(n.type==="game-ready")this.ready=!0,this.queue.splice(0).forEach(s=>this.toGame(s)),this.matched&&this.send({t:"ready"});else if(n.type==="vs-send"&&["answer","rematch"].includes((i=n.msg)==null?void 0:i.t))this.send(n.msg);else if(n.type==="vs-exit")this.leave();else if(n.type==="game-word"){const s=n.ok?window.recordWordMemorized:window.recordWordWrong;if(n.word&&typeof s=="function")try{s({word:n.word})}catch{}}}fromKey(t){var n;if(!(t.ctrlKey||t.metaKey||t.altKey||t.repeat)){if(t.key==="Escape")return this.askQuit();this.game.key==="climb"&&this.phase==="play"&&/^[1-4a-d]$/i.test(t.key)&&((n=this.frame.contentWindow)==null||n.postMessage({type:"vs-key",key:t.key},location.origin))}}leave(){this.phase!=="dead"&&this.send({t:"leave"}),this.close()}close(){var t,n;this.phase="dead",clearTimeout(this.retry),clearTimeout(this.unlockTimer),clearInterval(this.ticker),this.closeSocket(),window.removeEventListener("message",this.onMessage),window.removeEventListener("keydown",this.onKey),window.removeEventListener("resize",this.onResize),(t=window.visualViewport)==null||t.removeEventListener("resize",this.onResize),(n=window.visualViewport)==null||n.removeEventListener("scroll",this.onResize),this.el.remove(),document.body.classList.remove("ga-playing","vs-playing"),m===this&&(m=null)}}const U=[{key:"quiz",name:"Quizzy",desc:"Trắc nghiệm chọn đáp án",icon:"fa-gamepad",tone:"blue",cover:"quizzy",engine:X},{key:"mahjong",name:"Mạt Chược",desc:"Nối cặp chữ Hán và nghĩa",icon:"fa-clone",tone:"amber",cover:"mahjong",engine:F},{key:"snake",name:"Nuôi Rắn",desc:"Điều khiển rắn ăn đáp án đúng",icon:"fa-worm",tone:"green",cover:"snake",engine:Z},{key:"cannon",name:"Bắn Từ Vựng",desc:"Gõ pinyin (có bàn phím ảo) để bắn từ",icon:"fa-crosshairs",tone:"rose",cover:"cannon",engine:Y},{key:"racing",name:"Đua Xe",desc:"Lái xe vào làn có đáp án đúng",icon:"fa-car-side",tone:"blue",cover:"racing",engine:tt},{key:"chicken",name:"Bắn Gà",desc:"Kéo ná bắn gà mang đáp án đúng",icon:"fa-crosshairs",tone:"amber",cover:"chicken",engine:$},{key:"maze",name:"Mê Cung",desc:"Tìm cổng có đáp án đúng, né quái vật",icon:"fa-dungeon",tone:"green",cover:"maze",engine:S},{key:"uhon",name:"Đại Chiến U Hồn",desc:"Đặt gấu trúc đúng hàng để hạ u hồn, lưu tiến trình theo chặng",icon:"fa-ghost",tone:"rose",cover:"uhon",engine:L}],at=[{name:"Lắc đầu chọn đáp án",icon:"fa-camera"},{name:"Chém hoa quả bằng tay",icon:"fa-hand-pointer"},{name:"Hứng trái cây bằng mũi",icon:"fa-basket-shopping"}],ot=["1","2","3","4","5","6","7-9"],ct=[["week","Tuần này"],["month","Tháng này"],["all","Toàn thời gian"]],A=5,r=document.getElementById("ga-view"),p=document.getElementById("ga-play"),b=document.getElementById("ga-title");let h="1",E="week",w=0,c=null;const B=e=>String(e).replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function G(){const e=localStorage.getItem("session_token");return e?{Authorization:`Bearer ${e}`,"x-session-token":e}:{}}function T(e,t){typeof window.showToast=="function"&&window.showToast(e,t)}function P(){const[e,t,n]=location.hash.replace(/^#/,"").split("/");if(e==="doi-khang")return{name:"versus"};if(e!=="thi-dau")return{name:"menu"};const i=U.find(s=>s.key===t);return i?{name:"arena",game:i}:{name:"list"}}function W(){d(),O();const e=P();e.name==="menu"?rt():e.name==="list"?ht():e.name==="versus"?lt():e.name==="lobby"?(b.textContent="Game đối kháng (2 người)",it(r,e.key,e.code)):dt(e.game),window.scrollTo(0,0)}function rt(){b.textContent="Game";const e=(t,n,i,s,a)=>`
    <a class="ga-mode ga-tone-${n}" href="${t}">
      <span class="ga-mode-icon"><i class="fa-solid ${i}"></i></span>
      <strong>${s}</strong>
      <span>${a}</span>
    </a>`;r.innerHTML=`
    <div class="ga-modes">
      <!-- Tạm ẩn: Game ôn tập -->
      ${e("#thi-dau","blue","fa-trophy","Game xếp hạng","1 người chơi: chọn cấp độ HSK và đua bảng xếp hạng")}
      ${e("#doi-khang","amber","fa-users","Game đối kháng","2 người chơi đấu trực tiếp: leo Vạn Lý Trường Thành, phá thành")}
      ${e("/shop-games.html","rose","fa-store","Game nhập vai","Tình huống thực tế: quán trà sữa, tạp hóa, nông trại…")}
    </div>`}function lt(){b.textContent="Game đối kháng (2 người)",r.innerHTML=`
    <div class="ga-games">
      ${I.map(e=>`<div class="ga-game ga-game-soon ga-game-cover">${`<img class="ga-cover" src="/assets/cover_${e.key}.jpg" alt="" loading="lazy">
          <span><strong>${e.name}</strong><small>${e.desc} · Sắp ra mắt</small></span>`}</div>`).join("")}
    </div>`}function ht(){b.textContent="Game xếp hạng (1 người)",r.innerHTML=`
    <div class="ga-games">
      ${U.map(e=>`
        <a class="ga-game ga-tone-${e.tone}" href="#thi-dau/${e.key}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="" loading="lazy">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </a>`).join("")}
    </div>
    <h2 class="ga-soon-title">Sắp ra mắt</h2>
    <div class="ga-games">
      ${at.map(e=>`
        <div class="ga-game ga-game-soon">
          <i class="fa-solid ${e.icon}"></i>
          <span><strong>${e.name}</strong><small>Đang phát triển</small></span>
        </div>`).join("")}
    </div>`}function dt(e){b.textContent="Game xếp hạng (1 người)",r.innerHTML=`
    <div class="ga-arena">
      <aside class="ga-side">
        <div class="ga-card ga-pick ga-tone-${e.tone}">
          ${e.cover?`<img class="ga-cover" src="/assets/cover_${e.cover}.jpg" alt="">`:`<i class="fa-solid ${e.icon}"></i>`}
          <span><strong>${e.name}</strong><small>${e.desc}</small></span>
        </div>
        <div class="ga-card ga-levels">
          <h2>Chọn cấp độ xếp hạng</h2>
          <div class="ga-level-list">
            ${ot.map(t=>`<button type="button" data-level="${t}" class="${t===h?"active":""}">HSK ${t}</button>`).join("")}
          </div>
        </div>
      </aside>
      <section class="ga-card ga-board">
        <h2 id="ga-board-title">Bảng xếp hạng – HSK ${h}</h2>
        <div class="ga-tabs">
          ${ct.map(([t,n])=>`<button type="button" data-period="${t}" class="${t===E?"active":""}">${n}</button>`).join("")}
        </div>
        <div class="ga-table-wrap">
          <table class="ga-table">
            <thead><tr><th>#</th><th>Người chơi</th><th>Điểm</th></tr></thead>
            <tbody id="ga-rows"></tbody>
          </table>
        </div>
        <button type="button" class="ga-start" id="ga-start"><i class="fa-solid fa-play"></i> Bắt đầu</button>
      </section>
    </div>`,r.querySelector(".ga-level-list").addEventListener("click",t=>{const n=t.target.closest("[data-level]");n&&(h=n.dataset.level,r.querySelectorAll("[data-level]").forEach(i=>i.classList.toggle("active",i===n)),r.querySelector("#ga-board-title").textContent=`Bảng xếp hạng – HSK ${h}`,y(e.key))}),r.querySelector(".ga-tabs").addEventListener("click",t=>{const n=t.target.closest("[data-period]");n&&(E=n.dataset.period,r.querySelectorAll("[data-period]").forEach(i=>i.classList.toggle("active",i===n)),y(e.key))}),r.querySelector("#ga-start").addEventListener("click",()=>D(e)),y(e.key)}function ut(e){const t=e.rank<=3?`<span class="ga-crown ga-crown-${e.rank}"><i class="fa-solid fa-crown"></i><b>${e.rank}</b></span>`:e.rank,n=e.picture?`<img src="${B(e.picture)}" alt="" referrerpolicy="no-referrer">`:'<span class="ga-avatar"><i class="fa-solid fa-user"></i></span>';return`<tr class="${e.isMe?"ga-me":""}">
    <td>${t}</td>
    <td><span class="ga-player">${n}<span>${B(e.name)}${e.isMe?" (bạn)":""}</span></span></td>
    <td>${Number(e.score).toLocaleString("vi-VN")}</td>
  </tr>`}async function y(e){const t=document.getElementById("ga-rows");if(!t)return;const n=++w,i=s=>{t.innerHTML=`<tr><td colspan="3" class="ga-note">${s}</td></tr>`};i("Đang tải…");try{const s=await fetch(`/api/arena/leaderboard?game=${e}&level=${h}&period=${E}`,{headers:G()});if(!s.ok)throw new Error(s.status);const a=await s.json();if(n!==w)return;const o=a.top.slice(0,A);a.me&&a.me.rank>A&&o.push(a.me),o.length?t.innerHTML=o.map(ut).join(""):i("Chưa có ai chơi. Hãy là người đầu tiên!")}catch{n===w&&i("Không tải được bảng xếp hạng.")}}async function M(e,t,n){try{const i=await fetch("/api/arena/score",{method:"POST",headers:{"Content-Type":"application/json",...G()},body:JSON.stringify({game:e,level:t,score:n})});if(!i.ok){const a=new Error("HTTP "+i.status);throw a.status=i.status,a}const s=await i.json();s.newBest&&T(`Kỷ lục mới của bạn: ${s.best.toLocaleString("vi-VN")} điểm!`),y(e)}catch(i){console.warn("[arena] gửi điểm lỗi:",e,t,n,i);const s=i&&i.status===401?" (phiên đăng nhập hết hạn, hãy đăng nhập lại)":i&&i.status?` (mã lỗi ${i.status})`:" (lỗi mạng)";T("Chưa lưu được điểm lên bảng xếp hạng"+s+".",!0)}}async function D(e){if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("chơi Game xếp hạng",()=>D(e));return}if(h!=="1"&&typeof window.isUserVip=="function"&&!window.isUserVip()){typeof window.requireVip=="function"&&window.requireVip(`Game xếp hạng HSK ${h}`);return}if(c)return;const t=c={game:e,level:h};if(!e.engine){const s=new URLSearchParams({arena:"1",level:t.level,version:"3.0",mode:"zh-vi",autostart:"1"});k(`<iframe class="ga-frame" src="/quiz-game.html?${s}" allow="autoplay" title="${e.name}"></iframe>`);return}k('<p class="ga-loading">Đang tải từ vựng…</p>');let n=[];try{n=(await(await fetch(`/api/vocabulary?level=${t.level}&version=3.0&curriculum=hsk`,{headers:G()})).json()).filter(a=>a.word&&a.pinyin&&a.meaning)}catch{}if(c!==t)return;if(n.length<12){d(),T("Không tải được từ vựng cho cấp độ này.",!0);return}k('<div class="notebook-games-hub-wrapper"><div class="games-hub-content"><div id="game-active-viewport" class="game-active-viewport"></div></div></div>');const i=p.querySelector("#game-active-viewport");t.engine=new e.engine(i,n,d,{competitive:!0,onScore:s=>M(e.key,t.level,s)}),t.engine.start()}function k(e){p.innerHTML=`<button type="button" class="ga-exit"><i class="fa-solid fa-xmark"></i> Thoát</button>${e}`,p.querySelector(".ga-exit").addEventListener("click",d),p.hidden=!1,document.body.classList.add("ga-playing")}function d(){const e=c;if(e){if(c=null,e.engine)try{e.engine.stopAndExit()}catch(t){console.warn("Stop game failed:",t)}else e.pendingScore&&M(e.game.key,e.level,e.pendingScore);p.hidden=!0,p.innerHTML="",document.body.classList.remove("ga-playing"),y(e.game.key)}}window.addEventListener("message",e=>{const t=p.querySelector("iframe");!c||!t||e.source!==t.contentWindow||e.origin!==location.origin||!e.data||(e.data.type==="ARENA_SCORE"&&e.data.level===c.level?e.data.done?(c.pendingScore=0,e.data.score>0&&M(c.game.key,c.level,e.data.score)):c.pendingScore=e.data.score:(e.data.type==="CLOSE_GAME_IFRAME"||e.data.type==="EXIT_GAME")&&d())});window.exitNotebookGamesHub=d;document.getElementById("ga-back").addEventListener("click",()=>{const e=P();c?d():e.name==="arena"?location.hash="thi-dau":e.name==="versus"?location.hash="":e.name==="lobby"?location.hash="doi-khang":e.name==="list"?location.hash="":location.href="/index.html"});window.addEventListener("hashchange",W);window.addEventListener("pagehide",d);W();
