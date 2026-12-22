import{h as wt}from"./vendor-BfYXEYrK.js";const Q={},nt=new Set;let X=null,O=null,tt=null,ot=0,J=null;function ct(){try{const r=localStorage.getItem("user")||localStorage.getItem("currentUser")||localStorage.getItem("hongtai_user")||localStorage.getItem("hongtai_current_user")||sessionStorage.getItem("user");if(!r)return null;const e=JSON.parse(r);return e&&e.email?e:null}catch{return null}}function at(){const r=ct();return r&&r.email?String(r.email).toLowerCase().trim():null}function st(){try{const r=localStorage.getItem("session_token");if(r)return r;const e=ct();if(e&&e.token)return e.token}catch{}return null}function dt(r={}){const e={...r},o=st();return o&&(e.Authorization=`Bearer ${o}`,e["x-session-token"]=o),e}async function xt(r=!1){const e=at(),o=st();if(!e&&!o)return null;const l=Date.now();return!r&&O&&tt===e&&l-ot<2500?O:(J&&!r||(J=(async()=>{try{const c=await fetch("/api/user/app-state",{method:"GET",headers:dt(),credentials:"include",cache:"no-store"});if(!c.ok)return null;const a=await c.json();return a&&a.success&&a.appState?(O=a.appState,tt=a.email||e,ot=Date.now(),O):null}catch{return null}finally{J=null}})()),J)}function vt(r,e,o={}){if(!r)return;const l=at(),c=st();if(!(!l&&!c)){if(Q[r]=e,o.exact&&nt.add(r),O&&tt===l&&(O[r]=e),o.immediate){Z({keepalive:!!o.keepalive});return}X&&clearTimeout(X),X=setTimeout(()=>{X=null,Z()},o.delayMs||350)}}async function Z(r={}){X&&(clearTimeout(X),X=null);const e=Object.keys(Q);if(e.length===0)return null;const o={};e.forEach(a=>{o[a]=Q[a],delete Q[a]});const l=Array.from(nt);nt.clear();const c=JSON.stringify({patch:o,exactSections:l,exactCustomLists:l.includes("customLists")});try{const a=await fetch("/api/user/app-state",{method:"POST",headers:dt({"Content-Type":"application/json"}),body:c,credentials:"include",keepalive:!!r.keepalive});if(a.ok){const g=await a.json().catch(()=>null);if(g&&g.success&&g.appState)return O=g.appState,tt=at(),ot=Date.now(),O}}catch{r.keepalive||(Object.assign(Q,o),l.forEach(a=>nt.add(a)))}return null}function mt(){O=null,tt=null,ot=0}async function kt(){mt();try{["user","currentUser","hongtai_user","hongtai_current_user","session_token","reading_completed_articles","reading_random_seen_ids","reading_last_article_id","hongtai_reorder_streak","hongtai_reorder_correct","hsk_completed_passages","hsk_passage_last_id_global"].forEach(e=>{try{localStorage.removeItem(e)}catch{}});for(let e=localStorage.length-1;e>=0;e--){const o=localStorage.key(e);if(o&&(o.startsWith("hongtai_book_progress_")||o.startsWith("quiz_stars_")))try{localStorage.removeItem(o)}catch{}}try{sessionStorage.removeItem("user")}catch{}}catch{}if(typeof window<"u"&&"caches"in window)try{await caches.delete("tiengtrung_vocab_cache_v2")}catch{}}typeof window<"u"&&(window.addEventListener("pagehide",()=>{Z({keepalive:!0})}),document.addEventListener("visibilitychange",()=>{document.visibilityState==="hidden"&&Z({keepalive:!0})}),window.HongTaiCloudState={getStoredUser:ct,getCurrentUserEmail:at,getSessionToken:st,getAuthHeaders:dt,fetchCloudAppState:xt,queueCloudAppStateSave:vt,flushCloudAppState:Z,invalidateCloudAppStateCache:mt,clearLocalUserCachesOnLogout:kt});const ft=()=>{var r;try{return"pending_study_secs_"+(((r=JSON.parse(localStorage.getItem("user")||"null"))==null?void 0:r.email)||"guest")}catch{return"pending_study_secs_guest"}};function St(){const r=ft(),e=Number(localStorage.getItem(r))||0;return localStorage.removeItem(r),e}function gt(r){const e=ft();try{localStorage.setItem(e,String(Math.min(6*3600,(Number(localStorage.getItem(e))||0)+r)))}catch{}}const rt="__hongtai_seasonal_particles__";function bt(){return window[rt]||(window[rt]={canvas:null,ctx:null,width:0,height:0,dpr:1,particles:[],animFrameId:null,lastTime:0,season:"autumn",isInitialized:!1,resizeTimer:null,lastWidth:0,lastHeight:0}),window[rt]}function lt(){if(window.self!==window.top)return;const r=bt();if(r.isInitialized&&r.animFrameId)return;let e=document.getElementById("seasonal-particle-canvas");e?(e.style.position="fixed",e.style.inset="0",e.style.width="100%",e.style.height="100%",e.style.pointerEvents="none",e.style.zIndex="1",e.style.webkitBackfaceVisibility="hidden",e.style.backfaceVisibility="hidden"):(e=document.createElement("canvas"),e.id="seasonal-particle-canvas",e.style.cssText="position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; -webkit-backface-visibility: hidden; backface-visibility: hidden;",document.body?document.body.insertBefore(e,document.body.firstChild):document.addEventListener("DOMContentLoaded",()=>{document.getElementById("seasonal-particle-canvas")||document.body.insertBefore(e,document.body.firstChild)})),r.canvas=e;const o=e.getContext("2d",{alpha:!0});if(!o)return;r.ctx=o;const l=new Date().getMonth()+1;let c="autumn";l>=1&&l<=3?c="spring":l>=4&&l<=6?c="summer":l>=7&&l<=9?c="autumn":c="winter",window.location.pathname.includes("documents")&&(c="winter"),r.season=c;const a=(S=!1)=>{if(!r.canvas)return;const q=window.innerWidth||document.documentElement.clientWidth||360,I=window.innerHeight||document.documentElement.clientHeight||640,L=q<768;if(!S&&L&&r.lastWidth>0){const z=Math.abs(q-r.lastWidth),d=Math.abs(I-r.lastHeight);if(z<10&&d<140)return}r.lastWidth=q,r.lastHeight=I,r.width=q,r.height=I;const C=Math.min(window.devicePixelRatio||1,2);r.dpr=C,r.canvas.width=Math.floor(q*C),r.canvas.height=Math.floor(I*C),r.canvas.style.width=q+"px",r.canvas.style.height=I+"px",r.ctx.setTransform(C,0,0,C,0,0)};a(!0),window.addEventListener("resize",()=>{r.resizeTimer&&clearTimeout(r.resizeTimer),r.resizeTimer=setTimeout(()=>{a(!1)},150)},{passive:!0});const g=r.width<768,h=g?12:20;r.particles=[];for(let S=0;S<h;S++){const q=S%3===0;r.particles.push({baseX:Math.random()*r.width,x:0,y:Math.random()*(r.height+60)-30,size:c==="winter"?Math.random()*3.2+2:g?Math.random()*4.5+4:Math.random()*5.5+5,speedY:c==="winter"?Math.random()*.5+.3:Math.random()*.55+.35,swayAmp:Math.random()*25+15,swayFreq:Math.random()*.012+.008,phase:Math.random()*Math.PI*2,baseRotation:Math.random()*360,rotSpeed:(Math.random()-.5)*.4,opacity:g?Math.random()*.3+.35:Math.random()*.35+.4,colorType:S%4,shape:q?"leaf_maple":"leaf_petal"})}function v(S){if(localStorage.getItem("particles_enabled")==="false"||document.hidden){r.ctx&&r.ctx.clearRect(0,0,r.width,r.height),r.animFrameId=null;return}r.lastTime||(r.lastTime=S);const q=S-r.lastTime;r.lastTime=S;const I=Math.min(Math.max(q/16.667,.3),1.8),L=r.width,C=r.height,z=r.season,d=r.ctx;d.clearRect(0,0,L,C);const P=r.particles.length;for(let u=0;u<P;u++){const s=r.particles[u];s.y+=s.speedY*I;const b=Math.sin(s.y*s.swayFreq+s.phase)*s.swayAmp;if(s.x=s.baseX+b,s.baseRotation+=s.rotSpeed*I,s.y>C+35&&(s.y=-35,s.baseX=Math.random()*L,s.phase=Math.random()*Math.PI*2),s.baseX>L+40&&(s.baseX=-30),s.baseX<-40&&(s.baseX=L+30),d.save(),d.translate(s.x,s.y),z==="autumn"){const B=s.baseRotation*Math.PI/180+Math.sin(s.y*.015+s.phase)*.35,A=Math.cos(s.y*.018+s.phase);d.rotate(B),d.scale(A,1),d.globalAlpha=s.opacity;let y="#f59e0b";if(s.colorType===1?y="#ea580c":s.colorType===2?y="#e11d48":s.colorType===3&&(y="#d97706"),d.fillStyle=y,d.beginPath(),s.shape==="leaf_maple"){const f=s.size;d.moveTo(0,-f),d.quadraticCurveTo(f*.45,-f*.3,f*.7,-f*.1),d.quadraticCurveTo(f*.35,f*.2,f*.4,f*.7),d.quadraticCurveTo(0,f*.4,-f*.4,f*.7),d.quadraticCurveTo(-f*.35,f*.2,-f*.7,-f*.1),d.quadraticCurveTo(-f*.45,-f*.3,0,-f)}else{const f=s.size;d.moveTo(0,-f),d.bezierCurveTo(f*.55,-f*.4,f*.55,f*.4,0,f),d.bezierCurveTo(-f*.55,f*.4,-f*.55,-f*.4,0,-f)}d.fill()}else if(z==="winter")if(d.rotate(s.baseRotation*Math.PI/180),d.globalAlpha=s.opacity,s.shape==="leaf_maple"){d.strokeStyle="rgba(255, 255, 255, 0.9)",d.lineWidth=Math.max(1,s.size*.2),d.lineCap="round",d.beginPath();for(let B=0;B<6;B++)d.moveTo(0,0),d.lineTo(0,s.size),d.moveTo(0,s.size*.55),d.lineTo(s.size*.25,s.size*.75),d.moveTo(0,s.size*.55),d.lineTo(-s.size*.25,s.size*.75),d.rotate(Math.PI/3);d.stroke()}else{const B=d.createRadialGradient(0,0,0,0,0,s.size);B.addColorStop(0,"rgba(255, 255, 255, 0.95)"),B.addColorStop(.4,"rgba(224, 242, 254, 0.75)"),B.addColorStop(1,"rgba(255, 255, 255, 0)"),d.fillStyle=B,d.beginPath(),d.arc(0,0,s.size,0,Math.PI*2),d.fill()}else if(z==="spring"){const B=s.baseRotation*Math.PI/180;d.rotate(B),d.scale(Math.cos(s.y*.02+s.phase),1),d.globalAlpha=s.opacity,d.fillStyle="rgba(255, 183, 197, 0.85)",d.beginPath(),d.ellipse(0,0,s.size,s.size*.55,0,0,Math.PI*2),d.fill()}else if(z==="summer"){const B=s.baseRotation*Math.PI/180;d.rotate(B),d.scale(Math.cos(s.y*.02+s.phase),1),d.globalAlpha=s.opacity,d.fillStyle="rgba(74, 222, 128, 0.8)",d.beginPath(),d.ellipse(0,0,s.size,s.size*.45,.3,0,Math.PI*2),d.fill()}d.restore()}r.animFrameId=requestAnimationFrame(v)}function x(){r.animFrameId&&(cancelAnimationFrame(r.animFrameId),r.animFrameId=null),localStorage.getItem("particles_enabled")!=="false"&&!document.hidden&&(r.lastTime=performance.now(),r.animFrameId=requestAnimationFrame(v))}r.startLoop=x,r.isInitialized=!0;const m=localStorage.getItem("particles_enabled")!=="false";e&&(e.style.display=m?"block":"none"),m&&x(),document.addEventListener("visibilitychange",()=>{document.hidden?r.animFrameId&&(cancelAnimationFrame(r.animFrameId),r.animFrameId=null):x()}),window.startParticleLoop=x}window.initSeasonalParticles=lt;window.updateParticleToggleBtns=function(r){const e=document.querySelectorAll("#particle-toggle-btn, .particle-toggle-btn"),o=`<svg class="header-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${r?"#38bdf8":"#94a3b8"}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="${r?"":"opacity: 0.4;"}"><line x1="12" y1="2" x2="12" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line><line x1="4.93" y1="19.07" x2="19.07" y2="4.93"></line><polyline points="9 3.5 12 6.5 15 3.5"></polyline><polyline points="9 20.5 12 17.5 15 20.5"></polyline><polyline points="3.5 9 6.5 12 3.5 15"></polyline><polyline points="20.5 9 17.5 12 20.5 15"></polyline></svg>`;e.forEach(l=>{r?(l.classList.remove("particles-off"),l.innerHTML=o,l.title="Tắt hiệu ứng mùa rơi (Đang BẬT)"):(l.classList.add("particles-off"),l.innerHTML=o,l.title="Bật hiệu ứng mùa rơi (Đang TẮT)")})};function yt(){const r=Date.now();if(window.__lastParticleToggleTime&&r-window.__lastParticleToggleTime<320)return;window.__lastParticleToggleTime=r;const o=!(localStorage.getItem("particles_enabled")!=="false");localStorage.setItem("particles_enabled",o?"true":"false"),typeof window.updateParticleToggleBtns=="function"&&window.updateParticleToggleBtns(o);const l=document.getElementById("seasonal-particle-canvas");l&&(l.style.display=o?"block":"none");const c=bt();o?typeof c.startLoop=="function"?c.startLoop():typeof window.startParticleLoop=="function"&&window.startParticleLoop():(c.animFrameId&&(cancelAnimationFrame(c.animFrameId),c.animFrameId=null),c.ctx&&c.width&&c.height&&c.ctx.clearRect(0,0,c.width,c.height)),typeof window.showToast=="function"&&window.showToast(o?"Đã bật hiệu ứng mùa rơi ❄️":"Đã tắt hiệu ứng mùa rơi để tăng tốc độ ⚡")}window.toggleSeasonalParticles=yt;document.addEventListener("click",r=>{r.target.closest("#particle-toggle-btn, .particle-toggle-btn")&&yt()});(function(){if(window.__hasMainStudyTimer)return;let e=0;const o=window.location.origin.includes("5173")?"http://localhost:5000":window.location.origin;function l(c){if(!c||c<=0)return;const a=new Date().toLocaleDateString("sv");let g="guest";try{const v=localStorage.getItem("user");if(v){const x=JSON.parse(v);x&&x.email&&(g=x.email)}}catch{}const h=g!=="guest"?`daily_study_history_${g}`:"daily_study_history_guest";try{const v=localStorage.getItem(h),x=v?JSON.parse(v):{};x[a]=(x[a]||0)+c,localStorage.setItem(h,JSON.stringify(x));const m=g!=="guest"?`user_stats_${g}`:"user_stats_guest",S=localStorage.getItem(m),q=S?JSON.parse(S):{streak:0,studyTime:0};q.studyTime=(q.studyTime||0)+c,localStorage.setItem(m,JSON.stringify(q))}catch{}}setInterval(()=>{if(!window.__hasMainStudyTimer&&document.visibilityState==="visible"&&(e++,e>=15)){const c=e;e=0;const a=new Date().toLocaleDateString("sv");l(c);const g=localStorage.getItem("session_token"),h={"Content-Type":"application/json"};g&&(h.Authorization=`Bearer ${g}`,h["x-session-token"]=g);const v=c+St();fetch(o+"/api/user/stats/sync",{method:"POST",headers:h,body:JSON.stringify({incrementStudyTime:v,localDateStr:a}),credentials:"include"}).then(x=>(x.status>=500&&gt(v),x.ok?x.json():null)).then(x=>{if(x&&x.dailyHistory){let m=null;try{const S=localStorage.getItem("user");if(S){const q=JSON.parse(S);q&&q.email&&(m=q.email)}}catch{}if(m)try{localStorage.setItem(`daily_study_history_${m}`,JSON.stringify(x.dailyHistory)),localStorage.setItem(`user_stats_${m}`,JSON.stringify({streak:x.streak,studyTime:x.studyTime}))}catch{}}}).catch(()=>gt(v))}},1e3)})();if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{lt();const r=localStorage.getItem("particles_enabled")!=="false";window.updateParticleToggleBtns&&window.updateParticleToggleBtns(r)});else{lt();const r=localStorage.getItem("particles_enabled")!=="false";window.updateParticleToggleBtns&&window.updateParticleToggleBtns(r)}class ht{constructor(){this.isActive=!1,this.isDrawing=!1,this.mode="pen",this.color="#ef4444",this.lineWidth=4,this.highlighterWidth=28,this.laserWidth=16,this.eraserWidth=28,this.history=[],this.redoStack=[],this.maxHistory=20,this.laserTrails=[],this.laserAnimFrame=null,this.isVisible=!0,this.canvas=null,this.ctx=null,this.bubble=null,this.toolbar=null,this.eraserCursor=null,this.lastX=0,this.lastY=0,this.isDraggingBubble=!1,this.isDraggingToolbar=!1,this.init()}init(){window.self===window.top&&(document.getElementById("screen-drawing-canvas-overlay")||(this.createCanvas(),this.createFloatingBubble(),this.createToolbar(),this.bindEvents(),this.initHotkeys(),window.screenDrawingTool=this,window.toggleScreenDrawing=e=>this.toggle(e),window.clearScreenDrawing=()=>this.clear(),window.setScreenDrawingMode=e=>this.setMode(e),window.setScreenDrawingColor=e=>this.setColor(e),window.setScreenDrawingWidth=e=>this.setWidth(e)))}createCanvas(){this.canvas=document.createElement("canvas"),this.canvas.id="screen-drawing-canvas-overlay",this.canvas.className="screen-drawing-canvas",document.body.appendChild(this.canvas),this.ctx=this.canvas.getContext("2d",{willReadFrequently:!0}),this.resizeCanvas(),window.addEventListener("resize",()=>this.resizeCanvas()),window.addEventListener("orientationchange",()=>setTimeout(()=>this.resizeCanvas(),120)),window.visualViewport&&(window.visualViewport.addEventListener("resize",()=>this.resizeCanvas()),window.visualViewport.addEventListener("scroll",()=>this.resizeCanvas()))}resizeCanvas(){if(!this.canvas)return;const e=this.canvas.getBoundingClientRect(),o=Math.max(window.innerWidth,Math.round(e.width||0),document.documentElement.clientWidth||0),l=Math.max(window.innerHeight,Math.round(e.height||0),document.documentElement.clientHeight||0);if(this.canvas.width===o&&this.canvas.height===l)return;let c=null;this.canvas.width>0&&this.canvas.height>0&&(c=document.createElement("canvas"),c.width=this.canvas.width,c.height=this.canvas.height,c.getContext("2d").drawImage(this.canvas,0,0)),this.canvas.width=o,this.canvas.height=l,this.canvas.style.width="100vw",this.canvas.style.height="100vh",this.ctx.lineCap="round",this.ctx.lineJoin="round",c&&this.ctx.drawImage(c,0,0,c.width,c.height,0,0,o,l)}createFloatingBubble(){this.bubble=document.createElement("div"),this.bubble.id="screen-pen-floating-bubble",this.bubble.className="screen-pen-floating-bubble",this.bubble.title="Bật/Tắt Bút viết tay lên màn hình (Phím D)",this.bubble.innerHTML=`
      <div class="bubble-inner">
        <i class="fa-solid fa-pen-nib bubble-icon"></i>
      </div>
      <span class="bubble-badge" title="Chế độ giảng dạy">✏️</span>
    `,this.bubble.style.display="none",document.body.appendChild(this.bubble)}createToolbar(){this.toolbar=document.createElement("div"),this.toolbar.id="screen-drawing-toolbar",this.toolbar.className="screen-drawing-toolbar",this.toolbar.style.display="none",this.toolbar.innerHTML=`
      <!-- Drag Handle -->
      <div class="dt-drag-handle" title="Kéo để di chuyển thanh công cụ">
        <i class="fa-solid fa-grip-vertical"></i>
      </div>

      <!-- Mode Buttons -->
      <div class="dt-group dt-modes">
        <button class="dt-btn active" data-mode="pen" title="Bút viết thường (Phím P)">
          <i class="fa-solid fa-pen"></i>
          <span class="dt-label">Bút</span>
        </button>
        <button class="dt-btn" data-mode="highlighter" title="Bút dạ quang / Tô sáng (Phím H)">
          <i class="fa-solid fa-highlighter"></i>
          <span class="dt-label">Dạ quang</span>
        </button>
        <button class="dt-btn" data-mode="laser" title="Bút laser chỉ điểm (Phím L)">
          <i class="fa-solid fa-wand-magic-sparkles"></i>
          <span class="dt-label">Laser</span>
        </button>
        <button class="dt-btn" data-mode="eraser" title="Tẩy nét vẽ (Phím E)">
          <i class="fa-solid fa-eraser"></i>
          <span class="dt-label">Tẩy</span>
        </button>
      </div>

      <div class="dt-divider"></div>

      <!-- Color Palette -->
      <div class="dt-group dt-colors">
        <button class="dt-color-btn active" data-color="#ef4444" style="background: #ef4444;" title="Đỏ"></button>
        <button class="dt-color-btn" data-color="#fbbf24" style="background: #fbbf24;" title="Vàng"></button>
        <button class="dt-color-btn" data-color="#10b981" style="background: #10b981;" title="Xanh lá"></button>
        <button class="dt-color-btn" data-color="#38bdf8" style="background: #38bdf8;" title="Xanh dương"></button>
        <button class="dt-color-btn" data-color="#c084fc" style="background: #c084fc;" title="Tím"></button>
        <button class="dt-color-btn" data-color="#ff7f50" style="background: #ff7f50;" title="Cam"></button>
        <button class="dt-color-btn" data-color="#facc15" style="background: #facc15;" title="Vàng chanh"></button>
        <button class="dt-color-btn" data-color="#ffffff" style="background: #ffffff; border: 1.5px solid rgba(255,255,255,0.5);" title="Trắng"></button>
        <button class="dt-color-btn" data-color="#000000" style="background: #000000;" title="Đen"></button>
        <!-- Custom color picker -->
        <label class="dt-color-picker-wrap" title="Chọn màu tùy ý">
          <input type="color" id="dt-custom-color-input" value="#ef4444" style="opacity:0;position:absolute;width:0;height:0;">
          <span class="dt-color-picker-btn" id="dt-custom-color-preview" style="background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red);">
            <i class="fa-solid fa-palette" style="font-size:0.72rem; color:#fff; text-shadow:0 1px 3px rgba(0,0,0,0.8);"></i>
          </span>
        </label>
      </div>

      <div class="dt-divider"></div>

      <!-- Size Selector -->
      <div class="dt-group dt-sizes">
        <button class="dt-size-btn active" data-size="3" title="Nét mảnh (3px)">
          <span style="width: 6px; height: 6px; border-radius: 50%; background: currentColor;"></span>
        </button>
        <button class="dt-size-btn" data-size="6" title="Nét vừa (6px)">
          <span style="width: 10px; height: 10px; border-radius: 50%; background: currentColor;"></span>
        </button>
        <button class="dt-size-btn" data-size="12" title="Nét dày (12px)">
          <span style="width: 16px; height: 16px; border-radius: 50%; background: currentColor;"></span>
        </button>
        <button class="dt-size-btn" data-size="24" title="Nét cực to (24px)">
          <span style="width: 22px; height: 22px; border-radius: 50%; background: currentColor;"></span>
        </button>
      </div>

      <div class="dt-divider"></div>

      <!-- Actions -->
      <div class="dt-group dt-actions">
        <button class="dt-btn dt-action-btn" id="dt-undo-btn" title="Hoàn tác nét vẽ (Ctrl + Z)">
          <i class="fa-solid fa-rotate-left"></i>
        </button>
        <button class="dt-btn dt-action-btn" id="dt-redo-btn" title="Làm lại nét vẽ (Ctrl + Y)">
          <i class="fa-solid fa-rotate-right"></i>
        </button>
        <button class="dt-btn dt-action-btn dt-btn-clear" id="dt-clear-btn" title="Xóa sạch toàn bộ nét vẽ (Phím C)">
          <i class="fa-solid fa-trash-can"></i>
        </button>
        <button class="dt-btn dt-action-btn" id="dt-vis-btn" title="Ẩn/Hiện nét vẽ">
          <i class="fa-solid fa-eye"></i>
        </button>
        <button class="dt-btn dt-action-btn" id="dt-save-btn" title="Chụp & Cắt màn hình (Win + Shift + S / Shift + S)">
          <i class="fa-solid fa-camera"></i>
        </button>
      </div>

      <div class="dt-divider"></div>

      <!-- Close / Collapse Button -->
      <button class="dt-btn dt-close-btn" id="dt-close-btn" title="Thu gọn / Đóng chế độ vẽ (Phím D hoặc ESC)">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `,document.body.appendChild(this.toolbar)}bindEvents(){this.bubble.addEventListener("click",m=>{m.stopPropagation(),this.toggle()}),this.bubble.addEventListener("touchend",m=>{m.preventDefault(),m.stopPropagation(),this.toggle()},{passive:!1});const e=this.toolbar.querySelector(".dt-drag-handle");this.makeDraggable(this.toolbar,e),this.toolbar.querySelectorAll(".dt-modes .dt-btn").forEach(m=>{m.addEventListener("click",S=>{S.stopPropagation(),this.setMode(m.dataset.mode)})}),this.toolbar.querySelectorAll(".dt-color-btn").forEach(m=>{m.addEventListener("click",S=>{S.stopPropagation(),this.setColor(m.dataset.color)})}),this.toolbar.querySelectorAll(".dt-size-btn").forEach((m,S)=>{m.addEventListener("click",q=>{if(q.stopPropagation(),this.mode==="pen"){const I=[3,6,12,24];this.setWidth(I[S])}else if(this.mode==="highlighter"){const I=[15,28,48,80];this.setHighlighterWidth(I[S])}else if(this.mode==="laser"){const I=[8,16,30,50];this.setLaserWidth(I[S])}else if(this.mode==="eraser"){const I=[12,28,56,110];this.setEraserWidth(I[S])}})});const o=document.getElementById("dt-undo-btn");o&&o.addEventListener("click",m=>{m.stopPropagation(),this.undo()});const l=document.getElementById("dt-redo-btn");l&&l.addEventListener("click",m=>{m.stopPropagation(),this.redo()});const c=document.getElementById("dt-clear-btn");c&&c.addEventListener("click",m=>{m.stopPropagation(),this.clear()});const a=document.getElementById("dt-vis-btn");a&&a.addEventListener("click",m=>{m.stopPropagation(),this.toggleVisibility()});const g=document.getElementById("dt-save-btn");g&&g.addEventListener("click",m=>{m.stopPropagation(),this.saveImage()});const h=document.getElementById("dt-close-btn");h&&h.addEventListener("click",m=>{m.stopPropagation(),this.toggle(!1)});const v=document.getElementById("dt-custom-color-input"),x=document.getElementById("dt-custom-color-preview");v&&(v.addEventListener("input",m=>{const S=m.target.value;this.setColor(S),this.toolbar.querySelectorAll(".dt-color-btn").forEach(q=>q.classList.remove("active")),x&&(x.style.background=S,x.innerHTML="")}),v.addEventListener("change",m=>{const S=m.target.value;this.setColor(S),this.toolbar.querySelectorAll(".dt-color-btn").forEach(q=>q.classList.remove("active")),x&&(x.style.background=S,x.innerHTML="")})),x&&x.addEventListener("click",m=>{m.stopPropagation(),v&&v.click()}),this.canvas.addEventListener("pointerdown",m=>this.handlePointerStart(m)),this.canvas.addEventListener("pointermove",m=>{this.updateEraserCursorPos(m),this.handlePointerMove(m)}),this.canvas.addEventListener("pointerup",m=>this.handlePointerEnd(m)),this.canvas.addEventListener("pointercancel",m=>this.handlePointerEnd(m)),this.canvas.addEventListener("pointerleave",m=>{this.eraserCursor&&(this.eraserCursor.style.display="none"),this.handlePointerEnd(m)})}makeDraggable(e,o,l,c){let g=0,h=0,v=0,x=0,m=!1,S=!1;const q=C=>{if(C.target.closest("button")&&o!==e)return;m=!0,S=!1;const z=C.clientX||C.touches&&C.touches[0].clientX,d=C.clientY||C.touches&&C.touches[0].clientY;g=z,h=d;const P=e.getBoundingClientRect();v=P.left,x=P.top,document.addEventListener("pointermove",I),document.addEventListener("pointerup",L)},I=C=>{if(!m)return;const z=C.clientX||C.touches&&C.touches[0].clientX,d=C.clientY||C.touches&&C.touches[0].clientY,P=z-g,u=d-h,s=Math.sqrt(P*P+u*u);if(!S&&s<8)return;S||(S=!0,e.style.right="auto",e.style.bottom="auto",e.style.left=v+"px",e.style.top=x+"px",l&&l());const b=Math.max(10,Math.min(window.innerWidth-e.offsetWidth-10,v+P)),B=Math.max(10,Math.min(window.innerHeight-e.offsetHeight-10,x+u));e.style.left=b+"px",e.style.top=B+"px"},L=()=>{m&&(m=!1,document.removeEventListener("pointermove",I),document.removeEventListener("pointerup",L),S&&c&&c(),S=!1)};o.addEventListener("pointerdown",q)}toggle(e){const o=typeof e=="boolean"?e:!this.isActive;if(o&&typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("sử dụng Bút vẽ màn hình");return}this.isActive=o,this.canvas.classList.toggle("active",this.isActive),this.bubble.classList.toggle("active",this.isActive),this.toolbar.classList.toggle("active",this.isActive),this.toolbar.style.display=this.isActive?"flex":"none",document.body.classList.toggle("screen-drawing-active",this.isActive),this.isActive&&(this.resizeCanvas(),this.showToast("✏️ Đã BẬT Bút vẽ màn hình! Bạn có thể viết, vẽ hoặc ghi chú tự do."))}setMode(e){this.mode=e,this.toolbar.querySelectorAll(".dt-modes .dt-btn").forEach(o=>{o.classList.toggle("active",o.dataset.mode===e)}),this.canvas.setAttribute("data-mode",e),this.updateSizeButtonsUI(),e!=="eraser"&&this.eraserCursor&&(this.eraserCursor.style.display="none")}setColor(e){this.color=e,this.toolbar.querySelectorAll(".dt-color-btn").forEach(c=>{c.classList.toggle("active",c.dataset.color===e)});const o=document.getElementById("dt-custom-color-preview"),l=document.getElementById("dt-custom-color-input");o&&this.toolbar.querySelector(`.dt-color-btn[data-color="${e}"]`)&&(o.style.background="conic-gradient(red, yellow, lime, cyan, blue, magenta, red)",o.innerHTML='<i class="fa-solid fa-palette" style="font-size:0.72rem; color:#fff; text-shadow:0 1px 3px rgba(0,0,0,0.8);"></i>'),l&&(l.value=e),this.mode==="eraser"&&this.setMode("pen")}setWidth(e){this.lineWidth=e,this.updateSizeButtonsUI()}setHighlighterWidth(e){this.highlighterWidth=e,this.updateSizeButtonsUI()}setLaserWidth(e){this.laserWidth=e,this.updateSizeButtonsUI()}setEraserWidth(e){this.eraserWidth=e,this.updateSizeButtonsUI(),this.eraserCursor&&(this.eraserCursor.style.width=`${e}px`,this.eraserCursor.style.height=`${e}px`)}updateSizeButtonsUI(){const e=this.toolbar.querySelectorAll(".dt-size-btn");let o=[],l=0;this.mode==="pen"?(l=this.lineWidth,o=[{size:3,title:"Nét bút mảnh (3px)",dot:"6px"},{size:6,title:"Nét bút vừa (6px)",dot:"10px"},{size:12,title:"Nét bút dày (12px)",dot:"16px"},{size:24,title:"Nét bút cực to (24px)",dot:"22px"}]):this.mode==="highlighter"?(l=this.highlighterWidth||28,o=[{size:15,title:"Bút dạ quang mảnh (15px) - Tô gạch chân / từ",dot:"6px"},{size:28,title:"Bút dạ quang vừa (28px) - Tô cụm từ",dot:"10px"},{size:48,title:"Bút dạ quang dày (48px) - Tô nổi bật cả câu",dot:"16px"},{size:80,title:"Bút dạ quang cực to (80px) - Tô vùng lớn",dot:"22px"}]):this.mode==="laser"?(l=this.laserWidth||16,o=[{size:8,title:"Tia Laser mảnh (8px) - Chỉ điểm chi tiết",dot:"6px"},{size:16,title:"Tia Laser vừa (16px) - Chỉ điểm chuẩn",dot:"10px"},{size:30,title:"Tia Laser lớn (30px) - Nổi bật bài giảng",dot:"16px"},{size:50,title:"Tia Laser cực lớn (50px) - Gây chú ý mạnh",dot:"22px"}]):this.mode==="eraser"&&(l=this.eraserWidth||28,o=[{size:12,title:"Cục tẩy nhỏ (12px) - Xóa chi tiết nhỏ",dot:"6px"},{size:28,title:"Cục tẩy vừa (28px) - Xóa chữ / nét vựng",dot:"10px"},{size:56,title:"Cục tẩy to (56px) - Xóa vùng lớn",dot:"16px"},{size:110,title:"Cục tẩy cực to (110px) - Xóa siêu tốc",dot:"22px"}]),e.forEach((c,a)=>{const g=o[a]||o[0];c.classList.toggle("active",l===g.size),c.setAttribute("title",g.title);const h=c.querySelector("span");h&&(h.style.width=g.dot,h.style.height=g.dot)})}updateEraserCursorPos(e){this.isActive&&this.mode==="eraser"&&this.eraserCursor?(this.eraserCursor.style.display="block",this.eraserCursor.style.width=`${this.eraserWidth||28}px`,this.eraserCursor.style.height=`${this.eraserWidth||28}px`,this.eraserCursor.style.left=`${e.clientX}px`,this.eraserCursor.style.top=`${e.clientY}px`):this.eraserCursor&&(this.eraserCursor.style.display="none")}saveState(){try{const e=this.ctx.getImageData(0,0,this.canvas.width,this.canvas.height);this.history.push(e),this.history.length>this.maxHistory&&this.history.shift(),this.redoStack=[]}catch{}}undo(){if(this.history.length===0){this.clear();return}try{const e=this.ctx.getImageData(0,0,this.canvas.width,this.canvas.height);this.redoStack.push(e);const o=this.history.pop();this.ctx.putImageData(o,0,0)}catch{}}redo(){if(this.redoStack.length!==0)try{const e=this.ctx.getImageData(0,0,this.canvas.width,this.canvas.height);this.history.push(e);const o=this.redoStack.pop();this.ctx.putImageData(o,0,0)}catch{}}clear(){this.ctx&&this.canvas&&(this.saveState(),this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height),this.laserTrails=[],this.showToast("🗑️ Đã xóa sạch nét vẽ!"))}toggleVisibility(){this.isVisible=!this.isVisible,this.canvas.style.opacity=this.isVisible?"1":"0";const e=document.getElementById("dt-vis-btn");e&&(e.innerHTML=this.isVisible?'<i class="fa-solid fa-eye"></i>':'<i class="fa-solid fa-eye-slash" style="color: #ef4444;"></i>')}playShutterSound(){try{const e=window.AudioContext||window.webkitAudioContext;if(!e)return;const o=new e,l=o.currentTime,c=o.createOscillator(),a=o.createGain();c.type="triangle",c.frequency.setValueAtTime(140,l),c.frequency.exponentialRampToValueAtTime(35,l+.05),a.gain.setValueAtTime(.35,l),a.gain.exponentialRampToValueAtTime(.01,l+.05),c.connect(a),a.connect(o.destination),c.start(l),c.stop(l+.05);const g=o.createOscillator(),h=o.createGain();g.type="square",g.frequency.setValueAtTime(750,l+.04),g.frequency.exponentialRampToValueAtTime(120,l+.12),h.gain.setValueAtTime(.25,l+.04),h.gain.exponentialRampToValueAtTime(.001,l+.12),g.connect(h),h.connect(o.destination),g.start(l+.04),g.stop(l+.12)}catch{}}triggerShutterEffect(){this.playShutterSound();let e=document.getElementById("screen-camera-flash");e||(e=document.createElement("div"),e.id="screen-camera-flash",document.body.appendChild(e)),e.style.opacity="0.9",e.style.display="block",setTimeout(()=>{e.style.opacity="0",setTimeout(()=>{e&&e.parentNode&&e.parentNode.removeChild(e)},260)},50)}saveImage(){this.startSnipping()}startSnipping(){this.cancelSnipping(),this.isSnipping=!0;const e=document.createElement("div");e.id="screen-snipping-overlay",e.innerHTML=`
      <!-- Top Control Bar (Windows 11 Snipping Tool Style) -->
      <div class="snipping-top-bar" id="snipping-top-bar">
        <button class="snipping-mode-btn active" id="snip-mode-rect" title="Kéo thả chuột để cắt vùng tùy chọn">
          <i class="fa-solid fa-crop-simple"></i> <span>Cắt Vùng Chữ Nhật</span>
        </button>
        <button class="snipping-mode-btn" id="snip-mode-fullscreen" title="Chụp toàn bộ màn hình ngay lập tức">
          <i class="fa-solid fa-desktop"></i> <span>Toàn Màn Hình</span>
        </button>
        <button class="snipping-mode-btn" id="snip-mode-window" title="Chụp khung bài học / nội dung chính">
          <i class="fa-solid fa-window-maximize"></i> <span>Khung Bài Học</span>
        </button>
        <div style="width: 1px; height: 20px; background: rgba(255,255,255,0.2); margin: 0 4px;"></div>
        <button class="snipping-mode-btn" id="snip-mode-cancel" title="Hủy bỏ (Phím ESC)" style="color: #f87171;">
          <i class="fa-solid fa-xmark"></i> <span>Hủy (ESC)</span>
        </button>
      </div>
    `,document.body.appendChild(e);let o=!1,l=0,c=0,a=null,g=null;const h=e.querySelector("#snip-mode-rect"),v=e.querySelector("#snip-mode-fullscreen"),x=e.querySelector("#snip-mode-window"),m=e.querySelector("#snip-mode-cancel");h==null||h.addEventListener("click",L=>{L.stopPropagation(),e.querySelectorAll(".snipping-mode-btn").forEach(C=>C.classList.remove("active")),h.classList.add("active")}),v==null||v.addEventListener("click",L=>{L.stopPropagation(),this.cancelSnipping(),this.captureRegion(null)}),x==null||x.addEventListener("click",L=>{L.stopPropagation(),this.cancelSnipping();const z=(document.querySelector(".hero-stage-card")||document.querySelector(".dict-main-workspace-grid")||document.querySelector(".dict-page-container")||document.querySelector(".container")||document.body).getBoundingClientRect();this.captureRegion({x:Math.max(0,z.left),y:Math.max(0,z.top),width:Math.min(window.innerWidth,z.width),height:Math.min(window.innerHeight,z.height)})}),m==null||m.addEventListener("click",L=>{L.stopPropagation(),this.cancelSnipping()});const S=L=>{L.target.closest("#snipping-top-bar")||(L.preventDefault(),L.stopPropagation(),o=!0,l=L.clientX||(L.touches&&L.touches[0]?L.touches[0].clientX:0),c=L.clientY||(L.touches&&L.touches[0]?L.touches[0].clientY:0),a||(a=document.createElement("div"),a.id="snip-selection-box",g=document.createElement("div"),g.id="snip-dim-tag",a.appendChild(g),e.appendChild(a)),a.style.left=`${l}px`,a.style.top=`${c}px`,a.style.width="0px",a.style.height="0px",a.style.display="block")},q=L=>{if(!o||!a)return;L.preventDefault(),L.stopPropagation();const C=L.clientX||(L.touches&&L.touches[0]?L.touches[0].clientX:l),z=L.clientY||(L.touches&&L.touches[0]?L.touches[0].clientY:c),d=Math.min(l,C),P=Math.min(c,z),u=Math.abs(C-l),s=Math.abs(z-c);a.style.left=`${d}px`,a.style.top=`${P}px`,a.style.width=`${u}px`,a.style.height=`${s}px`,g&&(g.textContent=`${Math.round(u)} × ${Math.round(s)} px`)},I=L=>{if(!o)return;if(o=!1,!a){this.cancelSnipping();return}const C=a.getBoundingClientRect(),z=C.width,d=C.height,P=C.left,u=C.top;this.cancelSnipping(),z>12&&d>12?this.captureRegion({x:P,y:u,width:z,height:d}):this.captureRegion(null)};e.addEventListener("mousedown",S),e.addEventListener("mousemove",q),e.addEventListener("mouseup",I),e.addEventListener("touchstart",S,{passive:!1}),e.addEventListener("touchmove",q,{passive:!1}),e.addEventListener("touchend",I,{passive:!1})}cancelSnipping(){this.isSnipping=!1;const e=document.getElementById("screen-snipping-overlay");e&&e.parentNode&&e.parentNode.removeChild(e)}async captureRegion(e=null){try{this.triggerShutterEffect();const o=window.pageXOffset||document.documentElement.scrollLeft||document.body.scrollLeft||0,l=window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0,c=window.innerWidth,a=window.innerHeight;let g=0,h=0,v=c,x=a;e&&typeof e.width=="number"&&typeof e.height=="number"&&e.width>5&&e.height>5&&(g=Math.max(0,Math.min(c-5,Math.round(e.x))),h=Math.max(0,Math.min(a-5,Math.round(e.y))),v=Math.max(5,Math.min(c-g,Math.round(e.width))),x=Math.max(5,Math.min(a-h,Math.round(e.height))));const m=this.toolbar?this.toolbar.style.display:"none",S=this.bubble?this.bubble.style.display:"none",q=this.canvas?this.canvas.style.display:"none",I=document.getElementById("screen-drawing-eraser-cursor"),L=I?I.style.display:"none";this.toolbar&&(this.toolbar.style.display="none"),this.bubble&&(this.bubble.style.display="none"),I&&(I.style.display="none"),this.canvas&&(this.canvas.style.display="none"),await new Promise(s=>setTimeout(s,60));const C=Math.min(window.devicePixelRatio||1.5,2),z=document.fullscreenElement||document.body;let d=null;try{d=await wt(z,{useCORS:!0,allowTaint:!0,backgroundColor:null,scale:C,logging:!1,x:g+o,y:h+l,width:v,height:x,scrollX:o,scrollY:l,windowWidth:document.documentElement.clientWidth||c,windowHeight:document.documentElement.clientHeight||a,ignoreElements:s=>s.id==="screen-drawing-canvas-overlay"||s.id==="screen-drawing-toolbar"||s.id==="screen-pen-floating-bubble"||s.id==="screen-drawing-eraser-cursor"||s.id==="screen-snipping-overlay"||s.id==="screen-camera-flash"||s.id==="screen-snipping-preview-widget"||s.id==="screen-drawing-toast"||s.id==="lesson-toast"||s.id==="toast"})}catch(s){console.warn("html2canvas capture error:",s)}this.toolbar&&(this.toolbar.style.display=m),this.bubble&&(this.bubble.style.display=S),I&&(I.style.display=L),this.canvas&&(this.canvas.style.display=q);const P=document.createElement("canvas");P.width=Math.round(v*C),P.height=Math.round(x*C);const u=P.getContext("2d");d&&d.width>0&&d.height>0?u.drawImage(d,0,0,d.width,d.height,0,0,P.width,P.height):(u.fillStyle="#0f172a",u.fillRect(0,0,P.width,P.height)),this.canvas&&this.canvas.width>0&&this.canvas.height>0&&u.drawImage(this.canvas,g,h,v,x,0,0,P.width,P.height),P.toBlob(async s=>{if(!s){this.showToast("Lỗi khi xuất ảnh chụp màn hình!",!0);return}const b=P.toDataURL("image/png");let B=!1;try{if(navigator.clipboard&&window.ClipboardItem){const U=new ClipboardItem({"image/png":s});await navigator.clipboard.write([U]),B=!0}}catch(U){console.warn("Clipboard write permission:",U)}const A=new Date,f=`tieng-trung-hong-tai-snip-${`${A.getFullYear()}${String(A.getMonth()+1).padStart(2,"0")}${String(A.getDate()).padStart(2,"0")}_${String(A.getHours()).padStart(2,"0")}${String(A.getMinutes()).padStart(2,"0")}${String(A.getSeconds()).padStart(2,"0")}`}.png`,E=URL.createObjectURL(s),T=document.createElement("a");T.href=E,T.download=f,document.body.appendChild(T),T.click(),document.body.removeChild(T),setTimeout(()=>URL.revokeObjectURL(E),1e4),this.showSnippingPreviewWidget(s,b,f,B),this.showToast("📸 Đã cắt và chụp vùng chọn thành công!")},"image/png")}catch(o){console.error("Capture region error:",o),this.showToast("Có lỗi xảy ra khi chụp màn hình!",!0)}}showSnippingPreviewWidget(e,o,l,c){let a=document.getElementById("screen-snipping-preview-widget");a&&a.parentNode&&a.parentNode.removeChild(a),a=document.createElement("div"),a.id="screen-snipping-preview-widget",a.innerHTML=`
      <img src="${o}" class="snip-widget-thumb" alt="Ảnh chụp màn hình">
      <div style="flex: 1; min-width: 0;">
        <div class="snip-widget-title">
          <i class="fa-solid fa-camera-retro" style="color: #38bdf8;"></i> Đã Chụp Màn Hình!
        </div>
        <div class="snip-widget-sub">
          ${c?"Đã copy vào Clipboard (<strong>Ctrl + V</strong> để dán)":"Đã lưu file ảnh về máy của bạn"}
        </div>
        <div class="snip-widget-actions">
          <button class="snip-widget-btn primary" id="snip-copy-again-btn" title="Sao chép ảnh vào Clipboard">
            <i class="fa-solid fa-clipboard-check"></i> Copy lại
          </button>
          <button class="snip-widget-btn" id="snip-draw-btn" title="Mở bút vẽ ghi chú">
            <i class="fa-solid fa-pen-nib"></i> Bút vẽ
          </button>
          <button class="snip-widget-btn" id="snip-close-widget-btn" title="Đóng" style="color: #94a3b8;">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>
    `,document.body.appendChild(a);const g=a.querySelector("#snip-copy-again-btn"),h=a.querySelector("#snip-draw-btn"),v=a.querySelector("#snip-close-widget-btn");g==null||g.addEventListener("click",async()=>{try{if(navigator.clipboard&&window.ClipboardItem){const x=new ClipboardItem({"image/png":e});await navigator.clipboard.write([x]),this.showToast("📋 Đã sao chép lại vào Clipboard! Nhấn Ctrl + V để dán")}}catch{this.showToast("Không thể sao chép vào Clipboard trên trình duyệt này",!0)}}),h==null||h.addEventListener("click",()=>{this.isActive||this.toggle(!0),a&&a.parentNode&&a.parentNode.removeChild(a)}),v==null||v.addEventListener("click",()=>{a&&a.parentNode&&a.parentNode.removeChild(a)}),clearTimeout(this._widgetTimer),this._widgetTimer=setTimeout(()=>{a&&a.parentNode&&(a.style.opacity="0",a.style.transform="translateY(20px)",a.style.transition="all 0.3s ease",setTimeout(()=>{a&&a.parentNode&&a.parentNode.removeChild(a)},300))},5500)}getCanvasPoint(e){if(!this.canvas)return{x:0,y:0};const o=this.canvas.getBoundingClientRect();let l=e.clientX,c=e.clientY;l===void 0&&e.touches&&e.touches.length>0?(l=e.touches[0].clientX,c=e.touches[0].clientY):l===void 0&&e.changedTouches&&e.changedTouches.length>0&&(l=e.changedTouches[0].clientX,c=e.changedTouches[0].clientY),l=typeof l=="number"&&!isNaN(l)?l:0,c=typeof c=="number"&&!isNaN(c)?c:0;const a=o.width&&o.width>0?this.canvas.width/o.width:1,g=o.height&&o.height>0?this.canvas.height/o.height:1;return{x:(l-o.left)*a,y:(c-o.top)*g}}handlePointerStart(e){if(!this.isActive)return;e.preventDefault(),e.stopPropagation(),this.isDrawing=!0,this.saveState();const{x:o,y:l}=this.getCanvasPoint(e);if(this.lastX=o,this.lastY=l,this.mode==="laser"){this.addLaserPoint(o,l);return}this.setupContextStyles(e),this.ctx.beginPath();let c=Math.max(2,(this.lineWidth||4)/2);this.mode==="eraser"?c=(this.eraserWidth||28)/2:this.mode==="highlighter"&&(c=(this.highlighterWidth||28)/2),this.ctx.arc(o,l,c,0,Math.PI*2),this.ctx.fill()}handlePointerMove(e){if(!this.isActive||!this.isDrawing)return;e.preventDefault(),e.stopPropagation();const{x:o,y:l}=this.getCanvasPoint(e);if(this.mode==="laser"){this.addLaserPoint(o,l),this.lastX=o,this.lastY=l;return}this.setupContextStyles(e),this.ctx.beginPath(),this.ctx.moveTo(this.lastX,this.lastY),this.ctx.lineTo(o,l),this.ctx.stroke(),this.lastX=o,this.lastY=l}handlePointerEnd(e){this.isDrawing&&(e&&(e.preventDefault(),e.stopPropagation()),this.isDrawing=!1)}setupContextStyles(e){let o=this.lineWidth;e&&e.pressure&&e.pressure>0&&(o=Math.max(2,this.lineWidth*e.pressure*1.6)),this.ctx.lineCap="round",this.ctx.lineJoin="round",this.mode==="pen"?(this.ctx.globalCompositeOperation="source-over",this.ctx.strokeStyle=this.color,this.ctx.fillStyle=this.color,this.ctx.lineWidth=o,this.ctx.globalAlpha=1,this.ctx.shadowBlur=0):this.mode==="highlighter"?(this.ctx.globalCompositeOperation="source-over",this.ctx.strokeStyle=this.color,this.ctx.fillStyle=this.color,this.ctx.lineWidth=this.highlighterWidth||28,this.ctx.globalAlpha=.4,this.ctx.shadowBlur=0):this.mode==="eraser"&&(this.ctx.globalCompositeOperation="destination-out",this.ctx.lineWidth=this.eraserWidth||28,this.ctx.globalAlpha=1,this.ctx.shadowBlur=0)}addLaserPoint(e,o){this.laserTrails.push({x:e,y:o,color:this.color,width:this.laserWidth||16,createdAt:Date.now()}),this.laserAnimFrame||this.startLaserAnimation()}startLaserAnimation(){const e=()=>{const o=Date.now(),l=1200;if(this.laserTrails=this.laserTrails.filter(c=>o-c.createdAt<l),this.laserTrails.length>0){this.ctx.save(),this.ctx.globalCompositeOperation="source-over";for(let c=0;c<this.laserTrails.length;c++){const a=this.laserTrails[c],g=o-a.createdAt,h=Math.max(0,1-g/l);this.ctx.beginPath(),this.ctx.arc(a.x,a.y,a.width*(h*.7+.3),0,Math.PI*2),this.ctx.fillStyle=a.color,this.ctx.globalAlpha=h*.85,this.ctx.shadowColor=a.color,this.ctx.shadowBlur=15,this.ctx.fill()}this.ctx.restore(),this.laserAnimFrame=requestAnimationFrame(e)}else this.laserAnimFrame=null};this.laserAnimFrame=requestAnimationFrame(e)}initHotkeys(){document.addEventListener("keydown",e=>{const o=e.target&&e.target.tagName?e.target.tagName.toLowerCase():"";if(o==="input"||o==="textarea"||e.target.isContentEditable||document.querySelector(".phidao-wrapper")||document.querySelector(".snake-game-wrapper")||document.querySelector(".tone-rhythm-wrapper")||document.querySelector(".notebook-games-hub-wrapper")||document.querySelector("#game-active-viewport")||document.querySelector('#notebook-games-hub-modal[style*="display: block"]')||document.querySelector('#notebook-games-hub-modal[style*="display: flex"]')||window._activeNotebookGame)return;const l=e.key.toLowerCase();if(l==="s"&&e.shiftKey||e.key==="PrintScreen"){e.preventDefault(),this.startSnipping();return}if(e.key==="Escape"&&this.isSnipping){e.preventDefault(),this.cancelSnipping();return}l==="d"&&!e.ctrlKey&&!e.metaKey?(e.preventDefault(),this.toggle()):l==="c"&&!e.ctrlKey&&!e.metaKey&&this.isActive?(e.preventDefault(),this.clear()):l==="e"&&!e.ctrlKey&&!e.metaKey&&this.isActive?(e.preventDefault(),this.setMode("eraser")):l==="p"&&!e.ctrlKey&&!e.metaKey&&this.isActive?(e.preventDefault(),this.setMode("pen")):l==="h"&&!e.ctrlKey&&!e.metaKey&&this.isActive?(e.preventDefault(),this.setMode("highlighter")):l==="l"&&!e.ctrlKey&&!e.metaKey&&this.isActive?(e.preventDefault(),this.setMode("laser")):e.key==="Escape"&&this.isActive?(e.preventDefault(),this.toggle(!1)):l==="z"&&(e.ctrlKey||e.metaKey)&&this.isActive?(e.preventDefault(),e.shiftKey?this.redo():this.undo()):l==="y"&&(e.ctrlKey||e.metaKey)&&this.isActive&&(e.preventDefault(),this.redo())})}showToast(e,o=!1){if(typeof window.showToast=="function"){window.showToast(e,o);return}let l=document.getElementById("screen-drawing-toast");l||(l=document.createElement("div"),l.id="screen-drawing-toast",l.style.cssText="position: fixed; bottom: 32px; left: 50%; transform: translateX(-50%) translateY(100px); background: rgba(15, 23, 42, 0.95); color: #ffffff; padding: 14px 28px; border-radius: 99px; font-weight: 700; font-size: 0.95rem; box-shadow: 0 12px 35px rgba(0,0,0,0.6); border: 1.5px solid rgba(56, 189, 248, 0.6); z-index: 99999999; opacity: 0; pointer-events: none; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1); display: flex; align-items: center; gap: 10px; backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); text-align: center; max-width: 90vw;",document.body.appendChild(l)),l.innerHTML=e,l.style.borderColor=o?"rgba(239, 68, 68, 0.7)":"rgba(56, 189, 248, 0.7)",l.style.opacity="1",l.style.transform="translateX(-50%) translateY(0)",clearTimeout(l._timer),l._timer=setTimeout(()=>{l.style.opacity="0",l.style.transform="translateX(-50%) translateY(100px)"},3200)}}window.self===window.top&&(document.readyState==="loading"?document.addEventListener("DOMContentLoaded",()=>new ht):new ht);let et=!1;window.toggleAppFullscreen||(window.toggleAppFullscreen=function(r){const e=!!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||document.msFullscreenElement);(typeof r=="boolean"?r:!et&&!e)?window.enterAppFullscreen&&window.enterAppFullscreen():window.exitAppFullscreen&&window.exitAppFullscreen(!0)});window.enterAppFullscreen||(window.enterAppFullscreen=function(){et=!0,document.body.classList.add("flashcard-fullscreen-mode","app-fullscreen-mode"),["flashcard-study-view","radical-study-workspace","radicals-flashcard-view","radical-detail-workspace"].forEach(e=>{const o=document.getElementById(e);o&&o.classList.add("fullscreen-flashcard-active")});const r=document.documentElement;try{!document.fullscreenElement&&!document.webkitFullscreenElement&&(r.requestFullscreen?r.requestFullscreen().catch(()=>{}):r.webkitRequestFullscreen?r.webkitRequestFullscreen():r.msRequestFullscreen&&r.msRequestFullscreen())}catch{}pt(),typeof window.showToast=="function"&&window.showToast("Đã mở toàn màn hình ⛶ (Phím Esc hoặc F để thu nhỏ)")});window.exitAppFullscreen||(window.exitAppFullscreen=function(r=!0){if(et=!1,document.body.classList.remove("flashcard-fullscreen-mode","app-fullscreen-mode"),["flashcard-study-view","radical-study-workspace","radicals-flashcard-view","radical-detail-workspace"].forEach(e=>{const o=document.getElementById(e);o&&o.classList.remove("fullscreen-flashcard-active")}),r&&!!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||document.msFullscreenElement))try{document.exitFullscreen?document.exitFullscreen().catch(()=>{}):document.webkitExitFullscreen?document.webkitExitFullscreen():document.msExitFullscreen&&document.msExitFullscreen()}catch{}pt()});function pt(){if(typeof updateFlashcardFullscreenButtons=="function"){updateFlashcardFullscreenButtons();return}const r=!!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||document.msFullscreenElement),e=et||r;document.querySelectorAll(".card-fullscreen-quick-btn, #radical-top-fullscreen-btn, #radical-fullscreen-toggle-btn").forEach(o=>{o.classList.toggle("active-fullscreen",e);const l=o.querySelector("i");l&&(l.className=`fa-solid ${e?"fa-compress":"fa-expand"}`),o.title=e?"Thu nhỏ toàn màn hình (Phím Esc)":"Phóng to toàn màn hình (Phím F)"})}["fullscreenchange","webkitfullscreenchange","mozfullscreenchange","MSFullscreenChange"].forEach(r=>{document.addEventListener(r,()=>{if(!!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||document.msFullscreenElement))pt();else{const o=window.exitFlashcardFullscreen||window.exitAppFullscreen;o&&o(!1)}})});(function(){if(window._fsDelegationRegistered)return;window._fsDelegationRegistered=!0;let e=0;const o=".card-fullscreen-quick-btn, #radical-top-fullscreen-btn, #radical-fullscreen-toggle-btn";function l(c){if(!c.target.closest(o))return;c.preventDefault(),c.stopPropagation();const g=Date.now();if(g-e<350)return;e=g;const h=window.toggleFlashcardFullscreen||window.toggleAppFullscreen;h&&h()}document.addEventListener("click",l,!0),document.addEventListener("touchend",l,{passive:!1,capture:!0}),document.addEventListener("keydown",c=>{if(document.querySelector(".phidao-wrapper")||document.querySelector(".snake-game-wrapper")||document.querySelector(".tone-rhythm-wrapper")||document.querySelector(".notebook-games-hub-wrapper")||document.querySelector("#game-active-viewport")||document.querySelector('#notebook-games-hub-modal[style*="display: block"]')||document.querySelector('#notebook-games-hub-modal[style*="display: flex"]')||window._activeNotebookGame)return;const g=!!(document.fullscreenElement||document.webkitFullscreenElement||document.mozFullScreenElement||document.msFullscreenElement)||et;if(c.key==="Escape"&&g){c.preventDefault();const h=window.exitFlashcardFullscreen||window.exitAppFullscreen;h&&h(!0)}if((c.key==="f"||c.key==="F")&&!c.ctrlKey&&!c.metaKey){const h=document.activeElement,v=h?h.tagName.toLowerCase():"";if(v!=="input"&&v!=="textarea"&&!h.isContentEditable){c.preventDefault();const x=window.toggleFlashcardFullscreen||window.toggleAppFullscreen;x&&x()}}if((c.key==="t"||c.key==="T")&&!c.ctrlKey&&!c.metaKey){const h=document.activeElement,v=h?h.tagName.toLowerCase():"";v!=="input"&&v!=="textarea"&&!h.isContentEditable&&typeof window.toggleLessonToolbar=="function"&&(c.preventDefault(),window.toggleLessonToolbar())}})})();(function(){const r=window.location.origin.includes("5173")?"http://localhost:5000":window.location.origin;function e(){try{const a=localStorage.getItem("user")||localStorage.getItem("hongtai_current_user")||localStorage.getItem("currentUser")||sessionStorage.getItem("user");if(a)return JSON.parse(a)}catch{}return null}function o(a={}){const g=e(),h={...a};return g&&g.token&&(h.Authorization=`Bearer ${g.token}`),h}function l(){if(window.self!==window.top||document.getElementById("chatbot-widget"))return;const a=document.createElement("div");a.className="chatbot-widget",a.id="chatbot-widget",a.innerHTML=`
      <!-- Chat Toggle Button -->
      <button class="chatbot-toggle-btn" id="chatbot-toggle-btn"
        title="Trò chuyện với Trợ lý AI Hongtai">
        <i class="fa-solid fa-comments"></i>
        <span class="chatbot-badge" id="chatbot-badge">1</span>
      </button>

      <!-- Chat Window Panel -->
      <div class="chatbot-panel glass-panel" id="chatbot-panel" style="display: none;">
        <!-- Chat Header -->
        <div class="chatbot-header">
          <div class="chatbot-title-wrap">
            <div class="chatbot-avatar">
              <i class="fa-solid fa-robot"></i>
            </div>
            <div>
              <h4 class="chatbot-name">Trợ lý AI Hongtai</h4>
              <span class="chatbot-status"><span class="status-dot"></span> Đang hoạt động</span>
            </div>
          </div>
          <div class="chatbot-header-actions" style="display: flex; gap: 10px; align-items: center;">
            <button class="chatbot-header-action-btn" id="chatbot-side-dock-btn" title="Chuyển sang bên khác (Trái/Phải né bút)">
              <i class="fa-solid fa-arrow-right-arrow-left"></i>
            </button>
            <button class="chatbot-header-action-btn" id="chatbot-new-btn" title="Cuộc trò chuyện mới" style="display: flex;">
              <i class="fa-solid fa-plus"></i>
            </button>
            <button class="chatbot-header-action-btn" id="chatbot-history-btn" title="Lịch sử trò chuyện" style="display: flex;">
              <i class="fa-solid fa-clock-rotate-left"></i>
            </button>
            <button class="chatbot-close-btn" id="chatbot-close-btn" title="Đóng">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        <!-- Chat Messages Area -->
        <div class="chatbot-messages" id="chatbot-messages">
          <div class="chat-message bot">
            Chào bạn! Tôi là <strong>Trợ lý AI Hongtai</strong> 🐼. Bạn cần tôi hỗ trợ giải nghĩa từ vựng HSK, sửa phát âm Pinyin hay luyện ngữ pháp tiếng Trung hôm nay không?
          </div>
        </div>

        <!-- Typing Indicator -->
        <div class="chatbot-typing" id="chatbot-typing" style="display: none;">
          <span class="dot"></span>
          <span class="dot"></span>
          <span class="dot"></span>
        </div>

        <!-- Chat Input Area -->
        <div class="chatbot-input-area">
          <input type="text" id="chatbot-input" aria-label="Hỏi trợ lý AI"
            placeholder="Hỏi nghĩa từ, dịch thuật, ngữ pháp..." autocomplete="off">
          <button id="chatbot-send-btn" title="Gửi tin nhắn">
            <i class="fa-solid fa-paper-plane"></i>
          </button>
        </div>
      </div>
    `,document.body.appendChild(a),c(a)}function c(a){const g=a.querySelector("#chatbot-toggle-btn"),h=a.querySelector("#chatbot-panel"),v=a.querySelector("#chatbot-close-btn"),x=a.querySelector("#chatbot-send-btn"),m=a.querySelector("#chatbot-input"),S=a.querySelector("#chatbot-messages"),q=a.querySelector("#chatbot-typing"),I=a.querySelector("#chatbot-badge"),L=a.querySelector("#chatbot-new-btn"),C=a.querySelector("#chatbot-history-btn"),z=a.querySelector("#chatbot-side-dock-btn");let d=[],P=sessionStorage.getItem("hongtai_active_thread_id")||null;localStorage.getItem("hongtai_chatbot_dock_side")==="left"&&a.classList.add("dock-left");function s(){const T=h.style.display==="none";if(T&&typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("sử dụng Trợ lý AI");return}h.style.display=T?"flex":"none",document.body.classList.toggle("chatbot-panel-open",T),T&&(I&&(I.style.display="none"),m&&m.focus(),f())}function b(){h.style.display="none",document.body.classList.remove("chatbot-panel-open")}function B(){const T=a.classList.toggle("dock-left");localStorage.setItem("hongtai_chatbot_dock_side",T?"left":"right")}g.addEventListener("click",T=>{T.stopPropagation(),s()}),v.addEventListener("click",T=>{T.stopPropagation(),b()}),z.addEventListener("click",T=>{T.stopPropagation(),B()}),document.addEventListener("click",T=>{h&&h.style.display!=="none"&&!h.contains(T.target)&&!g.contains(T.target)&&b()}),L&&L.addEventListener("click",T=>{T.stopPropagation(),P=null,sessionStorage.removeItem("hongtai_active_thread_id"),d=[],S.innerHTML=`
          <div class="chat-message bot">
            Chào bạn! Tôi là <strong>Trợ lý AI Hongtai</strong> 🐼. Bạn cần tôi hỗ trợ giải nghĩa từ vựng HSK, sửa phát âm Pinyin hay luyện ngữ pháp tiếng Trung hôm nay không?
          </div>
        `,f()}),C&&C.addEventListener("click",T=>{T.stopPropagation(),window.location.href="/chat-history.html"}),x.addEventListener("click",E),m.addEventListener("keydown",T=>{T.key==="Enter"&&(T.preventDefault(),E())});function A(T){if(!T)return"";let G=T.replace(/^\s*\|?\s*[-:]+[-|\s:]*$/gm,"").replace(/^\s*\|\s*(.*?)\s*\|\s*$/gm,(D,R)=>{const K=R.split(/\s*\|\s*/).map(M=>M.trim()).filter(Boolean);return K.length?"• "+K.join(" — "):""}).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");return G=G.replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>"),G=G.replace(/^[-•]\s+(.*)$/gm,'<div class="chat-bullet-line"><span class="chat-bullet-dot">•</span> <span>$1</span></div>'),G=G.replace(/\n{3,}/g,`

`).replace(/\n/g,"<br>"),G}function y(T,U){const G=document.createElement("div");G.className=`chat-message ${T==="assistant"?"bot":"user"}`,T==="assistant"?G.innerHTML=A(U):G.textContent=U,S.appendChild(G)}function f(){S.scrollTop=S.scrollHeight}async function E(){const T=m.value.trim();if(!T)return;if(typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("trò chuyện với Trợ lý AI");return}m.value="",y("user",T),d.push({role:"user",content:T}),f(),q.style.display="flex",f();const U=e();try{const G={messages:d};P&&(G.threadId=P),U&&U.email&&(G.userEmail=U.email);const D=await fetch(`${r}/api/chat`,{method:"POST",headers:o({"Content-Type":"application/json"}),body:JSON.stringify(G),credentials:"include"});if(q.style.display="none",D.ok){const R=await D.json();y("assistant",R.reply||"Xin lỗi, tôi chưa thể trả lời lúc này."),d.push({role:"assistant",content:R.reply}),R.threadId&&(P=R.threadId,sessionStorage.setItem("hongtai_active_thread_id",P))}else y("assistant","⚠️ Hệ thống đang bảo trì hoặc chưa thể kết nối AI. Vui lòng thử lại sau.")}catch{q.style.display="none",y("assistant","⚠️ Lỗi kết nối mạng đến máy chủ AI.")}f()}}window.self===window.top&&(document.readyState==="loading"?document.addEventListener("DOMContentLoaded",l):l()),window.mountGlobalChatbot=l})();(function(){if(window.self!==window.top||document.getElementById("quick-dict-widget"))return;let r=null,e=!1,o="",l=null,c=localStorage.getItem("hongtai_quick_dict_dock")||"right",a=null;function g(){try{const u=localStorage.getItem("hongtai_dict_history");return u?JSON.parse(u):[]}catch{return[]}}function h(u){if(u)try{let s=g().filter(b=>b!==u);s.unshift(u),s.length>8&&(s=s.slice(0,8)),localStorage.setItem("hongtai_dict_history",JSON.stringify(s)),L()}catch{}}async function v(){if(r)return r;if(e)return null;e=!0;try{const u=await fetch("/reading_vocab_dict.json");u.ok&&(r=await u.json())}catch(u){console.warn("Quick Dict: failed to load local dictionary, using API lookup",u)}finally{e=!1}return r}function x(u){return u?u.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ü/g,"v").replace(/[^a-z0-9]/g,""):""}function m(u){if(!u||!("speechSynthesis"in window))return;window.speechSynthesis.cancel();const s=new SpeechSynthesisUtterance(u);s.lang="zh-CN",s.rate=.85,window.speechSynthesis.speak(s)}const S=document.createElement("style");S.id="quick-dict-widget-styles",S.textContent=`
    /* ==========================================================================
       QUICK DICT FLOATING WIDGET STYLES
       ========================================================================== */
    .quick-dict-widget {
      position: fixed;
      bottom: 92px;
      right: 24px;
      z-index: 100000;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      pointer-events: auto;
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .quick-dict-widget.dock-left {
      right: auto !important;
      left: 24px !important;
    }

    @media (max-width: 900px) {
      .quick-dict-widget {
        bottom: 84px !important;
        right: 16px !important;
      }
      .quick-dict-widget.dock-left {
        left: 16px !important;
        right: auto !important;
      }
      .quick-dict-toggle-btn {
        width: 50px !important;
        height: 50px !important;
        font-size: 1.25rem !important;
      }
    }

    /* Floating Bubble Button */
    .quick-dict-toggle-btn {
      width: 54px;
      height: 54px;
      border-radius: 50% !important;
      background: linear-gradient(135deg, #059669 0%, #0d9488 50%, #0284c7 100%) !important;
      border: 2px solid rgba(255, 255, 255, 0.85) !important;
      color: #ffffff !important;
      font-size: 1.35rem !important;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(13, 148, 136, 0.45), 0 0 16px rgba(5, 150, 105, 0.35) !important;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275), box-shadow 0.25s ease !important;
      position: relative;
    }

    .quick-dict-toggle-btn:hover {
      transform: scale(1.1) rotate(4deg);
      box-shadow: 0 10px 30px rgba(13, 148, 136, 0.65), 0 0 24px rgba(2, 132, 199, 0.5) !important;
    }

    .quick-dict-toggle-btn:active {
      transform: scale(0.95);
    }

    .quick-dict-tag-pill {
      position: absolute;
      top: -6px;
      right: -6px;
      background: #ef4444;
      color: #ffffff;
      font-size: 0.68rem;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 999px;
      border: 1.5px solid #ffffff;
      box-shadow: 0 2px 6px rgba(0,0,0,0.25);
      letter-spacing: 0.5px;
      pointer-events: none;
    }

    /* Dictionary Panel Modal */
    .quick-dict-panel {
      position: fixed;
      bottom: 84px;
      right: 24px;
      width: 410px;
      max-width: calc(100vw - 32px);
      max-height: min(600px, calc(100vh - 96px));
      max-height: min(600px, calc(100dvh - 96px));
      background: rgba(15, 23, 42, 0.96);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 20px;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55), 0 0 35px rgba(13, 148, 136, 0.22);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: dictFadeIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      z-index: 100001;
      color: #f8fafc;
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }

    .quick-dict-widget.dock-left .quick-dict-panel {
      right: auto !important;
      left: 24px !important;
    }

    @media (max-width: 600px) {
      .quick-dict-panel {
        right: 12px !important;
        left: 12px !important;
        width: calc(100vw - 24px) !important;
        max-width: calc(100vw - 24px) !important;
        bottom: 74px !important;
        max-height: calc(100dvh - 84px) !important;
        border-radius: 16px !important;
      }
      .quick-dict-widget.dock-left .quick-dict-panel {
        left: 12px !important;
        right: 12px !important;
      }
    }

    @media (max-height: 700px) {
      .quick-dict-panel {
        bottom: 70px !important;
        max-height: calc(100vh - 80px) !important;
      }
    }

    @keyframes dictFadeIn {
      from {
        opacity: 0;
        transform: translateY(16px) scale(0.96);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    /* Panel Header */
    .quick-dict-header {
      padding: 12px 16px;
      background: linear-gradient(135deg, rgba(13, 148, 136, 0.35) 0%, rgba(2, 132, 199, 0.25) 100%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-shrink: 0;
      user-select: none;
      cursor: grab;
    }

    .quick-dict-header:active {
      cursor: grabbing;
    }

    .quick-dict-title-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .quick-dict-avatar {
      width: 34px;
      height: 34px;
      border-radius: 10px;
      background: linear-gradient(135deg, #059669, #0284c7);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-size: 1rem;
      box-shadow: 0 4px 12px rgba(5, 150, 105, 0.35);
    }

    .quick-dict-name {
      font-size: 0.95rem;
      font-weight: 700;
      color: #ffffff;
      margin: 0;
      line-height: 1.2;
    }

    .quick-dict-sub {
      font-size: 0.72rem;
      color: #6ee7b7;
      font-weight: 500;
    }

    .quick-dict-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .quick-dict-action-btn {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #cbd5e1;
      width: 28px;
      height: 28px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 0.8rem;
      transition: all 0.2s ease;
    }

    .quick-dict-action-btn:hover {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
      transform: translateY(-1px);
    }

    /* Search Box */
    .quick-dict-search-wrap {
      padding: 12px 16px;
      background: rgba(0, 0, 0, 0.25);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }

    .quick-dict-input-container {
      position: relative;
      display: flex;
      align-items: center;
    }

    .quick-dict-search-icon {
      position: absolute;
      left: 12px;
      color: #94a3b8;
      font-size: 0.9rem;
      pointer-events: none;
    }

    .quick-dict-input {
      width: 100%;
      background: rgba(30, 41, 59, 0.85);
      border: 1.5px solid rgba(13, 148, 136, 0.4);
      border-radius: 12px;
      padding: 9px 36px 9px 34px;
      color: #ffffff;
      font-size: 0.95rem;
      outline: none;
      transition: all 0.2s ease;
      box-sizing: border-box;
    }

    .quick-dict-input:focus {
      border-color: #10b981;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25);
      background: rgba(15, 23, 42, 0.95);
    }

    .quick-dict-clear-btn {
      position: absolute;
      right: 10px;
      background: none;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 0.85rem;
      padding: 4px;
      display: none;
    }

    .quick-dict-clear-btn:hover {
      color: #ffffff;
    }

    /* History & Suggestion Pills */
    .quick-dict-pills-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      overflow-x: auto;
      scrollbar-width: none;
      padding-bottom: 2px;
    }

    .quick-dict-pills-bar::-webkit-scrollbar {
      display: none;
    }

    .quick-dict-pill {
      background: rgba(255, 255, 255, 0.07);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #cbd5e1;
      font-size: 0.76rem;
      padding: 3px 9px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.2s ease;
      font-family: 'LXGW WenKai Lite', 'Kaiti', 'KaiTi', serif;
    }

    .quick-dict-pill:hover {
      background: rgba(16, 185, 129, 0.25);
      border-color: #10b981;
      color: #ffffff;
    }

    /* Body / Content Area */
    .quick-dict-body {
      padding: 14px 16px;
      overflow-y: auto;
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overscroll-behavior: contain;
    }

    /* Default Empty State */
    .quick-dict-empty {
      text-align: center;
      padding: 28px 12px;
      color: #94a3b8;
    }

    .quick-dict-empty-icon {
      font-size: 2.2rem;
      color: #0d9488;
      margin-bottom: 10px;
      opacity: 0.8;
    }

    .quick-dict-empty-title {
      font-size: 0.95rem;
      font-weight: 600;
      color: #e2e8f0;
      margin-bottom: 6px;
    }

    .quick-dict-empty-hint {
      font-size: 0.8rem;
      line-height: 1.5;
    }

    /* Word Card Result */
    .quick-dict-card {
      background: rgba(30, 41, 59, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .quick-dict-word-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding-bottom: 12px;
    }

    .quick-dict-hanzi {
      font-family: 'LXGW WenKai Lite', 'Kaiti', 'KaiTi', 'STKaiti', serif;
      font-size: 2.3rem;
      font-weight: 800;
      color: #ffffff;
      line-height: 1.1;
      letter-spacing: 1px;
    }

    .quick-dict-badges-wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 5px;
    }

    .quick-dict-hsk-badge {
      background: linear-gradient(135deg, #059669, #10b981);
      color: #ffffff;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.5px;
    }

    .quick-dict-pos-badge {
      background: rgba(255, 255, 255, 0.1);
      color: #94a3b8;
      font-size: 0.7rem;
      padding: 2px 6px;
      border-radius: 4px;
    }

    .quick-dict-pinyin-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .quick-dict-pinyin {
      font-size: 1.15rem;
      color: #38bdf8;
      font-weight: 600;
      letter-spacing: 0.5px;
    }

    .quick-dict-speak-btn {
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.3);
      color: #38bdf8;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
      transition: all 0.2s ease;
    }

    .quick-dict-speak-btn:hover {
      background: #38bdf8;
      color: #0f172a;
      transform: scale(1.1);
    }

    .quick-dict-meaning-box {
      background: rgba(15, 23, 42, 0.7);
      border-left: 3.5px solid #10b981;
      padding: 10px 12px;
      border-radius: 0 10px 10px 0;
    }

    .quick-dict-meaning-label {
      font-size: 0.72rem;
      text-transform: uppercase;
      color: #10b981;
      font-weight: 700;
      margin-bottom: 3px;
      letter-spacing: 0.5px;
    }

    .quick-dict-meaning-text {
      font-size: 1.02rem;
      color: #f1f5f9;
      font-weight: 500;
      line-height: 1.5;
    }

    /* Example Box */
    .quick-dict-example-box {
      background: rgba(2, 132, 199, 0.1);
      border: 1px dashed rgba(56, 189, 248, 0.3);
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .quick-dict-ex-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .quick-dict-ex-label {
      font-size: 0.72rem;
      color: #38bdf8;
      font-weight: 700;
      text-transform: uppercase;
    }

    .quick-dict-ex-zh {
      font-family: 'LXGW WenKai Lite', 'Kaiti', 'KaiTi', serif;
      font-size: 1.05rem;
      color: #ffffff;
      line-height: 1.4;
    }

    .quick-dict-ex-py {
      font-size: 0.85rem;
      color: #94a3b8;
    }

    .quick-dict-ex-vi {
      font-size: 0.88rem;
      color: #cbd5e1;
      font-style: italic;
    }

    .quick-dict-card-actions {
      display: flex;
      gap: 8px;
      margin-top: 4px;
      flex-wrap: wrap;
    }

    .quick-dict-link-btn {
      flex: 1 1 calc(50% - 6px);
      min-width: 120px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 10px;
      padding: 8px 10px;
      color: #cbd5e1;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      text-decoration: none;
      transition: all 0.2s ease;
      box-sizing: border-box;
    }

    .quick-dict-link-btn:hover {
      background: rgba(16, 185, 129, 0.2);
      border-color: #10b981;
      color: #ffffff;
      transform: translateY(-1px);
    }

    .quick-dict-btn-highlight {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.3) 0%, rgba(2, 132, 199, 0.25) 100%) !important;
      border: 1.5px solid #10b981 !important;
      color: #34d399 !important;
      font-weight: 700 !important;
    }

    .quick-dict-btn-highlight:hover {
      background: linear-gradient(135deg, #059669 0%, #0284c7 100%) !important;
      color: #ffffff !important;
    }

    /* Floating highlight mini tooltip */
    .quick-dict-selection-tooltip {
      position: absolute;
      background: #0f172a;
      border: 1px solid #10b981;
      color: #ffffff;
      padding: 5px 12px;
      border-radius: 99px;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 8px 20px rgba(0,0,0,0.4), 0 0 12px rgba(16, 185, 129, 0.35);
      z-index: 100002;
      display: flex;
      align-items: center;
      gap: 6px;
      animation: dictFadeIn 0.18s ease;
      transition: transform 0.15s ease, background 0.15s ease;
      white-space: nowrap;
      user-select: none;
    }

    .quick-dict-selection-tooltip:hover {
      transform: scale(1.05);
      background: #047857;
      color: #ffffff;
    }

    /* Light Mode Overrides for Tooltip */
    html.light-mode .quick-dict-selection-tooltip,
    body.light-mode .quick-dict-selection-tooltip {
      background: #ffffff !important;
      border: 1.5px solid #10b981 !important;
      color: #065f46 !important;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12), 0 0 10px rgba(16, 185, 129, 0.25) !important;
    }

    html.light-mode .quick-dict-selection-tooltip:hover,
    body.light-mode .quick-dict-selection-tooltip:hover {
      background: #ecfdf5 !important;
      color: #047857 !important;
      border-color: #059669 !important;
    }

    /* Light Mode Overrides */
    html.light-mode .quick-dict-panel,
    body.light-mode .quick-dict-panel {
      background: #ffffff !important;
      border-color: rgba(0, 0, 0, 0.12) !important;
      box-shadow: 0 20px 45px rgba(0, 0, 0, 0.15), 0 0 35px rgba(13, 148, 136, 0.15) !important;
      color: #0f172a !important;
    }

    html.light-mode .quick-dict-header,
    body.light-mode .quick-dict-header {
      background: linear-gradient(135deg, rgba(13, 148, 136, 0.15) 0%, rgba(2, 132, 199, 0.1) 100%) !important;
      border-bottom: 1px solid rgba(0, 0, 0, 0.08) !important;
    }

    html.light-mode .quick-dict-name,
    body.light-mode .quick-dict-name {
      color: #0f172a !important;
    }

    html.light-mode .quick-dict-sub,
    body.light-mode .quick-dict-sub {
      color: #059669 !important;
      font-weight: 600 !important;
    }

    html.light-mode .quick-dict-action-btn,
    body.light-mode .quick-dict-action-btn {
      background: #f1f5f9 !important;
      border: 1px solid #cbd5e1 !important;
      color: #334155 !important;
    }

    html.light-mode .quick-dict-action-btn:hover,
    body.light-mode .quick-dict-action-btn:hover {
      background: #e2e8f0 !important;
      color: #0f172a !important;
    }

    html.light-mode .quick-dict-search-wrap,
    body.light-mode .quick-dict-search-wrap {
      background: #f8fafc !important;
      border-bottom: 1px solid rgba(0, 0, 0, 0.06) !important;
    }

    html.light-mode .quick-dict-input,
    body.light-mode .quick-dict-input {
      background: #ffffff !important;
      color: #0f172a !important;
      border: 1.5px solid #cbd5e1 !important;
    }

    html.light-mode .quick-dict-input:focus,
    body.light-mode .quick-dict-input:focus {
      border-color: #10b981 !important;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2) !important;
      background: #ffffff !important;
    }

    html.light-mode .quick-dict-pill,
    body.light-mode .quick-dict-pill {
      background: #f1f5f9 !important;
      border: 1px solid #cbd5e1 !important;
      color: #1e293b !important;
    }

    html.light-mode .quick-dict-pill:hover,
    body.light-mode .quick-dict-pill:hover {
      background: #d1fae5 !important;
      border-color: #10b981 !important;
      color: #065f46 !important;
    }

    html.light-mode .quick-dict-card,
    body.light-mode .quick-dict-card {
      background: #f8fafc !important;
      border: 1px solid rgba(0, 0, 0, 0.08) !important;
    }

    html.light-mode .quick-dict-hanzi,
    body.light-mode .quick-dict-hanzi {
      color: #0f172a !important;
    }

    html.light-mode .quick-dict-pinyin,
    body.light-mode .quick-dict-pinyin {
      color: #0284c7 !important;
      font-weight: 700 !important;
    }

    html.light-mode .quick-dict-pos-badge,
    body.light-mode .quick-dict-pos-badge {
      background: #e2e8f0 !important;
      color: #334155 !important;
      border: 1px solid #cbd5e1 !important;
      font-weight: 700 !important;
    }

    html.light-mode .quick-dict-meaning-box,
    body.light-mode .quick-dict-meaning-box {
      background: #ffffff !important;
      border: 1px solid rgba(0, 0, 0, 0.06) !important;
      border-left: 3.5px solid #10b981 !important;
    }

    html.light-mode .quick-dict-meaning-label,
    body.light-mode .quick-dict-meaning-label {
      color: #059669 !important;
      font-weight: 800 !important;
    }

    html.light-mode .quick-dict-meaning-text,
    body.light-mode .quick-dict-meaning-text {
      color: #1e293b !important;
    }

    html.light-mode .quick-dict-example-box,
    body.light-mode .quick-dict-example-box {
      background: #f0fdf4 !important;
      border: 1px dashed #86efac !important;
    }

    html.light-mode .quick-dict-ex-label,
    body.light-mode .quick-dict-ex-label {
      color: #0284c7 !important;
      font-weight: 800 !important;
    }

    html.light-mode .quick-dict-ex-zh,
    body.light-mode .quick-dict-ex-zh {
      color: #0f172a !important;
      font-weight: 600 !important;
    }

    html.light-mode .quick-dict-ex-py,
    body.light-mode .quick-dict-ex-py {
      color: #64748b !important;
    }

    html.light-mode .quick-dict-ex-vi,
    body.light-mode .quick-dict-ex-vi {
      color: #334155 !important;
      font-weight: 500 !important;
      font-style: italic !important;
    }

    html.light-mode .quick-dict-link-btn,
    body.light-mode .quick-dict-link-btn {
      background: #ffffff !important;
      border: 1.5px solid #cbd5e1 !important;
      color: #1e293b !important;
      font-weight: 600 !important;
    }

    html.light-mode .quick-dict-link-btn:hover,
    body.light-mode .quick-dict-link-btn:hover {
      background: #ecfdf5 !important;
      border-color: #10b981 !important;
      color: #047857 !important;
    }

    html.light-mode .quick-dict-btn-highlight,
    body.light-mode .quick-dict-btn-highlight {
      background: #ecfdf5 !important;
      border: 1.5px solid #059669 !important;
      color: #047857 !important;
      font-weight: 700 !important;
    }

    html.light-mode .quick-dict-btn-highlight:hover,
    body.light-mode .quick-dict-btn-highlight:hover {
      background: #059669 !important;
      border-color: #059669 !important;
      color: #ffffff !important;
    }

    html.light-mode .quick-dict-empty-title,
    body.light-mode .quick-dict-empty-title {
      color: #1e293b !important;
    }

    html.light-mode .quick-dict-empty-hint,
    body.light-mode .quick-dict-empty-hint {
      color: #64748b !important;
    }
  `,document.head.appendChild(S);function q(){const u=document.createElement("div");u.className=`quick-dict-widget ${c==="left"?"dock-left":""}`,u.id="quick-dict-widget",u.innerHTML=`
      <!-- Floating Bubble Button -->
      <button class="quick-dict-toggle-btn" id="quick-dict-toggle-btn" title="Tra nhanh từ điển (Alt + D)">
        <i class="fa-solid fa-book-bookmark"></i>
        <span class="quick-dict-tag-pill" id="quick-dict-tag-pill" style="display: none;">TRA</span>
      </button>

      <!-- Panel Modal -->
      <div class="quick-dict-panel" id="quick-dict-panel" style="display: none;">
        <!-- Header -->
        <div class="quick-dict-header">
          <div class="quick-dict-title-wrap">
            <div class="quick-dict-avatar">
              <i class="fa-solid fa-language"></i>
            </div>
            <div>
              <h4 class="quick-dict-name">Từ Điển Tra Nhanh</h4>
              <span class="quick-dict-sub">Hongtai Smart Dictionary</span>
            </div>
          </div>
          <div class="quick-dict-actions">
            <button class="quick-dict-action-btn" id="quick-dict-dock-btn" title="Chuyển sang bên Trái/Phải">
              <i class="fa-solid fa-arrow-right-arrow-left"></i>
            </button>
            <button class="quick-dict-action-btn" id="quick-dict-close-btn" title="Đóng từ điển (Esc)">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        <!-- Search Input -->
        <div class="quick-dict-search-wrap">
          <div class="quick-dict-input-container">
            <i class="fa-solid fa-magnifying-glass quick-dict-search-icon"></i>
            <input type="text" class="quick-dict-input" id="quick-dict-input" placeholder="Nhập chữ Hán, Pinyin hoặc tiếng Việt..." autocomplete="off">
            <button class="quick-dict-clear-btn" id="quick-dict-clear-btn" title="Xóa tìm kiếm">
              <i class="fa-solid fa-circle-xmark"></i>
            </button>
          </div>
          <div class="quick-dict-pills-bar" id="quick-dict-pills-bar">
            <!-- Rendered dynamically -->
          </div>
        </div>

        <!-- Result / Body Area -->
        <div class="quick-dict-body" id="quick-dict-body">
          <div class="quick-dict-empty" id="quick-dict-empty-view">
            <div class="quick-dict-empty-icon">
              <i class="fa-solid fa-book-open-reader"></i>
            </div>
            <div class="quick-dict-empty-title">Tra cứu tức thì bất kỳ từ nào</div>
            <div class="quick-dict-empty-hint">
              Nhập từ cần tra ở trên hoặc bôi đen chữ Hán bất kỳ trên trang web để tra nghĩa nhanh, phát âm chuẩn và xem câu ví dụ.
            </div>
          </div>
          <div id="quick-dict-result-view" style="display: none;"></div>
        </div>
      </div>
    `,document.body.appendChild(u);const s=document.getElementById("quick-dict-toggle-btn"),b=document.getElementById("quick-dict-panel"),B=document.getElementById("quick-dict-close-btn"),A=document.getElementById("quick-dict-dock-btn"),y=document.getElementById("quick-dict-input"),f=document.getElementById("quick-dict-clear-btn");function E(M){const W=b.style.display!=="none",j=typeof M=="boolean"?M:!W;if(j&&typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("tra từ điển nhanh");return}document.body.classList.toggle("quick-dict-panel-open",j),j?(b.style.display="flex",b.style.top="",b.style.bottom="",b.style.left="",b.style.right="",v(),L(),requestAnimationFrame(()=>{b.getBoundingClientRect().top<12&&(b.style.top="12px",b.style.bottom="auto")}),setTimeout(()=>{y.focus(),y.value&&y.select()},80)):b.style.display="none"}a=E,window.closeQuickDict=()=>E(!1),s.addEventListener("click",()=>E()),B.addEventListener("click",()=>E(!1));let T=!1,U=0,G=0,D=0,R=0;const K=b.querySelector(".quick-dict-header");K&&(K.addEventListener("mousedown",M=>{if(M.target.closest("button"))return;T=!0;const W=b.getBoundingClientRect();U=M.clientX,G=M.clientY,D=W.left,R=W.top,b.style.position="fixed",b.style.bottom="auto",b.style.right="auto",b.style.left=`${D}px`,b.style.top=`${R}px`,M.preventDefault()}),window.addEventListener("mousemove",M=>{if(!T)return;const W=M.clientX-U,j=M.clientY-G,Y=Math.max(10,Math.min(window.innerWidth-b.offsetWidth-10,D+W)),it=Math.max(10,Math.min(window.innerHeight-b.offsetHeight-10,R+j));b.style.left=`${Y}px`,b.style.top=`${it}px`}),window.addEventListener("mouseup",()=>{T=!1})),document.addEventListener("mousedown",M=>{b.style.display!=="none"&&!T&&!u.contains(M.target)&&!M.target.closest(".quick-dict-selection-tooltip")&&E(!1)}),f.addEventListener("click",M=>{M.stopPropagation(),y.value="",f.style.display="none",I(),y.focus()}),y.addEventListener("focus",()=>{y.select()}),y.addEventListener("click",()=>{y.value&&y.select()}),A.addEventListener("click",()=>{c=c==="right"?"left":"right",localStorage.setItem("hongtai_quick_dict_dock",c),u.classList.toggle("dock-left",c==="left"),b.style.top="",b.style.bottom="",b.style.left="",b.style.right=""}),y.addEventListener("input",()=>{const M=y.value.trim();if(f.style.display=M?"block":"none",clearTimeout(l),!M){I();return}l=setTimeout(()=>{C(M)},200)}),y.addEventListener("keydown",M=>{if(M.key==="Enter"){const W=y.value.trim();W&&C(W)}else M.key==="Escape"&&E(!1)}),window.addEventListener("keydown",M=>{M.altKey&&(M.key==="d"||M.key==="D")?(M.preventDefault(),E()):M.key==="Escape"&&b.style.display!=="none"&&E(!1)}),window.openQuickDict=function(M){E(!0),M&&typeof M=="string"&&(y.value=M,f.style.display="block",C(M))}}function I(){const u=document.getElementById("quick-dict-empty-view"),s=document.getElementById("quick-dict-result-view");u&&(u.style.display="block"),s&&(s.style.display="none",s.innerHTML="")}function L(){const u=document.getElementById("quick-dict-pills-bar");if(!u)return;const s=g(),b=["家","学习","朋友","天气","工作","喜欢"],B=s.length>0?s:b;u.innerHTML=B.map(A=>`<button class="quick-dict-pill" data-word="${A}">${A}</button>`).join(""),u.querySelectorAll(".quick-dict-pill").forEach(A=>{A.addEventListener("click",()=>{const y=A.dataset.word,f=document.getElementById("quick-dict-input"),E=document.getElementById("quick-dict-clear-btn");f&&(f.value=y,E&&(E.style.display="block"),C(y))})})}async function C(u){if(!u)return;const s=u.trim();o=s;const b=document.getElementById("quick-dict-result-view"),B=document.getElementById("quick-dict-empty-view");B&&(B.style.display="none"),b&&(b.style.display="block",b.innerHTML=`
        <div style="text-align: center; padding: 24px; color: #94a3b8;">
          <i class="fa-solid fa-circle-notch fa-spin" style="font-size: 1.5rem; color: #10b981; margin-bottom: 8px;"></i>
          <div>Đang tra cứu từ "${s}"...</div>
        </div>
      `);let A=r;A||(A=await v());let y=null;if(A)if(A[s])y=A[s];else{const f=s.replace(/[.,!?:;="\'"()[\]{}，。！？；：\s\-_~`]/g,"");if(A[f])y=A[f];else{const E=x(s);E&&(y=Object.values(A).find(T=>x(T.pinyin)===E)),!y&&f.length>=2&&(y=Object.values(A).find(T=>T.word&&T.word.startsWith(f)))}}if(y){z({word:y.word,pinyin:y.pinyin,meaning:y.meaning,level:y.level||"HSK",pos:y.pos||"Từ vựng",example_zh:y.example_zh||"",example_py:y.example_py||"",example_vi:y.example_vi||"",note:y.note||""}),h(y.word);return}try{const f=await fetch("/api/dict/lookup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({word:s})});if(f.ok){const E=await f.json();if(E&&E.success&&o===s){z({word:E.word||s,pinyin:E.pinyin||"",meaning:E.meaning||"Nghĩa từ vựng",level:E.hskLevel||"Tra cứu",pos:/[\u4e00-\u9fa5]/.test(s)?s.length===1?"Chữ Hán":"Từ vựng":"Từ khóa",example_zh:"",example_py:"",example_vi:""}),h(E.word||s);return}}}catch{}o===s&&b&&(b.innerHTML=`
        <div style="text-align: center; padding: 24px 12px; color: #94a3b8;">
          <div style="font-size: 2rem; color: #f59e0b; margin-bottom: 8px;">🤔</div>
          <div style="font-size: 1rem; font-weight: 700; color: #f1f5f9; margin-bottom: 4px;">Chưa tìm thấy từ "${s}"</div>
          <div style="font-size: 0.82rem; line-height: 1.5;">Vui lòng kiểm tra lại chính tả hoặc thử tra bằng Pinyin hoặc tiếng Việt.</div>
        </div>
      `)}function z(u){const s=document.getElementById("quick-dict-result-view");if(!s)return;u.word&&u.word.length===1&&/[\u4e00-\u9fa5]/.test(u.word),s.innerHTML=`
      <div class="quick-dict-card">
        <!-- Head -->
        <div class="quick-dict-word-head">
          <div>
            <div class="quick-dict-hanzi" id="quick-dict-card-hanzi">${u.word}</div>
            <div class="quick-dict-pinyin-row" style="margin-top: 6px;">
              <span class="quick-dict-pinyin">${u.pinyin?`[${u.pinyin}]`:""}</span>
              <button class="quick-dict-speak-btn" id="quick-dict-card-speak-btn" title="Nghe phát âm">
                <i class="fa-solid fa-volume-high"></i>
              </button>
            </div>
          </div>
          <div class="quick-dict-badges-wrap">
            <span class="quick-dict-hsk-badge">${u.level}</span>
            <span class="quick-dict-pos-badge">${u.pos}</span>
          </div>
        </div>

        <!-- Meaning -->
        <div class="quick-dict-meaning-box">
          <div class="quick-dict-meaning-label">Nghĩa tiếng Việt:</div>
          <div class="quick-dict-meaning-text">${u.meaning}</div>
        </div>

        <!-- Example Sentence if available -->
        ${u.example_zh?`
          <div class="quick-dict-example-box">
            <div class="quick-dict-ex-head">
              <span class="quick-dict-ex-label">Ví dụ minh họa</span>
              <button class="quick-dict-action-btn" id="quick-dict-ex-speak-btn" title="Nghe câu ví dụ" style="width: 24px; height: 24px;">
                <i class="fa-solid fa-volume-high" style="font-size: 0.72rem;"></i>
              </button>
            </div>
            <div class="quick-dict-ex-zh">${u.example_zh}</div>
            ${u.example_py?`<div class="quick-dict-ex-py">${u.example_py}</div>`:""}
            <div class="quick-dict-ex-vi">${u.example_vi}</div>
          </div>
        `:""}

        <!-- Bottom Actions -->
        <div class="quick-dict-card-actions">
          <button class="quick-dict-link-btn quick-dict-btn-highlight" id="quick-dict-new-search-btn" title="Tra từ vựng khác">
            <i class="fa-solid fa-magnifying-glass"></i> Tra từ khác
          </button>
          <button class="quick-dict-link-btn" id="quick-dict-copy-btn" title="Sao chép chữ này">
            <i class="fa-regular fa-copy"></i> Sao chép từ
          </button>
          <a class="quick-dict-link-btn" href="/hanzi-writer.html?word=${encodeURIComponent(u.word)}" target="_blank" title="Tập viết chữ này">
            <i class="fa-solid fa-pen-nib"></i> Tập viết chữ Hán
          </a>
          <button class="quick-dict-link-btn" id="quick-dict-card-close-btn" title="Đóng từ điển">
            <i class="fa-solid fa-xmark"></i> Đóng
          </button>
        </div>
      </div>
    `,requestAnimationFrame(()=>{const E=document.getElementById("quick-dict-panel");E&&E.getBoundingClientRect().top<12&&(E.style.top="12px",E.style.bottom="auto")});const b=document.getElementById("quick-dict-new-search-btn");b&&b.addEventListener("click",()=>{const E=document.getElementById("quick-dict-input"),T=document.getElementById("quick-dict-clear-btn");E&&(E.value="",T&&(T.style.display="none"),I(),E.focus())});const B=document.getElementById("quick-dict-card-close-btn");B&&B.addEventListener("click",()=>{typeof a=="function"&&a(!1)});const A=document.getElementById("quick-dict-card-speak-btn");A&&A.addEventListener("click",()=>m(u.word));const y=document.getElementById("quick-dict-ex-speak-btn");y&&u.example_zh&&y.addEventListener("click",()=>m(u.example_zh));const f=document.getElementById("quick-dict-copy-btn");f&&f.addEventListener("click",()=>{navigator.clipboard.writeText(u.word).then(()=>{f.innerHTML='<i class="fa-solid fa-check"></i> Đã sao chép!',setTimeout(()=>{f.innerHTML='<i class="fa-regular fa-copy"></i> Sao chép từ'},1500)})})}let d=null;function P(){d&&(d.remove(),d=null)}document.addEventListener("mouseup",u=>{u.target.closest("#quick-dict-widget")||setTimeout(()=>{const s=window.getSelection(),b=s?s.toString().trim():"";if(P(),b&&/[\u4e00-\u9fa5]/.test(b)&&b.length<=15){const A=s.getRangeAt(0).getBoundingClientRect(),y=document.createElement("div");y.className="quick-dict-selection-tooltip",y.innerHTML=`<i class="fa-solid fa-book-bookmark"></i> Tra "${b.length>5?b.slice(0,5)+"...":b}"`,y.style.left=`${Math.max(10,A.left+window.scrollX+A.width/2-45)}px`,y.style.top=`${Math.max(10,A.top+window.scrollY-38)}px`,y.addEventListener("mousedown",f=>{if(f.preventDefault(),f.stopPropagation(),P(),typeof window.isUserLoggedIn=="function"&&!window.isUserLoggedIn()){typeof window.openLoginPrompt=="function"&&window.openLoginPrompt("tra từ điển nhanh");return}window.openQuickDict(b)}),document.body.appendChild(y),d=y}},100)}),document.addEventListener("mousedown",u=>{d&&!d.contains(u.target)&&P()}),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",q):q()})();(function(){const r=window.self!==window.top;function e(){const t=window.location.pathname.toLowerCase(),i=window.location.search.toLowerCase();return t==="/"||t.endsWith("/index.html")?i.includes("tab=flashcards")?"flashcards":i.includes("view=roadmap")||window.location.hash.includes("roadmap")?"roadmap":"home":t.includes("video-dictation")?i.includes("mode=shadowing")?"shadowing":"dictation":t.includes("translation-practice")||t.includes("paragraph-practice")?"translation":t.includes("writing-practice")?"writing":t.includes("speaking-practice")?"speaking":t.includes("sentence-reorder")?"sentence-reorder":t.includes("ai-dialogue")?"ai-dialogue":t.includes("reading-practice")?"reading":t.includes("chinese-phonetics")?"phonetics":t.includes("chinese-radicals")?"radicals":t.includes("hanzi-writer")?"hanzi":t.includes("hsk-grammar")?"grammar":t.includes("lesson-texts")?"texts":t.includes("vocab-practice")?"vocab-practice":t.includes("detail-list")?"vocabulary":t.includes("shop-games")?"shopgames":t.includes("boba-game")?"boba":t.includes("grocery-game")?"grocery":t.includes("farm-game")?"farm":t.includes("quiz-game")||t.includes("/games.html")?"games":t.includes("han-viet-rules")?"rules":t.includes("rank")?"rank":t.includes("documents")?"documents":""}window.toggleSidebarDropdown=function(t){if(!t)return;const i=t.closest(".sidebar-group");i&&i.classList.toggle("open")};const o="316017385374-7nnvn1q2mcej8n9r2ii7ofrmbu6mdhra.apps.googleusercontent.com";function l(){return window.location.hostname==="localhost"||window.location.hostname==="127.0.0.1"||window.location.hostname===""?"http://localhost:5000":window.location.hostname.includes("tieng-trung-hong-tai-1.onrender.com")?"https://tiengtrunghongtai.online":window.location.origin||"https://tiengtrunghongtai.online"}const c=l();function a(t){if(!t)return!1;const i=t.toLowerCase().trim();return i.includes("phanphiphu")||i.includes("thaihong162004")||i.includes("toiyeutinhoc")||i==="super_admin"}function g(t){if(!t)return!1;const i=t.toLowerCase().trim();return a(i)||i.includes("hongtai")||i.includes("admin")||i.includes("teacher")}function h(){try{const t=localStorage.getItem("user")||localStorage.getItem("hongtai_current_user")||localStorage.getItem("currentUser")||sessionStorage.getItem("user");if(t)return JSON.parse(t)}catch{}return null}window.getCurrentUser=h,window.isUserVip=d;function v(){try{const t=localStorage.getItem("user")||localStorage.getItem("hongtai_current_user")||localStorage.getItem("currentUser")||sessionStorage.getItem("user");if(!t)return!1;const i=JSON.parse(t);if(!i)return!1;const n=(i.email||"").toLowerCase().trim();return!!(n&&n!=="guest"&&!n.startsWith("guest")&&n.includes("@"))}catch{return!1}}window.isUserLoggedIn=v;function x(){if(typeof google<"u"&&google.accounts&&google.accounts.id||document.querySelector('script[src*="accounts.google.com/gsi/client"]'))return;const t=document.createElement("script");t.src="https://accounts.google.com/gsi/client",t.async=!0,t.defer=!0,document.head.appendChild(t)}x();function m(){if(document.getElementById("global-auth-guard-styles"))return;const t=document.createElement("style");t.id="global-auth-guard-styles",t.textContent=`
      @keyframes globalAuthFadeIn {
        from { opacity: 0; backdrop-filter: blur(0px); }
        to { opacity: 1; backdrop-filter: blur(20px); }
      }
      @keyframes globalAuthCardPop {
        from { opacity: 0; transform: scale(0.92) translateY(18px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .global-auth-modal-overlay {
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        z-index: 9999999 !important;
        background: rgba(8, 13, 25, 0.88) !important;
        backdrop-filter: blur(20px) !important;
        -webkit-backdrop-filter: blur(20px) !important;
        display: none !important;
        align-items: center !important;
        justify-content: center !important;
        padding: 16px !important;
        box-sizing: border-box !important;
      }
      .global-auth-modal-overlay.active,
      .global-auth-modal-overlay.show,
      .global-auth-modal-overlay[style*="display: flex"] {
        display: flex !important;
        animation: globalAuthFadeIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .global-auth-card {
        position: relative !important;
        width: 100% !important;
        max-width: 480px !important;
        background: linear-gradient(150deg, #0f172a 0%, #1e293b 100%) !important;
        border: 1.5px solid rgba(56, 189, 248, 0.38) !important;
        border-radius: 28px !important;
        padding: 32px 28px !important;
        box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8), 0 0 45px rgba(56, 189, 248, 0.15) !important;
        color: #ffffff !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        text-align: center !important;
        gap: 18px !important;
        box-sizing: border-box !important;
        animation: globalAuthCardPop 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .global-auth-close-btn {
        position: absolute !important;
        top: 18px !important;
        right: 18px !important;
        background: rgba(255, 255, 255, 0.08) !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
        color: #cbd5e1 !important;
        font-size: 1.25rem !important;
        line-height: 1 !important;
        cursor: pointer !important;
        width: 36px !important;
        height: 36px !important;
        border-radius: 50% !important;
        display: flex;
        align-items: center !important;
        justify-content: center !important;
        transition: all 0.2s ease !important;
        z-index: 100 !important;
        pointer-events: auto !important;
      }
      .global-auth-close-btn:hover {
        background: rgba(239, 68, 68, 0.3) !important;
        color: #f87171 !important;
        border-color: rgba(239, 68, 68, 0.5) !important;
        transform: rotate(90deg);
      }
      .global-auth-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 14px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.12);
        border: 1px solid rgba(56, 189, 248, 0.32);
        color: #38bdf8;
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      .global-auth-icon-circle {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        background: linear-gradient(135deg, rgba(56, 189, 248, 0.25), rgba(139, 92, 246, 0.3));
        border: 2px solid rgba(56, 189, 248, 0.45);
        color: #38bdf8;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 2.1rem;
        box-shadow: 0 10px 30px rgba(56, 189, 248, 0.3);
      }
      .global-auth-title {
        font-size: 1.45rem !important;
        font-weight: 800 !important;
        color: #ffffff !important;
        margin: 0 !important;
        letter-spacing: -0.01em;
      }
      .global-auth-desc {
        font-size: 0.92rem !important;
        color: #94a3b8 !important;
        margin: 0 !important;
        line-height: 1.55 !important;
      }
      .global-auth-features-box {
        width: 100%;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 18px;
        padding: 14px 18px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        text-align: left;
        box-sizing: border-box;
      }
      .global-auth-feature-item {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.88rem;
        color: #e2e8f0;
        font-weight: 500;
      }
      .global-auth-feature-item i {
        color: #34d399;
        font-size: 1.05rem;
        flex-shrink: 0;
      }
      .global-auth-action-box {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        margin-top: 4px;
      }
      .global-google-btn-slot {
        display: flex;
        justify-content: center;
        align-items: center;
        width: 100%;
        min-height: 48px;
      }
      .global-auth-home-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        color: #94a3b8;
        text-decoration: none;
        font-size: 0.88rem;
        font-weight: 600;
        padding: 8px 18px;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        transition: all 0.2s ease;
      }
      .global-auth-home-btn:hover {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.2);
        transform: translateY(-1px);
      }
      .global-auth-toast-pill {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10000000;
        padding: 12px 22px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.95);
        border: 1px solid rgba(56, 189, 248, 0.4);
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(56, 189, 248, 0.2);
        color: #ffffff;
        font-size: 0.92rem;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 10px;
        pointer-events: none;
        animation: globalAuthFadeIn 0.25s ease forwards;
      }

      /* Universal User Profile Dropdown Styling */
      .user-dropdown {
        position: relative !important;
      }
      .profile-dropdown-menu {
        position: absolute !important;
        top: calc(100% + 6px) !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        background: #1e293b !important;
        background-color: rgba(30, 41, 59, 0.98) !important;
        backdrop-filter: blur(16px) !important;
        -webkit-backdrop-filter: blur(16px) !important;
        border: 1px solid rgba(255, 255, 255, 0.18) !important;
        border-radius: 12px !important;
        box-shadow: 0 14px 35px rgba(0, 0, 0, 0.6) !important;
        padding: 8px 6px !important;
        list-style: none !important;
        margin: 0 !important;
        box-sizing: border-box !important;
        opacity: 0;
        visibility: hidden;
        transform: translateY(8px);
        pointer-events: none;
        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
        z-index: 99999 !important;
      }
      .user-dropdown.show-menu .profile-dropdown-menu {
        display: block !important;
        opacity: 1 !important;
        visibility: visible !important;
        transform: translateY(0) !important;
        pointer-events: auto !important;
      }
      .user-dropdown.show-menu .profile-chevron {
        transform: rotate(180deg) !important;
      }
      .sidebar-profile-card {
        cursor: pointer !important;
        user-select: none !important;
      }
      .sidebar-profile-card * {
        pointer-events: auto !important;
      }
    `,document.head.appendChild(t)}function S(){m();let t=document.getElementById("global-auth-required-modal");if(t)return t;t=document.createElement("div"),t.className="modal-overlay global-auth-modal-overlay",t.id="global-auth-required-modal",t.style.display="none",t.innerHTML=`
      <div class="modal-card global-auth-card">
        <button type="button" class="global-auth-close-btn" id="global-auth-close-btn" title="Đóng" onclick="window.hideGlobalAuthModal && window.hideGlobalAuthModal(true)">&times;</button>
        <div class="global-auth-badge-wrap">
          <span class="global-auth-badge"><i class="fa-solid fa-shield-halved"></i> Yêu Cầu Đăng Nhập</span>
        </div>
        <div class="global-auth-icon-circle">
          <i class="fa-solid fa-user-lock"></i>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <h3 class="global-auth-title" id="global-auth-title">Đăng Nhập Để Trải Nghiệm</h3>
          <p class="global-auth-desc" id="global-auth-desc">
            Vui lòng đăng nhập với tài khoản Google để sử dụng tính năng, theo dõi tiến độ và lưu kết quả học tập của bạn.
          </p>
        </div>
        <div class="global-auth-features-box">
          <div class="global-auth-feature-item">
            <i class="fa-solid fa-circle-check"></i>
            <span>Mở khóa toàn bộ bài học &amp; tính năng luyện tập</span>
          </div>
          <div class="global-auth-feature-item">
            <i class="fa-solid fa-circle-check"></i>
            <span>Chấm điểm phát âm AI, luyện viết &amp; thi thử HSK</span>
          </div>
          <div class="global-auth-feature-item">
            <i class="fa-solid fa-circle-check"></i>
            <span>Tự động lưu từ vựng sổ tay, streak điểm danh hàng ngày</span>
          </div>
        </div>
        <div class="global-auth-action-box">
          <div id="global-google-signin-btn-container" class="global-google-btn-slot">
            <div style="color: #94a3b8; font-size: 0.88rem; display: flex; align-items: center; gap: 8px;">
              <i class="fa-solid fa-circle-notch fa-spin"></i> Đang tải đăng nhập Google...
            </div>
          </div>
        </div>
        <div id="global-auth-home-btn-wrap" style="display: none; margin-top: 2px;">
          <a href="/" class="global-auth-home-btn">
            <i class="fa-solid fa-house"></i> Quay về Trang Chủ
          </a>
        </div>
      </div>
    `,document.body.appendChild(t);const i=t.querySelector("#global-auth-close-btn");return i&&(i.onclick=function(n){n&&(n.preventDefault(),n.stopPropagation()),z(!0)},i.addEventListener("click",function(n){n.preventDefault(),n.stopPropagation(),z(!0)})),t.addEventListener("click",n=>{(n.target===t||n.target.classList.contains("global-auth-modal-overlay"))&&!window._isMandatoryPageLockActive&&z(!0)}),window._globalAuthEscAttached||(window._globalAuthEscAttached=!0,window.addEventListener("keydown",n=>{n.key==="Escape"&&!window._isMandatoryPageLockActive&&z(!0)})),t}let q=null;function I(){const t=document.getElementById("global-google-signin-btn-container");if(t){if(typeof google>"u"||!google.accounts||!google.accounts.id){x(),clearInterval(q);let i=0;q=setInterval(()=>{i++,typeof google<"u"&&google.accounts&&google.accounts.id?(clearInterval(q),I()):i>30&&(clearInterval(q),t.innerHTML=`
            <button onclick="window.renderGlobalGoogleSignInButton && window.renderGlobalGoogleSignInButton()" style="display: flex; align-items: center; gap: 10px; padding: 10px 18px; border-radius: 999px; background: #2563eb; color: #fff; border: none; font-weight: 600; cursor: pointer;">
              <i class="fa-brands fa-google"></i> Thử lại đăng nhập Google
            </button>
          `)},300);return}try{google.accounts.id.initialize({client_id:o,callback:L,auto_select:!1,cancel_on_tap_outside:!window._isMandatoryPageLockActive}),t.innerHTML="",google.accounts.id.renderButton(t,{theme:"filled_blue",size:"large",type:"standard",shape:"pill",text:"signin_with",logo_alignment:"left",width:290})}catch(i){console.error("Google Sign-In initialization failed:",i)}}}window.renderGlobalGoogleSignInButton=I;async function L(t){if(!(!t||!t.credential))try{let i=null;try{const _=t.credential.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"),N=decodeURIComponent(atob(_).split("").map(function($){return"%"+("00"+$.charCodeAt(0).toString(16)).slice(-2)}).join("")),V=JSON.parse(N);if(V&&V.email){const $=V.email.toLowerCase().trim(),F=a($),ut=$.includes("hongtai")||$.includes("teacher");i={name:V.name||$.split("@")[0],email:$,picture:V.picture||"",role:F?"super_admin":ut?"teacher":"user",isSuperAdmin:F,isAdmin:F||ut}}}catch(H){console.warn("Global Auth JWT decode fallback error:",H)}let n=null;try{const H=await fetch(c+"/api/auth/google",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({credential:t.credential}),credentials:"include"});H.ok&&(n=await H.json())}catch(H){console.warn("Backend /api/auth/google error:",H)}let p=null;if(n&&n.success&&n.user)p=n.user,n.token&&localStorage.setItem("session_token",n.token);else if(i)p=i;else throw new Error("Không nhận được dữ liệu xác thực Google");const k=(p.email||"").toLowerCase().trim();if(a(k)?(p.role="super_admin",p.isSuperAdmin=!0,p.isAdmin=!0):g(k)&&(p.isAdmin=!0),localStorage.setItem("user",JSON.stringify(p)),localStorage.setItem("currentUser",JSON.stringify(p)),localStorage.setItem("hongtai_user",JSON.stringify(p)),localStorage.setItem("hongtai_current_user",JSON.stringify(p)),window.HongTaiCloudState&&window.HongTaiCloudState.invalidateCloudAppStateCache(),"caches"in window)try{await caches.delete("tiengtrung_vocab_cache_v2")}catch{}if(b(),window.dispatchEvent(new CustomEvent("user-auth-changed",{detail:p})),window.dispatchEvent(new CustomEvent("hongtai-auth-success",{detail:p})),r)try{window.parent.postMessage({type:"HONGTAI_AUTH_SUCCESS",user:p},"*")}catch{}else document.querySelectorAll("iframe").forEach(H=>{try{H.contentWindow.postMessage({type:"HONGTAI_AUTH_SUCCESS",user:p},"*")}catch{}});z();const w=p.name||(p.email?p.email.split("@")[0]:"Học viên");if(u(`Chào mừng ${w} đã đăng nhập thành công! 👋`),!r){if(window._pendingGuardedAuthTargetUrl){const H=window._pendingGuardedAuthTargetUrl;window._pendingGuardedAuthTargetUrl=null,window._pendingGuardedAuthCallback=null,setTimeout(()=>{window.location.href=H},350);return}if(typeof window._pendingGuardedAuthCallback=="function"){const H=window._pendingGuardedAuthCallback;window._pendingGuardedAuthCallback=null;try{H()}catch(_){console.error("Error executing pending auth callback:",_)}}setTimeout(()=>{window.location.reload()},350);return}}catch(i){console.error("Google Auth Error:",i),u("Đăng nhập Google thất bại! Vui lòng thử lại.",!0)}}window.handleGlobalCredentialResponse=L;function C(t={}){if(r)try{window.parent.postMessage({type:"OPEN_AUTH_REQUIRED_MODAL",actionName:t.actionName||"",title:t.title||"",desc:t.desc||"",isMandatoryPageLock:!!t.isMandatoryPageLock},"*")}catch{}const i=S();window._isMandatoryPageLockActive=!!t.isMandatoryPageLock,window._pendingGuardedAuthCallback=t.callback||null,window._pendingGuardedAuthTargetUrl=t.targetUrl||null;const n=document.getElementById("global-auth-title"),p=document.getElementById("global-auth-desc"),k=document.getElementById("global-auth-close-btn"),w=document.getElementById("global-auth-home-btn-wrap");n&&(n.innerHTML=t.title||(t.actionName?`Đăng Nhập Để ${t.actionName}`:"Đăng Nhập Để Trải Nghiệm")),p&&(p.innerHTML=t.desc||`Vui lòng đăng nhập với tài khoản Google để sử dụng tính năng ${t.actionName?`<strong>${t.actionName}</strong>`:""}, mở khóa học tập và tự động lưu tiến độ của bạn.`),k&&(t.isMandatoryPageLock?(k.style.setProperty("display","none","important"),k.setAttribute("aria-hidden","true"),k.style.pointerEvents="none"):(k.style.setProperty("display","flex","important"),k.setAttribute("aria-hidden","false"),k.style.pointerEvents="auto")),w&&w.style.setProperty("display",t.isMandatoryPageLock?"block":"none","important"),i.classList.add("active"),i.style.setProperty("display","flex","important"),i.style.display="flex",document.body.style.overflow="hidden",I()}window.showGlobalAuthModal=C,window.addEventListener("message",t=>{t.data&&(t.data.type==="OPEN_AUTH_REQUIRED_MODAL"?C({isMandatoryPageLock:t.data.isMandatoryPageLock!==!1,actionName:t.data.actionName||"tính năng này",title:t.data.title,desc:t.data.desc}):t.data.type==="HONGTAI_AUTH_SUCCESS"&&t.data.user&&(localStorage.setItem("user",JSON.stringify(t.data.user)),localStorage.setItem("currentUser",JSON.stringify(t.data.user)),b(),window.dispatchEvent(new CustomEvent("user-auth-changed",{detail:t.data.user})),window.dispatchEvent(new CustomEvent("hongtai-auth-success",{detail:t.data.user})),z(!0),typeof window.initUserSessionTracking=="function"&&window.initUserSessionTracking()))});function z(t=!1){if(!t&&window._isMandatoryPageLockActive&&!v())return;const i=document.getElementById("global-auth-required-modal");i&&(i.classList.remove("active"),i.style.setProperty("display","none","important"),i.style.display="none");const n=document.getElementById("auth-required-modal");n&&(n.style.setProperty("display","none","important"),n.style.display="none"),document.body.style.overflow="",window._isMandatoryPageLockActive=!1}window.hideGlobalAuthModal=z;function d(){try{const t=typeof h=="function"?h():null;if(!t)return!1;const i=(t.email||"").toLowerCase().trim();if(!i||i==="guest"||i.startsWith("guest"))return!1;if(Date.now()<=Date.parse("2026-12-31T23:59:59.999+07:00")||typeof g=="function"&&g(i)||t.role==="super_admin"||t.role==="superadmin"||t.isSuperAdmin||t.role==="teacher"||i.includes("hongtai")||i.includes("teacher")||t.role==="admin"||t.isAdmin)return!0;if(t.isVip===!0||t.vipStatus==="vip"){if(t.vipExpiresAt){const n=new Date(t.vipExpiresAt).getTime();if(!isNaN(n)&&n<Date.now())return!1}return!0}return localStorage.getItem(`vip_trial_${i}`)==="true"||localStorage.getItem("vip_trial_claimed")==="true"}catch{return!1}}window.isUserVip=d;function P(){let t=document.getElementById("vip-upgrade-modal");if(t)return t;const i=document.createElement("div");return i.className="modal-overlay",i.id="vip-upgrade-modal",i.style.cssText="display: none; position: fixed; inset: 0; z-index: 999999; background: rgba(10, 15, 29, 0.88); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); align-items: center; justify-content: center; padding: 14px;",i.onclick=function(n){n.target===i&&window.closeVipUpgradeModal()},i.innerHTML=`
      <div class="modal-card glass-panel vip-modal-card global-vip-modal-card">
        <button type="button" class="global-vip-close-btn" onclick="window.closeVipUpgradeModal()" style="position: absolute; top: 16px; right: 16px; font-size: 1.25rem; cursor: pointer; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; transition: all 0.2s; z-index: 2;">&times;</button>
        
        <!-- Header -->
        <div class="global-vip-header" style="text-align: center; padding-right: 28px;">
          <div class="global-vip-badge" style="display: inline-flex; align-items: center; gap: 8px; padding: 5px 16px; border-radius: 99px; font-size: 0.82rem; font-weight: 800; text-transform: uppercase; margin-bottom: 8px;">
            <i class="fa-solid fa-crown"></i> Nâng Cấp Tài Khoản VIP
          </div>
          <h3 class="global-vip-title" style="font-size: 1.45rem; font-weight: 900; margin: 0;">Mở Khóa Toàn Bộ Cấp Độ HSK 1 - 6</h3>
          <p class="global-vip-sub" style="font-size: 0.88rem; margin: 4px 0 0 0;">Nhận ngay 30 ngày VIP miễn phí hoặc đăng ký các gói học tập dài hạn</p>
        </div>

        <!-- Tab Buttons -->
        <div class="global-vip-tab-bar" style="display: flex; gap: 8px; padding-bottom: 10px; overflow-x: auto;">
          <button type="button" id="vip-tab-btn-trial" class="vip-modal-tab-btn global-vip-tab-btn active" onclick="window.switchVipModalTab('trial')" style="padding: 8px 16px; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer;">
            🎁 Tặng 30 Ngày VIP (Miễn phí)
          </button>
          <button type="button" id="vip-tab-btn-pricing" class="vip-modal-tab-btn global-vip-tab-btn" onclick="window.switchVipModalTab('pricing')" style="padding: 8px 16px; border-radius: 10px; font-weight: 700; font-size: 0.85rem; cursor: pointer;">
            💎 Bảng Giá Các Gói
          </button>
          <button type="button" id="vip-tab-btn-payment" class="vip-modal-tab-btn global-vip-tab-btn" onclick="window.switchVipModalTab('payment')" style="padding: 8px 16px; border-radius: 10px; font-weight: 700; font-size: 0.85rem; cursor: pointer;">
            💳 Quét Mã QR Thanh Toán
          </button>
        </div>

        <!-- TAB 1: TRIAL -->
        <div id="vip-tab-pane-trial" class="vip-tab-pane" style="display: flex; flex-direction: column; gap: 14px;">
          <div class="global-vip-promo-box">
            <strong>🎉 ĐẶC BIỆT: MỞ MIỄN PHÍ TOÀN BỘ HỆ THỐNG HẾT NĂM NAY (ĐẾN HẾT 31/12/2026)!</strong><br>
            Hệ thống Tiếng Trung HongTai mở cửa <strong>MIỄN PHÍ 100%</strong> toàn bộ bài học, từ vựng HSK 1 - 6/9, E-book và các tính năng luyện tập thông minh. <strong>Đặc biệt:</strong> Mọi tài khoản đã nhận 30 ngày dùng thử sẽ được <em>tự động kích hoạt thêm 30 ngày VIP miễn phí mới</em> khi bước sang năm mới!
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div class="global-vip-step-card" style="border-radius: 14px; padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
              <div>
                <strong class="global-vip-step-title-blue">Bước 1: Theo dõi kênh mạng xã hội</strong>
                <p class="global-vip-step-desc" style="margin: 2px 0 0 0; font-size: 0.82rem;">Nhấn theo dõi kênh TikTok và Fanpage của trung tâm để cập nhật bài học mới.</p>
              </div>
              <div style="display: flex; gap: 8px;">
                <a href="https://www.tiktok.com/@hongtaitiengtrung" target="_blank" rel="noopener noreferrer" style="background: #000; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                  <i class="fa-brands fa-tiktok"></i> TikTok
                </a>
                <a href="https://www.facebook.com/tiengtrunghongtai" target="_blank" rel="noopener noreferrer" style="background: #1877f2; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 0.82rem; font-weight: 700; text-decoration: none; display: inline-flex; align-items: center; gap: 6px;">
                  <i class="fa-brands fa-facebook"></i> Fanpage
                </a>
              </div>
            </div>

            <div class="global-vip-step-card" style="border-radius: 14px; padding: 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;">
              <div>
                <strong class="global-vip-step-title-green">Bước 2: Gửi thông tin nhận kích hoạt</strong>
                <p class="global-vip-step-desc" style="margin: 2px 0 0 0; font-size: 0.82rem;">Điền email tài khoản của bạn để hệ thống cấp quyền VIP trong 2-4h.</p>
              </div>
              <a href="https://forms.gle/3Cvu1Sm2doLcB6qP8" target="_blank" rel="noopener noreferrer" style="background: linear-gradient(135deg, #10b981, #059669); color: #fff; padding: 10px 18px; border-radius: 10px; font-size: 0.85rem; font-weight: 800; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);">
                <i class="fa-solid fa-gift"></i> Nhận 30N VIP Ngay 🚀
              </a>
            </div>
          </div>
        </div>

        <!-- TAB 2: PRICING -->
        <div id="vip-tab-pane-pricing" class="vip-tab-pane" style="display: none; flex-direction: column; gap: 14px;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px;">
            <div class="global-vip-price-card" style="border-radius: 16px; padding: 16px; text-align: center;">
              <div style="font-weight: 800; color: #38bdf8; font-size: 1.05rem;">GÓI 3 THÁNG</div>
              <div class="global-vip-price-num" style="font-size: 1.45rem; font-weight: 900; margin: 8px 0;">199.000đ</div>
              <div style="font-size: 0.8rem; color: #94a3b8; text-decoration: line-through;">299.000đ</div>
              <button onclick="window.selectVipPackage && window.selectVipPackage('3T')" style="margin-top: 12px; width: 100%; padding: 8px; border-radius: 8px; background: rgba(56, 189, 248, 0.2); border: 1px solid rgba(56, 189, 248, 0.4); color: #0284c7; font-weight: 700; cursor: pointer;">Chọn gói</button>
            </div>
            <div class="global-vip-price-card" style="border: 1.5px solid #818cf8 !important; border-radius: 16px; padding: 16px; text-align: center; position: relative;">
              <span style="position: absolute; top: -10px; right: 12px; background: #6366f1; color: #fff; font-size: 0.68rem; font-weight: 800; padding: 2px 8px; border-radius: 99px;">PHỔ BIẾN</span>
              <div style="font-weight: 800; color: #818cf8; font-size: 1.05rem;">GÓI 6 THÁNG</div>
              <div class="global-vip-price-num" style="font-size: 1.45rem; font-weight: 900; margin: 8px 0;">349.000đ</div>
              <div style="font-size: 0.8rem; color: #94a3b8; text-decoration: line-through;">599.000đ</div>
              <button onclick="window.selectVipPackage && window.selectVipPackage('6T')" style="margin-top: 12px; width: 100%; padding: 8px; border-radius: 8px; background: linear-gradient(135deg, #6366f1, #4f46e5); border: none; color: #fff; font-weight: 800; cursor: pointer;">Chọn gói</button>
            </div>
            <div class="global-vip-price-card" style="border: 1.5px solid #f59e0b !important; border-radius: 16px; padding: 16px; text-align: center; position: relative;">
              <span style="position: absolute; top: -10px; right: 12px; background: #f59e0b; color: #000; font-size: 0.68rem; font-weight: 800; padding: 2px 8px; border-radius: 99px;">TIẾT KIỆM NHẤT</span>
              <div style="font-weight: 800; color: #d97706; font-size: 1.05rem;">GÓI 1 NĂM</div>
              <div class="global-vip-price-num" style="font-size: 1.45rem; font-weight: 900; margin: 8px 0;">599.000đ</div>
              <div style="font-size: 0.8rem; color: #94a3b8; text-decoration: line-through;">999.000đ</div>
              <button onclick="window.selectVipPackage && window.selectVipPackage('1N')" style="margin-top: 12px; width: 100%; padding: 8px; border-radius: 8px; background: linear-gradient(135deg, #f59e0b, #d97706); border: none; color: #fff; font-weight: 800; cursor: pointer;">Chọn gói</button>
            </div>
          </div>
        </div>

        <!-- TAB 3: PAYMENT -->
        <div id="vip-tab-pane-payment" class="vip-tab-pane" style="display: none; flex-direction: column; gap: 14px;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; align-items: center;">
            <div class="global-vip-qr-card" style="border-radius: 18px; padding: 16px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px;">
              <span class="global-vip-qr-title" style="font-size: 0.88rem; font-weight: 800;"><i class="fa-solid fa-qrcode"></i> Quét Mã QR Để Chuyển Khoản</span>
              <div style="background: #fff; padding: 10px; border-radius: 14px; max-width: 220px; width: 100%; box-shadow: 0 2px 10px rgba(0,0,0,0.08);">
                <img src="/assets/ma_qr.jpg" alt="Mã QR ACB" style="width: 100%; height: auto; border-radius: 8px; display: block;" onerror="this.alt='QR Chuyển khoản ACB'">
              </div>
              <span style="font-size: 0.78rem; color: #94a3b8;">Hỗ trợ tất cả ứng dụng Ngân hàng</span>
            </div>

            <div class="global-vip-bank-card" style="border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 12px; font-size: 0.88rem;">
              <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(148, 163, 184, 0.2); padding-bottom: 8px;">
                <span class="global-vip-bank-label">Ngân hàng:</span>
                <strong style="color: #f59e0b;"><i class="fa-solid fa-building-columns"></i> ACB</strong>
              </div>
              <div style="display: flex; justify-content: space-between; border-bottom: 1px solid rgba(148, 163, 184, 0.2); padding-bottom: 8px;">
                <span class="global-vip-bank-label">Chủ tài khoản:</span>
                <strong class="global-vip-bank-owner">LE THI HONG THAI</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(148, 163, 184, 0.2); padding-bottom: 8px;">
                <span class="global-vip-bank-label">Số tài khoản:</span>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <strong class="global-vip-bank-acc" style="font-family: monospace; font-size: 1.05rem;">PHATLOC316046</strong>
                  <button type="button" onclick="navigator.clipboard.writeText('PHATLOC316046'); alert('Đã chép số tài khoản ACB!');" class="global-vip-copy-btn" style="padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; cursor: pointer; font-weight: 700;">Chép</button>
                </div>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span class="global-vip-bank-label">Nội dung CK:</span>
                <strong id="vip-suggested-memo" class="global-vip-bank-memo" style="font-family: monospace; font-size: 0.95rem;">[SĐT] 3T</strong>
              </div>
            </div>
          </div>

          <div style="text-align: center; margin-top: 6px;">
            <a href="https://forms.gle/xvM5Nz1xmPuY6JVm7" target="_blank" rel="noopener noreferrer" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff; font-weight: 800; font-size: 0.88rem; padding: 10px 22px; border-radius: 10px; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4);">
              <i class="fa-solid fa-receipt"></i> Đã Chuyển Khoản? Gửi Biên Lai Ngay 🚀
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div class="global-vip-footer" style="display: flex; align-items: center; justify-content: space-between; padding-top: 12px; margin-top: 4px; font-size: 0.82rem; flex-wrap: wrap; gap: 10px;">
          <span>
            <i class="fa-solid fa-phone" style="color: #38bdf8;"></i> Hỗ trợ / Zalo: <a href="https://zalo.me/0708245997" target="_blank" rel="noopener noreferrer" style="color: #0284c7; font-weight: 800; text-decoration: none;">0708245997</a>
          </span>
          <button type="button" class="global-vip-footer-close-btn" onclick="window.closeVipUpgradeModal()" style="padding: 6px 16px; border-radius: 8px; font-weight: 700; cursor: pointer;">Đóng cửa sổ</button>
        </div>
      </div>
    `,document.body.appendChild(i),i}window.ensureGlobalVipModal=P,window.openVipUpgradeModal=function(t="trial"){const i=P();i&&(i.style.display="flex",document.body.style.overflow="hidden",window.switchVipModalTab(t))},window.closeVipUpgradeModal=function(){const t=document.getElementById("vip-upgrade-modal");t&&(t.style.display="none",document.body.style.overflow="")},window.showVictoryPromoModal=function(){try{sessionStorage.setItem("victory_promo_shown","true")}catch{}let t=document.getElementById("victory-promo-modal");t||(t=document.createElement("div"),t.id="victory-promo-modal",t.className="modal-overlay victory-promo-overlay",t.style.cssText="display: none; position: fixed; inset: 0; z-index: 9999999; background: rgba(10, 15, 29, 0.88); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); align-items: center; justify-content: center; padding: 16px; overflow-y: auto;",t.onclick=function(i){i.target===t&&window.closeVictoryPromoModal()},t.innerHTML=`
        <div class="victory-promo-card"
          style="position: relative; max-width: 480px; width: 100%; max-height: 92vh; background: #0f172a; border: 2px solid rgba(245, 158, 11, 0.6); border-radius: 24px; box-shadow: 0 25px 60px rgba(0, 0, 0, 0.9), 0 0 35px rgba(245, 158, 11, 0.35); overflow: hidden; display: flex; flex-direction: column; animation: victoryPromoZoom 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.275);">
          
          <button type="button" id="victory-promo-close-btn" onclick="window.closeVictoryPromoModal()" aria-label="Đóng quảng cáo"
            style="position: absolute; top: 12px; right: 12px; z-index: 20; width: 38px; height: 38px; border-radius: 50%; background: rgba(15, 23, 42, 0.85); border: 2px solid rgba(255, 255, 255, 0.7); color: #ffffff; font-size: 1.3rem; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 4px 15px rgba(0,0,0,0.6); transition: all 0.2s ease;">
            <i class="fa-solid fa-xmark"></i>
          </button>

          <div style="width: 100%; overflow: hidden; background: #020617; position: relative;">
            <img src="/assets/an_mung_chien_thang.jpg" alt="Ăn Mừng Chiến Thắng"
              onerror="this.onerror=null; this.src='/an_mung_chien_thang.jpg';"
              style="width: 100%; height: auto; max-height: 72vh; object-fit: contain; display: block;" />
          </div>

          <div style="padding: 12px 18px 16px 18px; background: linear-gradient(180deg, #0f172a 0%, #1e293b 100%); display: flex; gap: 10px; align-items: center; justify-content: center; border-top: 1px solid rgba(255, 255, 255, 0.1);">
            <button type="button" onclick="window.closeVictoryPromoModal()"
              style="flex: 1; padding: 10px 18px; border-radius: 12px; background: linear-gradient(135deg, #f59e0b, #d97706); color: #000000; font-weight: 800; font-size: 0.95rem; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 4px 15px rgba(245, 158, 11, 0.4); transition: transform 0.15s ease;">
              <i class="fa-solid fa-fire"></i> Vào Khám Phá Ngay
            </button>
            <button type="button" onclick="window.closeVictoryPromoModal()"
              style="padding: 10px 16px; border-radius: 12px; background: rgba(255, 255, 255, 0.1); color: #94a3b8; font-weight: 700; font-size: 0.9rem; border: 1px solid rgba(255, 255, 255, 0.15); cursor: pointer; transition: all 0.15s ease;">
              Đóng
            </button>
          </div>

        </div>
      `,document.body.appendChild(t)),t.style.display="flex",document.body.style.overflow="hidden"},window.closeVictoryPromoModal=function(){try{sessionStorage.setItem("victory_promo_shown","true")}catch{}const t=document.getElementById("victory-promo-modal");t&&(t.style.display="none",document.body.style.overflow="")},window.switchVipModalTab=function(t){["trial","pricing","payment","comparison"].forEach(n=>{const p=document.getElementById("vip-tab-btn-"+n),k=document.getElementById("vip-tab-pane-"+n);p&&(p.classList.toggle("active",n===t),p.style.background="",p.style.color="",p.style.borderColor=""),k&&(k.style.display=n===t?"flex":"none")})},window.selectVipPackage=function(t){window.switchVipModalTab("payment");const i=document.getElementById("vip-suggested-memo");i&&(i.textContent=`[SĐT] ${t}`)},window.requireVip=function(t="nội dung nâng cao",i=null){return d()?(typeof i=="function"&&i(),!0):v()?(u(`👑 ${t} dành cho Hội Viên VIP! Bạn hãy nhận 30 Ngày VIP Miễn Phí để mở khóa nhé.`,!0),window.openVipUpgradeModal("trial"),!1):(C({isMandatoryPageLock:!1,actionName:t,title:"Đăng Nhập Để Nhận 30 Ngày VIP Miễn Phí",desc:`Nội dung <strong>${t}</strong> thuộc quyền lợi Hội Viên VIP. Hãy đăng nhập tài khoản Google để kích hoạt nhận <strong>30 Ngày VIP Miễn Phí</strong> ngay hôm nay!`,callback:()=>{d()?typeof i=="function"&&i():window.openVipUpgradeModal("trial")}}),!1)},window.openLoginPrompt=function(t,i){if(v()){typeof i=="function"&&i();return}C({isMandatoryPageLock:!1,actionName:typeof t=="string"?t:"",callback:typeof i=="function"?i:typeof t=="function"?t:null})},window.openAuthRequiredModal=window.openLoginPrompt,window.requireAuth=function(t,i="sử dụng tính năng này"){return v()?(typeof t=="function"&&t(),!0):(C({isMandatoryPageLock:!1,actionName:i,callback:t}),!1)};function u(t,i=!1){if(typeof window.showToast=="function"){window.showToast(t,i);return}const n=document.getElementById("global-auth-toast");n&&n.remove();const p=document.createElement("div");p.id="global-auth-toast",p.className="global-auth-toast-pill",i&&(p.style.borderColor="rgba(239, 68, 68, 0.4)",p.style.boxShadow="0 12px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(239, 68, 68, 0.2)"),p.innerHTML=`
      <i class="fa-solid ${i?"fa-circle-exclamation text-danger":"fa-circle-check text-success"}" style="color: ${i?"#f87171":"#34d399"}; font-size: 1.1rem;"></i>
      <span>${t}</span>
    `,document.body.appendChild(p),setTimeout(()=>{p.style.transition="opacity 0.3s ease, transform 0.3s ease",p.style.opacity="0",p.style.transform="translateX(-50%) translateY(-10px)",setTimeout(()=>p.remove(),320)},3200)}window.showShadowingUpgradeNotice=function(){window.location.href="/video-dictation.html?mode=shadowing"};function s(){const t=window.location.pathname.toLowerCase();if(!(t==="/"||t.endsWith("/index.html")||t==="")&&!v()){let n="tính năng này";t.includes("speaking-practice")?n="Luyện Nói HSKK & AI":t.includes("writing-practice")?n="Luyện Viết Tiếng Trung":t.includes("reading-practice")?n="Luyện Đọc Hiểu":t.includes("video-dictation")?n="Chép Chính Tả & Shadowing Video":t.includes("quiz-game")?n="Trò Chơi Đố Vui HSK":t.includes("vocab-practice")?n="Luyện Từ Vựng 5 Dạng":t.includes("translation-practice")?n="Luyện Dịch Câu & Đoạn Văn":t.includes("sentence-reorder")?n="Bài Tập Sắp Xếp Câu":t.includes("ai-dialogue")?n="Hội Thoại Trợ Lý AI":t.includes("chinese-phonetics")?n="Ngữ Âm Pinyin":t.includes("chinese-radicals")?n="214 Bộ Thủ Chữ Hán":t.includes("hanzi-writer")?n="Tập Viết Chữ Hán (Hanzi)":t.includes("hsk-grammar")?n="Cẩm Nang Ngữ Pháp HSK":t.includes("lesson-texts")?n="Bài Khóa Giáo Trình":t.includes("lesson-online")?n="Khóa Học Trực Tuyến":t.includes("documents")?n="Kho Tài Liệu Học Tập":t.includes("detail-list")?n="Tra Cứu Từ Vựng Chi Tiết":t.includes("chat-history")?n="Lịch Sử Hội Thoại":t.includes("rank")?n="Bảng Xếp Hạng Học Viên":t.includes("shop-games")&&(n="Game Nhập Vai"),C({isMandatoryPageLock:!0,actionName:n,title:`Đăng Nhập Để Dùng: ${n}`,desc:`Hệ thống yêu cầu bạn đăng nhập bằng Google trước khi sử dụng <strong>${n}</strong> để đồng bộ tiến độ và lưu kết quả học tập.`})}}function b(){try{const t=h();document.querySelectorAll(".app-sidebar, .global-app-sidebar").forEach(n=>{const p=n.querySelector(".user-name, #user-display-name"),k=n.querySelector(".user-sub, #user-display-email"),w=n.querySelector(".user-role-badge, #user-display-role"),H=n.querySelector(".sidebar-avatar-wrap"),_=n.querySelector(".sidebar-auth-action-item");if(t&&(t.name||t.email)){const N=t.name||t.displayName||(t.email?t.email.split("@")[0]:"Học viên"),V=t.email||"",$=t.avatar||t.picture||t.photoURL||"";let F="Học viên";t.role==="super_admin"?F="👑 Super Admin":t.role==="admin"?F=t.isVip?"👑 Admin VIP":"👑 Quản trị viên":t.role==="teacher"?F=t.isVip?"🛡️ Giáo viên VIP":"🛡️ Giáo viên":t.isVip?F="👑 Hội Viên VIP":F="🎓 Học viên",p&&(p.textContent=N),k&&(k.textContent=V),w&&(w.textContent=F,w.style.display="inline-flex",w.style.alignItems="center",w.style.gap="4px",w.style.padding="2px 8px",w.style.borderRadius="99px",w.style.whiteSpace="nowrap",w.style.width="fit-content",w.style.fontSize="0.7rem",w.style.fontWeight="700",w.style.lineHeight="1.25",t.role==="super_admin"?(w.style.background="linear-gradient(135deg, rgba(244, 63, 94, 0.2), rgba(225, 29, 72, 0.12))",w.style.color="#fb7185",w.style.border="1px solid rgba(244, 63, 94, 0.4)",w.style.boxShadow="0 2px 8px rgba(244, 63, 94, 0.2)"):t.isVip?(w.style.background="linear-gradient(135deg, rgba(234, 179, 8, 0.22), rgba(202, 138, 4, 0.12))",w.style.color="#facc15",w.style.border="1px solid rgba(234, 179, 8, 0.45)",w.style.boxShadow="0 2px 8px rgba(234, 179, 8, 0.2)"):t.role==="admin"||t.role==="teacher"?(w.style.background="rgba(56, 189, 248, 0.15)",w.style.color="#38bdf8",w.style.border="1px solid rgba(56, 189, 248, 0.35)",w.style.boxShadow="none"):(w.style.background="rgba(255, 255, 255, 0.08)",w.style.color="#94a3b8",w.style.border="1px solid rgba(255, 255, 255, 0.15)",w.style.boxShadow="none")),H&&($?H.innerHTML=`<img class="user-avatar-img" src="${$}" alt="Avatar" style="display: block; width: 44px; height: 44px; border-radius: 50%; object-fit: cover;">`:H.innerHTML='<div class="user-avatar sidebar-avatar-placeholder"><i class="fa-solid fa-user"></i></div>'),_&&(_.innerHTML=`
              <a href="javascript:void(0)" class="logout-link" onclick="window.handleGlobalLogout && window.handleGlobalLogout(event)" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #f87171; font-size: 0.88rem; font-weight: 600; text-decoration: none; transition: all 0.2s;">
                <i class="fa-solid fa-right-from-bracket" style="color: #f87171;"></i> <span>Đăng xuất</span>
              </a>
            `)}else p&&(p.textContent="Khách (Chưa đăng nhập)"),k&&(k.textContent="Đăng nhập để lưu tiến độ học"),w&&(w.textContent="Khách"),H&&(H.innerHTML='<div class="user-avatar sidebar-avatar-placeholder"><i class="fa-solid fa-user"></i></div>'),_&&(_.innerHTML=`
              <a href="javascript:void(0)" onclick="window.openLoginPrompt && window.openLoginPrompt()" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #4ade80; font-size: 0.88rem; font-weight: 700; text-decoration: none; transition: all 0.2s;">
                <i class="fa-brands fa-google" style="color: #4ade80;"></i> <span>Đăng nhập Google</span>
              </a>
            `)})}catch(t){console.warn("Error in updateSidebarUserProfile:",t)}}function B(){const t=e(),i=h(),n=i?i.name||i.displayName||(i.email?i.email.split("@")[0]:"Học viên"):"Khách (Chưa đăng nhập)",p=i?i.email||"":"Đăng nhập để lưu tiến độ học";let k="Khách",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: rgba(255, 255, 255, 0.06); color: #64748b; border: 1px solid rgba(255, 255, 255, 0.1); margin-top: 2px; line-height: 1.25;";i&&(i.name||i.email)&&(i.role==="super_admin"?(k="👑 Super Admin",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: linear-gradient(135deg, rgba(244, 63, 94, 0.2), rgba(225, 29, 72, 0.12)); color: #fb7185; border: 1px solid rgba(244, 63, 94, 0.4); box-shadow: 0 2px 8px rgba(244, 63, 94, 0.2); margin-top: 2px; line-height: 1.25;"):i.isVip?(k="👑 Hội Viên VIP",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: linear-gradient(135deg, rgba(234, 179, 8, 0.22), rgba(202, 138, 4, 0.12)); color: #facc15; border: 1px solid rgba(234, 179, 8, 0.45); box-shadow: 0 2px 8px rgba(234, 179, 8, 0.2); margin-top: 2px; line-height: 1.25;"):i.role==="admin"?(k="👑 Quản trị viên",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); margin-top: 2px; line-height: 1.25;"):i.role==="teacher"?(k="🛡️ Giáo viên",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); margin-top: 2px; line-height: 1.25;"):(k="🎓 Học viên",w="font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; width: fit-content; background: rgba(255, 255, 255, 0.08); color: #94a3b8; border: 1px solid rgba(255, 255, 255, 0.15); margin-top: 2px; line-height: 1.25;"));const H=i&&(i.picture||i.avatar)?i.picture||i.avatar:"";return`
    <aside class="app-sidebar global-sidebar-drawer" id="global-app-sidebar">
      <div class="sidebar-header">
        <a href="/" style="display: flex; align-items: center; gap: 12px; cursor: pointer; flex: 1; text-decoration: none;">
          <img class="sidebar-logo" src="/assets/logo.png" alt="Hongtai Logo">
          <div style="display: flex; flex-direction: column;">
            <span style="font-weight: 800; font-size: 1.05rem; color: var(--text-primary, #ffffff); letter-spacing: -0.01em;">Hongtai Chinese</span>
          </div>
        </a>
        <button class="sidebar-toggle-btn" onclick="window.closeGlobalSidebar()" title="Đóng Menu (✕)">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- User Account Card with Interactive Dropdown -->
      <div class="auth-container ${i?"logged-in":"logged-out"}" style="width: 100%; border-bottom: 1px solid var(--border-glass, rgba(255,255,255,0.12)); padding-bottom: 12px; margin-bottom: 12px; position: relative;">
        <div class="user-dropdown" style="width: 100%; position: relative;">
          <div class="user-profile sidebar-profile-card" onclick="window.toggleGlobalUserDropdown && window.toggleGlobalUserDropdown(event)"
            style="cursor: pointer; display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; background: rgba(255, 255, 255, 0.04); border-radius: 12px; border: 1px solid rgba(255, 255, 255, 0.08); transition: all 0.2s ease;">
            <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
              <div class="sidebar-avatar-wrap" style="flex-shrink: 0;">
                ${H?`<img class="user-avatar-img" src="${H}" alt="Avatar" style="display: block; width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 2px solid var(--accent-blue, #38bdf8);">`:'<div class="user-avatar sidebar-avatar-placeholder" style="width: 42px; height: 42px; border-radius: 50%; background: linear-gradient(135deg, #3b82f6, #8b5cf6); display: flex; align-items: center; justify-content: center; color: white;"><i class="fa-solid fa-user"></i></div>'}
              </div>
              <div class="user-info" style="min-width: 0; flex: 1; display: flex; flex-direction: column; overflow: hidden;">
                <span class="user-name" style="font-weight: 700; font-size: 0.92rem; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${n}</span>
                <span class="user-sub" style="font-size: 0.72rem; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p}</span>
                <span class="user-role-badge" id="user-display-role" style="${w}">${k}</span>
              </div>
            </div>
            <i class="fa-solid fa-chevron-down profile-chevron" style="color: #94a3b8; font-size: 0.8rem; margin-left: 8px; transition: transform 0.2s ease;"></i>
          </div>

          <!-- Dropdown menu with 3 options -->
          <ul class="profile-dropdown-menu" style="position: absolute; top: calc(100% + 6px); left: 0; right: 0; width: 100%; background: #1e293b; background-color: rgba(30, 41, 59, 0.98); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 12px; box-shadow: 0 14px 35px rgba(0,0,0,0.6); padding: 8px 6px; list-style: none; z-index: 9999; margin: 0; box-sizing: border-box;">
            <li>
              <a href="/chat-history.html" class="history-link" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #cbd5e1; font-size: 0.88rem; font-weight: 500; text-decoration: none; transition: all 0.2s;">
                <i class="fa-solid fa-clock-rotate-left" style="color: #38bdf8;"></i> <span>Lịch sử cuộc trò chuyện</span>
              </a>
            </li>
            <li>
              <a href="/rank.html" id="game-history-btn" class="history-link" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #cbd5e1; font-size: 0.88rem; font-weight: 500; text-decoration: none; transition: all 0.2s;">
                <i class="fa-solid fa-gamepad" style="color: #fbbf24;"></i> <span>Lịch sử chơi &amp; Xếp hạng</span>
              </a>
            </li>
            <li class="sidebar-auth-action-item">
              ${i?`
              <a href="javascript:void(0)" class="logout-link" onclick="window.handleGlobalLogout && window.handleGlobalLogout(event)" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #f87171; font-size: 0.88rem; font-weight: 600; text-decoration: none; transition: all 0.2s;">
                <i class="fa-solid fa-right-from-bracket" style="color: #f87171;"></i> <span>Đăng xuất</span>
              </a>
              `:`
              <a href="javascript:void(0)" onclick="window.openLoginPrompt && window.openLoginPrompt()" style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; color: #4ade80; font-size: 0.88rem; font-weight: 700; text-decoration: none; transition: all 0.2s;">
                <i class="fa-brands fa-google" style="color: #4ade80;"></i> <span>Đăng nhập Google</span>
              </a>
              `}
            </li>
          </ul>
        </div>
      </div>

      <div class="sidebar-menu-wrapper" style="width: 100%; box-sizing: border-box;">
        <!-- TRANG CHỦ -->
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item ${t==="home"?"active":""}" onclick="window.location.href = '/'">
            <i class="fa-solid fa-house"></i> <span>Trang chủ</span>
          </li>
        </ul>

        <!-- DANH MỤC 1: HỌC TẬP -->
        <div class="sidebar-section-label">Học Tập</div>
        <ul class="sidebar-menu" style="margin-bottom: 8px;">
          <li class="sidebar-item ${t==="roadmap"?"active":""}" onclick="window.location.href = '/index.html#roadmap'">
            <i class="fa-solid fa-route" style="color: #60a5fa;"></i> <span>Lộ trình</span>
          </li>
        </ul>

        <!-- Từ vựng (Dropdown giống index.html) -->
        <div class="sidebar-group ${["vocabulary","radicals","phonetics","flashcards","hanzi"].includes(t)?"open":""}">
          <div class="sidebar-item sidebar-dropdown-toggle" onclick="window.toggleSidebarDropdown(this)">
            <i class="fa-solid fa-font"></i> <span>Từ vựng</span>
            <i class="fa-solid fa-chevron-down dropdown-arrow"></i>
          </div>
          <ul class="sidebar-submenu">
            <li class="sidebar-subitem ${t==="radicals"?"active":""}" onclick="window.location.href = '/chinese-radicals.html'">
              <i class="fa-solid fa-shapes" style="color: #2563eb;"></i> <span>Bộ thủ</span>
            </li>
            <li class="sidebar-subitem ${t==="phonetics"?"active":""}" onclick="window.location.href = '/chinese-phonetics.html'">
              <i class="fa-solid fa-table-cells"></i> <span>Bảng phiên âm (Pinyin)</span>
            </li>
            <li class="sidebar-subitem ${t==="flashcards"?"active":""}" onclick="window.location.href = '/index.html?tab=flashcards'">
              <i class="fa-solid fa-book-bookmark" style="color: #38bdf8;"></i> <span>Sổ tay</span>
            </li>
            <li class="sidebar-subitem ${t==="hanzi"?"active":""}" onclick="window.location.href = '/hanzi-writer.html'">
              <i class="fa-solid fa-pen-nib"></i> <span>Luyện viết &amp; In phiếu tập viết</span>
            </li>
          </ul>
        </div>

        <!-- Sổ tay Ngữ Pháp (Single Item) -->
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item ${t==="grammar"?"active":""}" onclick="window.location.href = '/hsk-grammar.html'">
            <i class="fa-solid fa-spell-check" style="color: #38bdf8;"></i> <span>Sổ tay Ngữ Pháp</span>
          </li>
        </ul>

        <!-- GAME: gom 1 mục (ôn tập · thi đấu · nhập vai) -->
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item ${["games","shopgames","boba","grocery","farm","clothes","banhmi","cavien","mypham"].includes(t)?"active":""}" onclick="window.location.href = '/games.html'" title="Game ôn tập, game thi đấu và game nhập vai" style="cursor: pointer;">
            <i class="fa-solid fa-gamepad" style="color: #f59e0b; font-size: 1.1rem;"></i> <span>Game</span>
          </li>
        </ul>

        <!-- DANH MỤC 2: KỸ NĂNG -->
        <div class="sidebar-section-label">Kỹ Năng</div>
        <ul class="sidebar-menu" style="margin-bottom: 8px;">
          <li class="sidebar-item ${t==="shadowing"?"active":""}" onclick="window.location.href = '/video-dictation.html?mode=shadowing'" title="Luyện Shadowing qua Video thực tế" style="cursor: pointer;">
            <i class="fa-solid fa-microphone-lines" style="color: #10b981; font-size: 1.1rem;"></i> <span>Shadowing</span>
          </li>
          <li class="sidebar-item ${t==="dictation"?"active":""}" onclick="window.location.href = '/video-dictation.html?mode=dictation'">
            <i class="fa-solid fa-pen-to-square" style="color: #38bdf8; font-size: 1.1rem;"></i> <span>Nghe Chép</span>
          </li>
          <li class="sidebar-item ${t==="reading"?"active":""}" onclick="window.location.href = '/reading-practice.html'">
            <i class="fa-solid fa-book-open-reader" style="color: #38bdf8; font-size: 1.1rem;"></i> <span>Luyện Đọc</span>
          </li>
          <li class="sidebar-item ${t==="writing"?"active":""}" onclick="window.location.href = '/writing-practice.html'" style="cursor: pointer;">
            <i class="fa-solid fa-feather-pointed" style="color: #a855f7; font-size: 1.1rem;"></i> <span>Luyện Viết</span>
          </li>
          <li class="sidebar-item ${t==="speaking"?"active":""}" onclick="window.location.href = '/speaking-practice.html'" style="cursor: pointer;">
            <i class="fa-solid fa-microphone-lines" style="color: #f59e0b; font-size: 1.1rem;"></i> <span>Luyện Nói</span>
          </li>
          <li class="sidebar-item ${t==="translation"?"active":""}" onclick="window.location.href = '/translation-practice.html'" style="cursor: pointer;">
            <i class="fa-solid fa-language" style="color: #06b6d4; font-size: 1.1rem;"></i> <span>Luyện Dịch</span>
          </li>
          <li class="sidebar-item ${t==="sentence-reorder"?"active":""}" onclick="window.location.href = '/sentence-reorder.html'" style="cursor: pointer;">
            <i class="fa-solid fa-arrow-down-short-wide" style="color: #38bdf8; font-size: 1.1rem;"></i> <span>Sắp xếp câu</span>
          </li>
          <li class="sidebar-item ${t==="ai-dialogue"?"active":""}" onclick="window.location.href = '/ai-dialogue.html'" style="cursor: pointer;">
            <i class="fa-solid fa-comments" style="color: #a855f7; font-size: 1.1rem;"></i> <span>Hội thoại AI</span>
          </li>
        </ul>

        <!-- DANH MỤC 3: LUYỆN ĐỀ -->
        <div class="sidebar-section-label">Luyện Đề</div>
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item" onclick="if(window.showComingSoonNotice){ window.showComingSoonNotice('Luyện Đề Thi HSK'); } else { alert('Tính năng Đề thi HSK đang được hoàn thiện và sẽ sớm ra mắt!'); }">
            <i class="fa-solid fa-file-signature" style="color: #64748b;"></i> <span>Đề thi HSK</span>
            <span style="font-size:0.68rem; background:rgba(245,158,11,0.2); color:#f59e0b; border:1px solid rgba(245,158,11,0.3); padding:2px 6px; border-radius:6px; font-weight:700; margin-left:auto; white-space:nowrap;">🔒 Sắp ra mắt</span>
          </li>
        </ul>

        <!-- DANH MỤC 4: CỘNG ĐỒNG -->
        <div class="sidebar-section-label">Cộng Đồng</div>
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item" onclick="if(window.openSurveyModal){ window.openSurveyModal(); } else { window.open('https://forms.gle/WaqZsrYrCZfAN5xn6', '_blank'); }" style="cursor: pointer;">
            <i class="fa-solid fa-clipboard-question" style="color: #ec4899;"></i> <span>Khảo sát ý kiến</span>
          </li>
          <li class="sidebar-item ${t==="documents"?"active":""}" onclick="window.location.href = '/documents.html'" style="cursor: pointer;">
            <i class="fa-solid fa-book-bookmark" style="color: #f59e0b;"></i> <span>Kho Sách &amp; Tài Liệu</span>
            <span style="font-size:0.68rem; background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(236, 72, 153, 0.25)); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); padding: 2px 7px; border-radius: 6px; font-weight: 800; margin-left: auto; white-space: nowrap;"><i class="fa-solid fa-crown" style="font-size:0.62rem; margin-right:2px;"></i> VIP</span>
          </li>
          <li class="sidebar-item" onclick="window.location.href = '/?openDiscussion=true'" style="cursor: pointer;">
            <i class="fa-solid fa-comments" style="color: #38bdf8;"></i> <span>Thảo luận &amp; Góp ý</span>
          </li>
          <li class="sidebar-item ${t==="rank"?"active":""}" onclick="window.location.href = '/rank.html'">
            <i class="fa-solid fa-trophy" style="color: #fbbf24;"></i> <span>Xếp hạng</span>
          </li>
        </ul>

        ${i&&(i.role==="super_admin"||i.role==="admin"||i.role==="teacher"||i.email&&(i.email.includes("phanphiphu")||i.email.includes("thaihong162004")||i.email.includes("hongtai")))?`
        <!-- DANH MỤC: QUẢN TRỊ VIÊN -->
        <div class="sidebar-section-label" style="color: #f43f5e; display: flex; align-items: center; gap: 6px;">
          <i class="fa-solid fa-crown" style="font-size: 0.75rem;"></i> Quản Trị Hệ Thống
        </div>
        <ul class="sidebar-menu" style="margin-bottom: 12px;">
          <li class="sidebar-item" onclick="if(window.openAdminManagementModal){ window.openAdminManagementModal(); } else { window.location.href = '/?openAdmin=true'; }"
            style="cursor: pointer; background: rgba(244, 63, 94, 0.08); border: 1px solid rgba(244, 63, 94, 0.25); border-radius: 10px;">
            <i class="fa-solid fa-users-gear" style="color: #f43f5e;"></i> <span>Quản lý Học viên</span>
            <span style="font-size:0.68rem; background:linear-gradient(135deg, #f43f5e, #e11d48); color:white; padding:2px 6px; border-radius:6px; font-weight:800; margin-left:auto; white-space:nowrap;">Admin</span>
          </li>
        </ul>
        `:""}

        <!-- DANH MỤC: GIAO DIỆN -->
        <div class="sidebar-section-label">Giao Diện</div>
        <ul class="sidebar-menu" style="margin-bottom: 24px;">
          <li class="sidebar-item" onclick="window.toggleTheme && window.toggleTheme()">
            <i class="fa-solid fa-moon" style="color: #60a5fa;"></i> <span>Chế độ Sáng / Tối</span>
          </li>
          <li class="sidebar-item" onclick="window.toggleSeasonalParticles && window.toggleSeasonalParticles()">
            <i class="fa-solid fa-snowflake" style="color: #38bdf8;"></i> <span>Hiệu ứng Mùa rơi</span>
          </li>
        </ul>
      </div>
    </aside>
    `}window.openGlobalSidebar=function(){try{b()}catch(p){console.warn("Sidebar profile sync error:",p)}const t=window.location.pathname==="/"||window.location.pathname.endsWith("/index.html")||window.location.pathname==="";if(document.body.classList.remove("sidebar-collapsed"),t&&window.innerWidth>900){localStorage.setItem("sidebar_collapsed","false");return}const i=document.querySelector(".app-sidebar")||document.getElementById("global-app-sidebar"),n=document.querySelector(".sidebar-backdrop")||document.getElementById("global-sidebar-backdrop");i&&(i.classList.add("open","active"),i.style.pointerEvents="auto"),n&&n.classList.add("active"),document.body.classList.add("sidebar-open")},window.closeGlobalSidebar=function(){const t=document.querySelector(".app-sidebar")||document.getElementById("global-app-sidebar"),i=document.querySelector(".sidebar-backdrop")||document.getElementById("global-sidebar-backdrop");t&&t.classList.remove("open","active"),i&&i.classList.remove("active"),document.body.classList.remove("sidebar-open")},window.toggleGlobalSidebar=function(){if((window.location.pathname==="/"||window.location.pathname.endsWith("/index.html")||window.location.pathname==="")&&window.innerWidth>900){window.toggleSidebarCollapse?window.toggleSidebarCollapse():document.body.classList.toggle("sidebar-collapsed");return}const i=document.querySelector(".app-sidebar")||document.getElementById("global-app-sidebar");i&&(i.classList.contains("open")||i.classList.contains("active")||document.body.classList.contains("sidebar-open"))?window.closeGlobalSidebar():window.openGlobalSidebar()},window.toggleGlobalUserDropdown=function(t){t&&(typeof t.stopPropagation=="function"&&t.stopPropagation(),typeof t.preventDefault=="function"&&t.preventDefault());const i=t&&(t.currentTarget||t.target)?t.currentTarget||t.target:null,n=i?i.closest(".user-dropdown"):document.querySelector(".app-sidebar .user-dropdown")||document.querySelector(".user-dropdown");n?n.classList.toggle("show-menu"):document.querySelectorAll(".user-dropdown").forEach(k=>k.classList.toggle("show-menu"))},window.toggleUserDropdown=window.toggleGlobalUserDropdown,window.handleGlobalLogout=async function(t){t&&(t.stopPropagation(),typeof t.preventDefault=="function"&&t.preventDefault());try{window.HongTaiCloudState&&typeof window.HongTaiCloudState.flushCloudAppState=="function"&&await window.HongTaiCloudState.flushCloudAppState({keepalive:!0})}catch{}try{const n=localStorage.getItem("session_token"),p=n?{Authorization:`Bearer ${n}`,"x-session-token":n}:{};await fetch("/api/auth/logout",{method:"POST",headers:p,credentials:"include"})}catch{}if(window.HongTaiCloudState&&typeof window.HongTaiCloudState.clearLocalUserCachesOnLogout=="function"?await window.HongTaiCloudState.clearLocalUserCachesOnLogout():(localStorage.removeItem("user"),localStorage.removeItem("currentUser"),localStorage.removeItem("hongtai_user"),localStorage.removeItem("hongtai_current_user"),localStorage.removeItem("session_token"),sessionStorage.removeItem("user")),typeof google<"u"&&google.accounts&&google.accounts.id)try{google.accounts.id.disableAutoSelect()}catch{}if(!(window.location.pathname==="/"||window.location.pathname.endsWith("/index.html")||window.location.pathname==="")){window.location.href="/?logged_out=true";return}typeof window.handleLogout=="function"?window.handleLogout(t):window.location.reload()},document.addEventListener("keydown",function(t){t.key==="Escape"&&(window.closeGlobalSidebar(),document.querySelectorAll(".user-dropdown.show-menu").forEach(i=>i.classList.remove("show-menu")))}),document.addEventListener("click",function(t){const i=t.target.closest(".sidebar-profile-card, .user-profile, .profile-chevron");if(i){t.preventDefault(),t.stopPropagation();const n=i.closest(".user-dropdown")||document.querySelector(".user-dropdown");n&&n.classList.toggle("show-menu");return}if(t.target.closest(".profile-dropdown-menu")){t.target.closest("a")&&setTimeout(()=>{document.querySelectorAll(".user-dropdown.show-menu").forEach(p=>p.classList.remove("show-menu"))},120);return}t.target.closest(".user-dropdown")||document.querySelectorAll(".user-dropdown.show-menu").forEach(n=>n.classList.remove("show-menu"))},!0);const A=[{id:"ai-dialogue",tag:"✨ AI MỚI",tagClass:"ai",title:"Hội Thoại AI Nhập Vai:",desc:"Trò chuyện thực tế nhập vai với AI theo 12 chủ đề đời sống & du lịch.",link:"/ai-dialogue.html",linkText:"Trải nghiệm ngay →"},{id:"sentence-reorder",tag:"🧩 790+ CÂU",tagClass:"feat",title:"Sắp Xếp Câu Ngữ Pháp:",desc:"Luyện phản xạ cấu trúc câu chuẩn từ HSK 1 - 6 với chấm điểm tức thì.",link:"/sentence-reorder.html",linkText:"Luyện tập ngay →"},{id:"writing-practice",tag:"✍️ LUYỆN VIẾT",tagClass:"hot",title:"Luyện Viết Luận & HSKK:",desc:"1,045+ đề thi thực tế, công nghệ AI chấm điểm & sửa lỗi ngữ pháp chi tiết.",link:"/writing-practice.html",linkText:"Viết ngay →"},{id:"speaking-practice",tag:"🎙️ LUYỆN NÓI",tagClass:"audio",title:"Luyện Phát Âm Trực Tiếp:",desc:"Nhận diện giọng nói qua Micro AI, kiểm tra độ chuẩn xác thanh điệu từng từ.",link:"/speaking-practice.html",linkText:"Nói ngay →"},{id:"reading-practice",tag:"📖 ĐỌC HIỂU",tagClass:"book",title:"Luyện Đọc Chuyên Sâu:",desc:"Hàng trăm bài đọc chuẩn HSK 1 - 6 kèm audio bản xứ, giải nghĩa từ vựng & câu hỏi.",link:"/reading-practice.html",linkText:"Đọc ngay →"},{id:"translation-practice",tag:"🌐 DỊCH THUẬT",tagClass:"feat",title:"Luyện Dịch Trung - Việt:",desc:"Rèn luyện phản xạ chuyển ngữ song song Trung - Việt / Việt - Trung chuẩn ngữ cảnh.",link:"/translation-practice.html",linkText:"Dịch ngay →"},{id:"video-shadowing",tag:"🎬 ĐANG NÂNG CẤP",tagClass:"hot",title:"Shadowing Video:",desc:"Tính năng đang được nâng cấp hoàn thiện. Hãy luyện Nghe Chép Chính Tả trong lúc chờ đợi nhé!",link:"/video-dictation.html?mode=dictation",linkText:"Luyện Nghe Chép →"},{id:"video-dictation",tag:"🎧 NGHE CHÉP",tagClass:"audio",title:"Nghe Chép Chính Tả Video:",desc:"Luyện tai nghe thực tế qua video ngắn chân thực kèm phụ đề pinyin & dịch nghĩa.",link:"/video-dictation.html?mode=dictation",linkText:"Luyện nghe ngay →"},{id:"hanzi-writer",tag:"🖌️ CHỮ HÁN",tagClass:"feat",title:"Hanzi Writer & In Phiếu:",desc:"Mô phỏng thứ tự nét thuận, tra cứu bộ thủ và xuất file PDF tập viết ô chữ điền miễn phí.",link:"/hanzi-writer.html",linkText:"Tập viết ngay →"},{id:"chinese-phonetics",tag:"🔤 PINYIN",tagClass:"feat",title:"Bảng Phiên Âm Chuẩn:",desc:"Đầy đủ thanh mẫu, vận mẫu, thanh điệu kèm audio mẫu phát âm chuẩn Bắc Kinh.",link:"/chinese-phonetics.html",linkText:"Tra cứu ngay →"},{id:"chinese-radicals",tag:"🏮 214 BỘ THỦ",tagClass:"feat",title:"214 Bộ Thủ Thần Tốc:",desc:"Học chữ Hán qua nguồn gốc hình tượng hóa, ý nghĩa và mẹo ghi nhớ nhanh.",link:"/chinese-radicals.html",linkText:"Học bộ thủ →"},{id:"han-viet-rules",tag:"⚡ BÍ QUYẾT",tagClass:"hot",title:"Chuyển Âm Hán Việt:",desc:"Mẹo vàng ghi nhớ hàng ngàn từ vựng HSK không cần học vẹt nhờ quy tắc biến đổi âm.",link:"/han-viet-rules.html",linkText:"Xem quy tắc →"},{id:"hsk-grammar",tag:"📚 NGỮ PHÁP",tagClass:"book",title:"Cẩm Nang Ngữ Pháp Toàn Diện:",desc:"Hệ thống hóa toàn bộ cấu trúc ngữ pháp HSK 1 - 6 chuẩn Sư Phạm có bài tập & ví dụ.",link:"/hsk-grammar.html",linkText:"Xem ngữ pháp →"},{id:"lesson-texts",tag:"🔊 BÀI KHÓA",tagClass:"book",title:"Bài Khóa & Audio Chuẩn:",desc:"Trọn bộ bài khóa HSK theo giáo trình chuẩn, kèm file nghe audio gốc & dịch song ngữ.",link:"/lesson-texts.html",linkText:"Khám phá ngay →"},{id:"free-all-year-2026",tag:"🎉 MIỄN PHÍ 2026",tagClass:"hot",title:"Mở Miễn Phí Toàn Bộ Hệ Thống Hết Năm Nay!",desc:"Toàn bộ tính năng VIP mở miễn phí không giới hạn đến hết 31/12/2026. Các tài khoản đã nhận 30 ngày dùng thử sẽ được tự động kích hoạt lại 30 ngày miễn phí khi bước sang năm mới!",action:"vip",linkText:"Xem thông báo →"},{id:"game-hub",tag:"🎮 4 MINI GAME",tagClass:"game",title:"Đấu Trường 4 Trò Chơi Ôn Tập:",desc:"Vừa chơi vừa ôn luyện: Đấu Trường Quiz Game, Mạt Chược Nối Từ, Nuôi Rắn Từ Vựng & Phi Đao Luyện Chữ!",action:"gamehub",linkText:"Vào chơi ngay →"},{id:"flashcards-spaced",tag:"🃏 FLASHCARD",tagClass:"feat",title:"Flashcard Ghi Nhớ Sâu:",desc:"Thuật toán lặp lại ngắt quãng Spaced Repetition giúp nhớ lâu từ vựng không lo quên.",action:"flashcards",linkText:"Luyện từ ngay →"},{id:"documents-vault",tag:"👑 TÀI LIỆU",tagClass:"vip",title:"Kho Sách & Ebook HSK VIP:",desc:"Tải miễn phí trọn bộ giáo trình HSK 1 - 6, sách ngữ pháp, đề thi thật PDF & audio.",link:"/documents.html",linkText:"Tải tài liệu →"},{id:"leaderboard-rank",tag:"🏆 THI ĐUA",tagClass:"trophy",title:"Bảng Xếp Hạng Học Viên:",desc:"Tích lũy điểm khi ôn tập từ vựng & trò chơi để ghi danh Top 1 Tiếng Trung HongTai.",link:"/rank.html",linkText:"Bảng xếp hạng →"},{id:"roadmap-guide",tag:"🎯 LỘ TRÌNH",tagClass:"feat",title:"Lộ Trình Cá Nhân Hóa:",desc:"Kế hoạch học tập khoa học theo ngày từ HSK 1 đến HSK 6 với mục tiêu rõ ràng.",action:"roadmap",linkText:"Xem lộ trình →"},{id:"dictionary-lookup",tag:"🔍 TRA CỨU",tagClass:"feat",title:"Từ Điển HSK 5,000+ Từ:",desc:"Tra nghĩa tiếng Việt, pinyin, từ loại, câu ví dụ thực tế và audio phát âm bản xứ.",link:"/detail-list.html",linkText:"Tra cứu ngay →"},{id:"vip-upgrade-trial",tag:"🎁 ĐỢT TRẢI NGHIỆM",tagClass:"vip",title:"Đợt Nhận 30 Ngày VIP (Đến Hết 31/12/2026):",desc:"Mở cổng tặng 30 ngày VIP miễn phí 100%! Kích hoạt lúc nào tính đủ 30 ngày từ lúc đó.",action:"vip",linkText:"Nhận 30N VIP →"},{id:"vip-schedule-fee",tag:"⏳ LỘ TRÌNH PHÍ",tagClass:"hot",title:"Thời Gian Bắt Đầu Tính Phí VIP:",desc:"Tài khoản bắt đầu tính phí sau khi kết thúc 30 ngày trải nghiệm. Bảng giá ưu đãi các gói 3T, 6T, 1N!",action:"vip",linkText:"Xem lộ trình & phí →"},{id:"discussion-forum",tag:"💬 CỘNG ĐỒNG",tagClass:"feat",title:"Thảo Luận Cùng Giảng Viên:",desc:"Giao lưu trao đổi kinh nghiệm học tập, đặt câu hỏi ngữ pháp cùng cộng đồng học viên.",action:"discussion",linkText:"Tham gia thảo luận →"},{id:"online-courses",tag:"🎓 KHÓA HỌC",tagClass:"book",title:"Lớp Học Trực Tuyến Sư Phạm:",desc:"Chương trình đào tạo HSK bài bản cùng đội ngũ giảng viên chuyên ngành tiếng Trung.",link:"/lesson-online.html",linkText:"Xem lớp học →"},{id:"hongtai-platform",tag:"🔥 NỔI BẬT",tagClass:"hot",title:"Tiếng Trung HongTai:",desc:"Nền tảng học HSK 1 - 6 trực quan, toàn diện & chuẩn Sư Phạm với 5,000+ từ vựng phong phú.",link:"/",linkText:"Khám phá ngay →"}];function y(t){const i=[...t];for(let n=i.length-1;n>0;n--){const p=Math.floor(Math.random()*(n+1));[i[n],i[p]]=[i[p],i[n]]}return i}function f(t){t==="gamehub"?typeof window.showGameHubGuideModal=="function"?window.showGameHubGuideModal():window.location.href="/quiz-game.html":t==="flashcards"?typeof window.switchTab=="function"?window.switchTab("flashcards"):window.location.href="/index.html?tab=flashcards":t==="roadmap"?typeof window.showRoadmapView=="function"?window.showRoadmapView():typeof window.switchTab=="function"?window.switchTab("roadmap"):window.location.href="/index.html?tab=roadmap":t==="vip"?typeof window.openVipUpgradeModal=="function"&&window.openVipUpgradeModal("trial"):t==="discussion"&&typeof window.openDiscussionModal=="function"&&window.openDiscussionModal()}function E(t){const i=t.action?`data-ticker-action="${t.action}"`:"",n=t.link||"javascript:void(0)";return`<span class="ticker-item" data-ticker-id="${t.id}" ${i} tabindex="0" role="button"><span class="ticker-tag ${t.tagClass}">${t.tag}</span> <strong>${t.title}</strong> ${t.desc} <a href="${n}" class="ticker-action-link" ${i}>${t.linkText}</a></span>`}window.closeAnnouncementTicker=function(){const t=document.getElementById("home-announcement-ticker")||document.querySelector(".announcement-ticker-bar");if(t){t.classList.add("dismissed"),setTimeout(()=>{t.style.display="none"},350);try{sessionStorage.setItem("hongtai_ticker_dismissed","true")}catch{}}},window.shuffleAnnouncementTicker=function(){const t=document.getElementById("home-announcement-ticker")||document.querySelector(".announcement-ticker-bar");if(!t)return;const i=t.querySelector("#ticker-shuffle-btn");i&&(i.classList.add("spinning"),setTimeout(()=>i.classList.remove("spinning"),600));const n=t.querySelector(".ticker-track-inner");n?(n.style.opacity="0.35",n.style.transition="opacity 0.2s ease",setTimeout(()=>{T(t,!0),n.style.opacity="1"},160)):T(t,!0),typeof window.showToast=="function"&&window.showToast("🎲 Đã trộn ngẫu nhiên các tính năng nổi bật!")};function T(t,i=!1){const n=t.querySelector(".ticker-track-inner");if(!n)return;let p=t.querySelector(".ticker-controls");if(!p){const N=t.querySelector(".ticker-close-btn");p=document.createElement("div"),p.className="ticker-controls",p.innerHTML=`
        <button type="button" class="ticker-control-btn ticker-shuffle-btn" id="ticker-shuffle-btn" title="Trộn ngẫu nhiên tính năng &amp; tài nguyên" aria-label="Trộn ngẫu nhiên">
          <i class="fa-solid fa-shuffle"></i>
        </button>
        <button type="button" class="ticker-control-btn ticker-close-btn" onclick="window.closeAnnouncementTicker && window.closeAnnouncementTicker()" title="Đóng thông báo" aria-label="Đóng thông báo">
          <i class="fa-solid fa-xmark"></i>
        </button>
      `,N?N.replaceWith(p):t.appendChild(p)}const k=p.querySelector("#ticker-shuffle-btn");k&&!k.dataset.bound&&(k.dataset.bound="true",k.onclick=function(N){N.stopPropagation(),window.shuffleAnnouncementTicker()});const H=y(A).map(E).join("");n.innerHTML=`
      <div class="ticker-content-loop" id="ticker-loop-primary">${H}</div>
      <div class="ticker-content-loop" id="ticker-loop-clone" aria-hidden="true">${H}</div>
    `,n.onclick=function(N){const V=N.target.closest(".ticker-item");if(!V)return;const $=V.getAttribute("data-ticker-action")||N.target.closest("[data-ticker-action]")&&N.target.closest("[data-ticker-action]").getAttribute("data-ticker-action");if($){N.preventDefault(),N.stopPropagation(),f($);return}const F=V.querySelector(".ticker-action-link");F&&F.href&&!F.href.includes("javascript:")&&N.target!==F&&(window.location.href=F.href)};const _=n.querySelector("#ticker-loop-primary");_&&requestAnimationFrame(()=>{const N=_.scrollWidth||6e3,V=Math.max(45,Math.round(N/80));if(n.style.animationDuration=`${V}s`,i)n.style.animationDelay="0s";else{const $=(Math.random()*V).toFixed(1);n.style.animationDelay=`-${$}s`}}),n.onanimationiteration=function(){try{const V=y(A).map(E).join(""),$=n.querySelector("#ticker-loop-primary"),F=n.querySelector("#ticker-loop-clone");$&&F&&($.innerHTML=V,F.innerHTML=V)}catch{}}}function U(){try{if(sessionStorage.getItem("hongtai_ticker_dismissed")==="true"){const i=document.getElementById("home-announcement-ticker")||document.querySelector(".announcement-ticker-bar");i&&(i.style.display="none");return}}catch{}const t=document.getElementById("home-announcement-ticker")||document.querySelector(".announcement-ticker-bar");t&&T(t,!1)}function G(){if(r){s(),setTimeout(s,350);return}U();const t=window.location.pathname==="/"||window.location.pathname.endsWith("/index.html");t&&window.innerWidth>=768&&(document.body.classList.remove("sidebar-collapsed"),localStorage.setItem("sidebar_collapsed","false"));let i=document.querySelector(".sidebar-backdrop");if(i?t&&i.classList.add("on-index"):(i=document.createElement("div"),i.className="sidebar-backdrop"+(t?" on-index":""),i.id="global-sidebar-backdrop",document.body.appendChild(i)),i.addEventListener("click",function(_){window.closeGlobalSidebar()}),!document.querySelector(".app-sidebar")&&!t){const _=document.createElement("div");_.id="global-sidebar-mount",_.innerHTML=B(),document.body.insertBefore(_.firstElementChild,document.body.firstChild)}b(),window.addEventListener("storage",b),window.addEventListener("user-auth-changed",b),setTimeout(b,500),setTimeout(b,1500),document.querySelectorAll(".app-sidebar, .global-app-sidebar").forEach(_=>{_.addEventListener("click",N=>{N.target.closest(".user-dropdown")||document.querySelectorAll(".user-dropdown.show-menu").forEach(V=>V.classList.remove("show-menu")),N.stopPropagation()})});const p=()=>{document.querySelectorAll(".app-sidebar .sidebar-item, .global-app-sidebar .sidebar-item, .app-sidebar .sidebar-subitem, .global-app-sidebar .sidebar-subitem").forEach(_=>{_.classList.contains("sidebar-dropdown-toggle")||(_.style.pointerEvents="auto",_.addEventListener("click",()=>{window.innerWidth<=900&&setTimeout(()=>{window.closeGlobalSidebar()},120)}))})};p(),setTimeout(p,600);const k=document.getElementById("menu-bubble-widget");if(k&&k.remove(),!(window.location.pathname==="/"||window.location.pathname.endsWith("/index.html")||window.location.pathname==="")){const _=document.getElementById("floating-theme-widget");_&&_.remove()}it(),setTimeout(it,300);const H=()=>{document.querySelectorAll(".menu-toggle-btn, .global-hamburger-btn, .sidebar-open-btn, .top-menu-btn, #top-sidebar-toggle-btn, #sidebar-expand-float-btn, .sidebar-expand-float-btn, #mobile-nav-toggle-btn, .topbar-comic-menu-btn, #mobile-sidebar-toggle-btn, .setup-menu-toggle-btn").forEach(_=>{_.onclick=function(N){N&&(N.stopPropagation(),typeof N.preventDefault=="function"&&N.preventDefault()),window.toggleGlobalSidebar()}}),document.querySelectorAll(".sidebar-toggle-btn").forEach(_=>{_.onclick=function(N){N&&(N.stopPropagation(),typeof N.preventDefault=="function"&&N.preventDefault()),window.innerWidth<=900?window.closeGlobalSidebar():window.toggleSidebarCollapse?window.toggleSidebarCollapse():window.closeGlobalSidebar()}})};H(),setTimeout(H,500),setTimeout(H,1200),R(),setTimeout(R,150),setTimeout(R,600),setTimeout(R,1500),setTimeout(j,800),s(),setTimeout(s,350),Y(),setTimeout(Y,600)}const D={bars:'<svg class="header-svg-icon" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3.5" y1="6" x2="20.5" y2="6"></line><line x1="3.5" y1="12" x2="20.5" y2="12"></line><line x1="3.5" y1="18" x2="20.5" y2="18"></line></svg>',snowflake:(t=!0)=>`<svg class="header-svg-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${t?"#38bdf8":"#94a3b8"}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="${t?"":"opacity: 0.4;"}"><line x1="12" y1="2" x2="12" y2="22"></line><line x1="2" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"></line><line x1="4.93" y1="19.07" x2="19.07" y2="4.93"></line><polyline points="9 3.5 12 6.5 15 3.5"></polyline><polyline points="9 20.5 12 17.5 15 20.5"></polyline><polyline points="3.5 9 6.5 12 3.5 15"></polyline><polyline points="20.5 9 17.5 12 20.5 15"></polyline></svg>`,sun:'<svg class="header-svg-icon icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"></circle><line x1="12" y1="1.5" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="22.5"></line><line x1="4.22" y1="4.22" x2="6" y2="6"></line><line x1="18" y1="18" x2="19.78" y2="19.78"></line><line x1="1.5" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="22.5" y2="12"></line><line x1="4.22" y1="19.78" x2="6" y2="18"></line><line x1="18" y1="6" x2="19.78" y2="4.22"></line></svg>',moon:'<svg class="header-svg-icon icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>',home:'<svg class="header-svg-icon icon-home" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20v-9.5z"></path><polyline points="9 21 9 12 15 12 15 21"></polyline></svg>'};function R(){const t=document.documentElement.classList.contains("light-mode")||document.documentElement.classList.contains("light"),i=localStorage.getItem("particles_enabled")!=="false";document.querySelectorAll(".global-hamburger-btn, #mobile-nav-toggle-btn, #top-sidebar-toggle-btn").forEach(n=>{n.querySelector("svg.header-svg-icon")||(n.innerHTML=D.bars)}),document.querySelectorAll('.rank-nav-btn, .btn-home, a.header-icon-btn[href="/"], a.header-icon-btn[href="/index.html"], a.header-icon-btn[title="Trang chủ"]').forEach(n=>{n.querySelector("svg.header-svg-icon")||(n.innerHTML=D.home)}),document.querySelectorAll("#particle-toggle-btn, .particle-toggle-btn").forEach(n=>{n.querySelector("svg.header-svg-icon")||(n.innerHTML=D.snowflake(i))}),document.querySelectorAll(".theme-toggle-btn, #theme-toggle-btn, .rank-theme-btn, #floating-theme-toggle-btn").forEach(n=>{n.querySelector("svg.header-svg-icon")||(n.innerHTML=t?D.moon:D.sun,n.setAttribute("title",t?"Chuyển sang Chế độ Tối":"Chuyển sang Chế độ Sáng"))})}window.ensureHeaderButtonSVGs=R;function K(t){const i=t?"url('/assets/app_bg_night_v3.png')":"url('/assets/app_bg_day_v3.png')";document.documentElement.style.setProperty("background-image",i,"important"),document.documentElement.style.setProperty("background-size","cover","important"),document.documentElement.style.setProperty("background-position","center center","important"),document.documentElement.style.setProperty("background-attachment","fixed","important"),document.documentElement.style.setProperty("background-repeat","no-repeat","important"),t?(document.documentElement.classList.add("dark"),document.documentElement.classList.remove("light","light-mode"),document.body&&(document.body.classList.remove("light","light-mode"),document.body.classList.add("dark"),document.body.style.setProperty("background-image",i,"important"),document.body.style.setProperty("background-size","cover","important"),document.body.style.setProperty("background-position","center center","important"),document.body.style.setProperty("background-attachment","fixed","important"),document.body.style.setProperty("background-repeat","no-repeat","important"))):(document.documentElement.classList.remove("dark"),document.documentElement.classList.add("light","light-mode"),document.body&&(document.body.classList.remove("dark"),document.body.classList.add("light-mode"),document.body.style.setProperty("background-image",i,"important"),document.body.style.setProperty("background-size","cover","important"),document.body.style.setProperty("background-position","center center","important"),document.body.style.setProperty("background-attachment","fixed","important"),document.body.style.setProperty("background-repeat","no-repeat","important")));const n=!t,p=t?'<i class="fa-solid fa-moon"></i>':'<i class="fa-solid fa-sun" style="color: #f59e0b;"></i>';document.querySelectorAll(".theme-toggle-btn, #theme-toggle-btn, #floating-theme-toggle-btn, .rank-theme-btn, #theme-toggle, .theme-toggle-btn-top, .rd-theme-btn, .btn-theme-toggle").forEach(k=>{typeof D<"u"&&D&&D.moon&&(k.querySelector("svg")||k.classList.contains("header-icon-btn")||k.classList.contains("theme-toggle-btn-top")||k.classList.contains("rd-theme-btn"))?k.innerHTML=n?D.moon:D.sun:k.innerHTML=p,k.setAttribute("title",t?"Chuyển sang Chế độ Sáng":"Chuyển sang Chế độ Tối")})}window.applyGlobalTheme=K;function M(){const t=Date.now();if(window.__lastThemeToggleTime&&t-window.__lastThemeToggleTime<320)return;window.__lastThemeToggleTime=t;const n=!(document.documentElement.classList.contains("dark")||!document.documentElement.classList.contains("light-mode"));localStorage.setItem("theme",n?"dark":"light"),K(n),typeof window.showToast=="function"&&window.showToast(n?"Đã chuyển sang Chế độ Tối 🌙":"Đã chuyển sang Chế độ Sáng ☀️")}window.toggleTheme=M,window.initTheme=function(){const t=localStorage.getItem("theme")||"dark";K(t!=="light")},window.initTheme(),document.readyState==="loading"&&document.addEventListener("DOMContentLoaded",window.initTheme);const W=window.updateToggleBtns;window.updateToggleBtns=function(t){if(typeof W=="function")try{W(t)}catch{}const i=!t,n=i?'<i class="fa-solid fa-moon"></i>':'<i class="fa-solid fa-sun" style="color: #f59e0b;"></i>';document.querySelectorAll(".theme-toggle-btn, #theme-toggle-btn, #floating-theme-toggle-btn, .rank-theme-btn, #theme-toggle, .theme-toggle-btn-top, .rd-theme-btn, .btn-theme-toggle").forEach(p=>{typeof D<"u"&&D&&D.moon&&(p.querySelector("svg")||p.classList.contains("header-icon-btn")||p.classList.contains("theme-toggle-btn-top")||p.classList.contains("rd-theme-btn"))?p.innerHTML=t?D.moon:D.sun:p.innerHTML=n,p.setAttribute("title",i?"Chuyển sang Chế độ Sáng":"Chuyển sang Chế độ Tối")})},document.addEventListener("click",t=>{t.target.closest("#theme-toggle-btn, #floating-theme-toggle-btn, .theme-toggle-btn, .rank-theme-btn, #theme-toggle, .theme-toggle-btn-top, .rd-theme-btn")&&M()});function j(){if(!(document.fonts&&document.fonts.check?document.fonts.check('16px "Font Awesome 6 Free"'):!0)&&!document.querySelector('link[data-fa-fallback="true"]')){const i=document.createElement("link");i.rel="stylesheet",i.setAttribute("data-fa-fallback","true"),i.href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css",document.head.appendChild(i)}}function Y(){document.querySelectorAll(".app-sidebar a, .global-app-sidebar a, .app-sidebar .sidebar-item, .global-app-sidebar .sidebar-item, .app-sidebar .sidebar-subitem, .global-app-sidebar .sidebar-subitem").forEach(t=>{if(t.classList.contains("sidebar-dropdown-toggle"))return;const i=t.getAttribute("href")||t.getAttribute("onclick")||"";i.includes(".html")&&!i.includes("index.html")&&t.addEventListener("click",p=>{if(!v()){p.preventDefault(),p.stopPropagation();const k=t.textContent.trim().split(`
`)[0]||"tính năng này";let w=t.getAttribute("href")||"";if(!w||w==="javascript:void(0)"||w==="#"){const _=(t.getAttribute("onclick")||"").match(/['"](\/[^'"]+\.html[^'"]*)['"]/);_&&(w=_[1])}C({isMandatoryPageLock:!1,actionName:k,title:`Đăng Nhập Để Dùng: ${k}`,desc:`Vui lòng đăng nhập với tài khoản Google để sử dụng tính năng <strong>${k}</strong>.`,targetUrl:w||null,callback:w?()=>{window.location.href=w}:null})}},!0)})}document.addEventListener("click",function(t){if(!(window.location.pathname==="/"||window.location.pathname.endsWith("/index.html")||window.location.pathname==="")&&!v()){if(t.target.closest("#global-auth-required-modal, .global-hamburger-btn, .menu-toggle-btn, #mobile-nav-toggle-btn, .app-sidebar, .global-sidebar-drawer, #global-sidebar-mount, .sidebar-backdrop, #sidebar-expand-float-btn"))return;t.preventDefault(),t.stopPropagation(),C({isMandatoryPageLock:!0})}},!0);function it(){const t=document.querySelector(".global-hamburger-btn, #mobile-nav-toggle-btn, #top-sidebar-toggle-btn, #mobile-sidebar-toggle-btn");if(t){t.onclick=function(n){n&&(n.stopPropagation(),typeof n.preventDefault=="function"&&n.preventDefault()),window.toggleGlobalSidebar()};return}const i=[{container:".navbar .nav-container",insertBefore:".nav-brand"},{container:".app-top-nav-inner > div:first-child",insertBefore:":first-child"},{container:".reorder-header-inner > div:first-child",insertBefore:":first-child"},{container:".diag-header-inner > div:first-child",insertBefore:":first-child"},{container:".top-bar",insertBefore:":first-child"},{container:".rd-header-left",insertBefore:".rd-back-btn"},{container:".dict-top-nav",insertBefore:".dict-brand"},{container:".rank-header-nav",insertBefore:".rank-brand-logo"},{container:".header-title-wrap",insertBefore:".back-btn"},{container:".phonetics-header .brand-box",insertBefore:":first-child"},{container:".hanzi-header .brand-box",insertBefore:":first-child"},{container:".grammar-header .brand-box",insertBefore:":first-child"},{container:".header-card > div:first-child",insertBefore:":first-child"},{container:".header-panel .logo",insertBefore:":first-child"},{container:".rules-header .rules-title-group",insertBefore:":first-child"},{container:".topbar-left-cluster",insertBefore:":first-child"}];for(const n of i){const p=document.querySelector(n.container);if(p){if(p.querySelector(".global-hamburger-btn, .menu-toggle-btn, #sidebar-expand-float-btn, #mobile-sidebar-toggle-btn"))break;const k=document.createElement("button");if(k.className="header-icon-btn global-hamburger-btn",k.id="global-hamburger-btn",k.title="Mở Menu Danh Mục",k.setAttribute("aria-label","Mở Menu Danh Mục"),k.innerHTML=D.bars,k.onclick=function(w){w&&(w.stopPropagation(),typeof w.preventDefault=="function"&&w.preventDefault()),window.toggleGlobalSidebar()},n.insertBefore===":first-child")p.insertBefore(k,p.firstChild);else{const w=p.querySelector(n.insertBefore);w?p.insertBefore(k,w):p.insertBefore(k,p.firstChild)}break}}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",function(){G()}):G()})();export{Z as a,kt as c,xt as f,at as g,mt as i,gt as k,vt as q,St as t};
