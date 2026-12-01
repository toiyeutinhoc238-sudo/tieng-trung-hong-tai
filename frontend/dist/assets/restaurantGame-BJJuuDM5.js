import"./modulepreload-polyfill-B5Qt9EMX.js";const w="restaurant_save_",B="/data/restaurant/",S=["ingredients","recipes","tables","upgrades","staff","hotTiers","dialogues","reviews","progression"],d=h=>String(h??"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[s]),v=h=>Math.round(Number(h)||0).toLocaleString("en-US"),x=(h,s,e)=>Math.max(s,Math.min(e,h)),f=h=>h&&h.length?h[Math.floor(Math.random()*h.length)]:null,E=["👩","👨","👧","👦","👩‍🦰","🧑‍🦱","👵","👴","👩‍💼","🧑‍🎓"];function I(){try{const h=JSON.parse(localStorage.getItem("user")||localStorage.getItem("currentUser")||"null");return h&&h.email?String(h.email).toLowerCase().trim():"guest"}catch{return"guest"}}function g(h,s=!0){if(!(!s||!h||!("speechSynthesis"in window)))try{window.speechSynthesis.cancel();const e=new SpeechSynthesisUtterance(h);e.lang="zh-CN",e.rate=.95,window.speechSynthesis.speak(e)}catch{}}class L{constructor(){this.enabled=!0,this.ctx=null}beep(s=560,e=.08,t="sine",a=.12){if(this.enabled)try{const n=window.AudioContext||window.webkitAudioContext;if(!n)return;this.ctx||(this.ctx=new n);const i=this.ctx.createOscillator(),r=this.ctx.createGain();i.type=t,i.frequency.value=s,r.gain.setValueAtTime(a,this.ctx.currentTime),r.gain.exponentialRampToValueAtTime(.001,this.ctx.currentTime+e),i.connect(r),r.connect(this.ctx.destination),i.start(),i.stop(this.ctx.currentTime+e)}catch{}}pop(){this.beep(620,.06,"triangle",.1)}coin(){this.beep(880,.07,"sine",.12),setTimeout(()=>this.beep(1180,.12,"sine",.12),75)}ding(){this.beep(784,.12,"triangle",.14)}warn(){this.beep(260,.14,"sawtooth",.09)}}class P{constructor(){this.data={},this.sfx=new L,this.showPinyin=!0,this.view="all",this.modalKey=null,this.payState=null,this.groups=[],this.orders=[],this.incidents=[],this.pendingDelivery=null,this.dirtyStack=0,this.nextId=1,this.spawnTimer=3,this.incidentTimer=14,this.staffTimer=0,this.lastTick=performance.now(),this.state=this.defaultState()}defaultState(){return{day:1,minutes:9*60,isOpen:!1,money:1200,level:1,exp:0,hotPoints:0,ratingSum:25,ratingCount:5,activeDishes:["DISH_01","DISH_02"],inventory:{ING_05:20,ING_06:20,ING_16:20,ING_17:20,ING_01:8,ING_02:8,ING_07:10,ING_15:10,ING_18:10,DRK_01:15},unlockedTables:["TBL_01","TBL_02","TBL_03","TBL_04"],upgrades:{UPG_TBL_QUAL:1,UPG_STOVE:1,UPG_STORAGE:1,UPG_DECOR:1},staff:{CHAR_MAIN:{hired:!0,capLv:1,speedLv:1},STAFF_CHEF:{hired:!0,capLv:1,speedLv:1}},reviews:[],tasksDone:{},dayStats:{revenue:0,served:0,hotGain:0,incidentsFixed:0,dishesWashed:0,newReviews:[]}}}async init(){const s=await Promise.all(S.map(t=>fetch(`${B}${t}.json`).then(a=>a.json())));S.forEach((t,a)=>{this.data[t]=s[a]}),this.ingMap=Object.fromEntries(this.data.ingredients.map(t=>[t.id,t])),this.recMap=Object.fromEntries(this.data.recipes.map(t=>[t.id,t])),this.tblMap=Object.fromEntries(this.data.tables.map(t=>[t.id,t])),this.loadSave(),this.initTableRuntime(),this.bindEvents(),this.updateTitleProgress(),this.renderAll();const e=t=>{const a=Math.min(.25,(t-this.lastTick)/1e3);this.lastTick=t,this.tick(a),requestAnimationFrame(e)};requestAnimationFrame(e)}initTableRuntime(){this.tableRT={},this.data.tables.forEach(s=>{this.tableRT[s.id]={state:this.state.unlockedTables.includes(s.id)?"Table_Available":"Table_Locked",group:null,orderId:null,waitSec:0,maxWait:45,eatSec:0,eatTotal:14,thirsty:!1,waterBonus:!1,bill:0,dishesOnTable:[]}})}saveKey(){return w+I()}save(){try{localStorage.setItem(this.saveKey(),JSON.stringify(this.state))}catch{}}loadSave(){try{const s=JSON.parse(localStorage.getItem(this.saveKey())||"null");if(!s||typeof s!="object")return;this.state={...this.defaultState(),...s,upgrades:{...this.defaultState().upgrades,...s.upgrades||{}},staff:{...this.defaultState().staff,...s.staff||{}},inventory:{...s.inventory||this.defaultState().inventory},dayStats:{revenue:0,served:0,hotGain:0,incidentsFixed:0,dishesWashed:0,newReviews:[]},isOpen:!1,minutes:9*60},(!Array.isArray(this.state.unlockedTables)||!this.state.unlockedTables.length)&&(this.state.unlockedTables=["TBL_01","TBL_02","TBL_03","TBL_04"]),(!Array.isArray(this.state.activeDishes)||!this.state.activeDishes.length)&&(this.state.activeDishes=["DISH_01","DISH_02"])}catch{}}maxMenuSlots(){return x(3+Math.floor((this.state.level-1)/10),3,12)}expNeeded(s=this.state.level){return Math.round(120+(s-1)*85)}addExp(s){for(this.state.exp+=s;this.state.level<100&&this.state.exp>=this.expNeeded(this.state.level);)this.state.exp-=this.expNeeded(this.state.level),this.state.level+=1,this.sfx.coin(),this.toast(`🎉 Chúc mừng lên cấp Lv.${this.state.level}! Số ô thực đơn: ${this.maxMenuSlots()} món.`)}hotTierObj(){const s=this.data.hotTiers||[];let e=s[0]||{tier:0,label:"Bậc 0",threshold:0,totalBonus:0};for(const t of s)this.state.hotPoints>=t.threshold&&(e=t);return e}decorHotBonus(){const s=this.state.upgrades.UPG_DECOR||1;return[0,.05,.12,.2,.3][s-1]||0}storageCap(){const s=this.state.upgrades.UPG_STORAGE||1;return[120,220,360,550,800][s-1]||120}storageUsed(){return Object.values(this.state.inventory).reduce((s,e)=>s+(Number(e)||0),0)}stoveCount(){return this.state.upgrades.UPG_STOVE||1}cookSpeedMult(){const s=this.state.staff.STAFF_CHEF||{speedLv:1};return 1-([0,.08,.16,.24,.32][(s.speedLv||1)-1]||0)}eatSpeedMult(){const s=this.state.upgrades.UPG_TBL_QUAL||1;return[1,1.1,1.15,1.2,1.25][s-1]||1}avgRating(){return this.state.ratingCount?x(this.state.ratingSum/this.state.ratingCount,1,5):5}formatClock(){const s=Math.floor(this.state.minutes),e=String(Math.floor(s/60)).padStart(2,"0"),t=String(s%60).padStart(2,"0");return`${e}:${t}`}isHired(s){return!!(this.state.staff[s]&&this.state.staff[s].hired)}bindEvents(){const s=e=>document.getElementById(e);s("btn-rs-start").onclick=()=>{document.body.classList.remove("on-title"),this.sfx.pop(),this.renderAll()},s("btn-rs-guide").onclick=()=>this.openGuideModal(),s("btn-rs-home").onclick=()=>{this.save(),document.body.classList.add("on-title"),this.updateTitleProgress()},s("btn-rs-money").onclick=()=>this.openPanel("shop"),s("btn-rs-level").onclick=()=>this.openPanel("tasks"),s("btn-rs-reviews").onclick=()=>this.openReviewsModal(),s("btn-rs-hot").onclick=()=>this.openHotModal(),s("btn-rs-toggle").onclick=()=>this.toggleOpenClose(),s("btn-rs-pinyin").onclick=e=>{this.showPinyin=!this.showPinyin,e.currentTarget.classList.toggle("off",!this.showPinyin),this.toast(this.showPinyin?"Đã BẬT hiển thị Pinyin":"Đã TẮT Pinyin (Luyện đọc chữ Hán)")},s("btn-rs-sound").onclick=e=>{this.sfx.enabled=!this.sfx.enabled,e.currentTarget.classList.toggle("off",!this.sfx.enabled),e.currentTarget.innerHTML=this.sfx.enabled?'<i class="fa-solid fa-volume-high"></i>':'<i class="fa-solid fa-volume-xmark"></i>'},s("ob-left").onclick=()=>s("ob-list").scrollBy({left:-220,behavior:"smooth"}),s("ob-right").onclick=()=>s("ob-list").scrollBy({left:220,behavior:"smooth"}),s("hs-dishwash").onclick=()=>this.washDishesManual(),s("hs-delivery").onclick=()=>this.receiveDelivery(),s("rs-view-tabs").addEventListener("click",e=>{const t=e.target.closest("[data-view]");if(!t)return;this.view=t.dataset.view,document.querySelectorAll(".rs-vtab").forEach(n=>n.classList.toggle("active",n===t));const a=s("rs-stage");a.className=`rs-stage view-${this.view}`}),s("rs-dock").addEventListener("click",e=>{const t=e.target.closest("[data-panel]");t&&this.openPanel(t.dataset.panel)}),s("rs-modal-close").onclick=()=>this.closeModal(),s("rs-modal").addEventListener("click",e=>{e.target===s("rs-modal")&&this.closeModal()})}updateTitleProgress(){const s=document.getElementById("rs-title-progress");this.state.day>1||this.state.money!==1200?(s.textContent=`📅 Ngày ${this.state.day} · Lv.${this.state.level} · ¥${v(this.state.money)} · ★${this.avgRating().toFixed(1)}`,document.getElementById("rs-start-vi").textContent="Tiếp tục quản lý"):s.textContent=""}toggleOpenClose(){if(this.state.isOpen)this.endDay();else{if(!this.state.activeDishes.length)return this.sfx.warn(),this.toast("Chưa chọn món trong Thực đơn! Mở Thực đơn (菜单) chọn ít nhất 1 món.",!0),this.openPanel("menu");this.state.isOpen=!0,this.state.minutes=9*60,this.state.dayStats={revenue:0,served:0,hotGain:0,incidentsFixed:0,dishesWashed:0,newReviews:[]},this.spawnTimer=1.5,this.sfx.ding(),this.toast("🏮 欢迎光临! Nhà hàng đã mở cửa đón khách!"),g("欢迎光临！",this.sfx.enabled),this.renderHUD()}}endDay(){this.state.isOpen=!1;let s=0;this.data.staff.forEach(n=>{!n.isMain&&this.isHired(n.id)&&(s+=n.dailyWage)}),this.state.money=Math.max(0,this.state.money-s);const e={...this.state.dayStats};this.groups=[],this.orders=[],this.incidents=[],this.dirtyStack=0,this.initTableRuntime();const t=this.state.day;this.state.day+=1,this.state.minutes=9*60,this.save(),this.renderAll();const a=e.newReviews.slice(0,4).map(n=>`
      <div class="rs-review-item">
        <div class="rs-rev-stars">${"★".repeat(n.stars)}${"☆".repeat(5-n.stars)}</div>
        <div class="rs-dlg-zh" style="font-size:0.95rem">${d(n.zh)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(n.pinyin)}</div>`:""}
        <div class="rs-dlg-vi" style="font-size:0.8rem">${d(n.vi)}</div>
      </div>`).join("")||'<p class="rs-card-meta">Hôm nay chưa có đánh giá mới.</p>';this.openModal(`🌙 Tổng kết Ngày ${t} · 日结`,`
      <div class="rs-grid" style="margin-bottom:12px">
        <div class="rs-card"><div class="rs-card-meta">Doanh thu</div><div class="rs-card-title" style="color:#15803d;font-size:1.15rem">+¥${v(e.revenue)}</div></div>
        <div class="rs-card"><div class="rs-card-meta">Lương nhân viên</div><div class="rs-card-title" style="color:#dc2626;font-size:1.15rem">-¥${v(s)}</div></div>
        <div class="rs-card"><div class="rs-card-meta">Bàn đã phục vụ</div><div class="rs-card-title">${e.served} bàn</div></div>
        <div class="rs-card"><div class="rs-card-meta">Độ Hot hôm nay</div><div class="rs-card-title" style="color:#e11d48">${e.hotGain>=0?"+":""}${e.hotGain} 🔥</div></div>
      </div>
      <h4 style="margin:6px 0">⭐ Đánh giá mới từ khách hôm nay</h4>
      ${a}
      <div style="text-align:center;margin-top:12px">
        <button type="button" class="rs-btn green" id="btn-next-day" style="padding:10px 24px;font-size:0.92rem">☀️ Sang Ngày ${this.state.day}</button>
      </div>
    `),document.getElementById("btn-next-day").onclick=()=>this.closeModal()}tick(s){if(this.pendingDelivery&&!this.pendingDelivery.ready&&(this.pendingDelivery.arriveIn-=s,this.pendingDelivery.arriveIn<=0&&(this.pendingDelivery.ready=!0,this.sfx.ding(),this.toast("📦 Xe hàng đã tới cổng! Bấm biểu tượng 📦 Nhận hàng để nhập kho."),this.renderHotspots())),!this.state.isOpen)return;if(this.state.minutes+=s*3.5,this.state.minutes>=22*60){this.endDay();return}if(this.spawnTimer-=s,this.spawnTimer<=0&&this.groups.length<3){this.spawnGroup();const n=(this.hotTierObj().totalBonus||0)/100,i=Math.max(5,11-this.state.unlockedTables.length*.25);this.spawnTimer=i/(1+n)}const e=this.stoveCount();let t=0;this.orders.forEach(n=>{n.status!=="ready"&&n.items.forEach(i=>{i.done||i.cooking&&(t+=1,i.elapsed+=s,i.elapsed>=i.duration&&(i.elapsed=i.duration,i.done=!0,i.cooking=!1,t-=1))})}),this.orders.forEach(n=>{n.status!=="ready"&&(n.items.forEach(i=>{!i.done&&!i.cooking&&t<e&&(i.cooking=!0,t+=1)}),n.items.every(i=>i.done)?n.status!=="ready"&&(n.status="ready",this.sfx.ding()):n.items.some(i=>i.cooking||i.done)&&(n.status="cooking"))}),Object.entries(this.tableRT).forEach(([n,i])=>{i.state==="Table_WaitingFood"?i.waitSec+=s:i.state==="Table_Dining"&&(i.eatSec+=s*this.eatSpeedMult(),!i.thirsty&&!i.waterBonus&&i.eatSec>i.eatTotal*.35&&i.eatSec<i.eatTotal*.7&&Math.random()<s*.14&&(i.thirsty=!0),i.eatSec>=i.eatTotal&&(i.thirsty=!1,i.state="Table_Payment",this.sfx.pop()))}),Object.values(this.tableRT).filter(n=>n.state==="Table_Dining").length>0&&this.incidents.length<2&&(this.incidentTimer-=s,this.incidentTimer<=0&&(this.spawnIncident(),this.incidentTimer=18+Math.random()*14)),this.staffTimer+=s,this.staffTimer>=1.6&&(this.staffTimer=0,this.runStaffAutomation()),this._uiAcc=(this._uiAcc||0)+s,this._uiAcc>=.25&&(this._uiAcc=0,this.renderHUD(),this.renderOrderBar(),this.renderTables(),this.renderEntrance(),this.renderIncidents(),this.renderHotspots())}runStaffAutomation(){if(this.isHired("STAFF_WAITER")){const s=this.orders.find(t=>t.status==="ready");if(s){this.serveOrder(s.id,!0);return}const e=Object.keys(this.tableRT).find(t=>this.tableRT[t].thirsty);if(e){this.pourWater(e,!0);return}}if(this.isHired("STAFF_CASHIER")){const s=Object.keys(this.tableRT).find(e=>this.tableRT[e].state==="Table_Payment");if(s){this.completePayment(s,!0);return}}if(this.isHired("STAFF_CLEANER")){if(this.incidents.length){this.fixIncident(this.incidents[0].id,!0);return}const s=Object.keys(this.tableRT).find(e=>this.tableRT[e].state==="Table_Cleaning");if(s){this.cleanTable(s,!0);return}}this.isHired("STAFF_DISH")&&this.dirtyStack>0&&(this.dirtyStack=Math.max(0,this.dirtyStack-2),this.state.dayStats.dishesWashed+=1)}spawnGroup(){const s=this.state.unlockedTables.map(n=>{var i;return((i=this.tblMap[n])==null?void 0:i.seats)||2}),e=Math.max(2,...s),t=x(1+Math.floor(Math.random()*Math.min(e,6)),1,e),a=Array.from({length:Math.min(t,3)},()=>f(E)).join("");this.groups.push({id:`GRP_${this.nextId++}`,size:t,faces:a,waiting:!1}),this.sfx.pop(),this.renderEntrance()}openGroupModal(s){const e=this.groups.find(r=>r.id===s);if(!e)return;const t=this.findAvailableTable(e.size),a=this.data.dialogues[0]||{zh:"欢迎光临！请问一共几位？",pinyin:"Huānyíng guānglín! Qǐngwèn yīgòng jǐ wèi?",vi:"Hoan nghênh quý khách! Xin hỏi đi tất cả mấy người ạ?"},n=`你好，我们一共${e.size}位。`,i=`Nǐ hǎo, wǒmen yīgòng ${e.size} wèi.`;g(n,this.sfx.enabled),this.openModal(`👥 Đón nhóm khách (${e.size} người)`,`
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${d(a.zh)}">🔊</button>
        <div class="rs-card-meta">👨‍🍳 Quản lý:</div>
        <div class="rs-dlg-zh">${d(a.zh)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(a.pinyin)}</div>`:""}
        <div class="rs-dlg-vi">${d(a.vi)}</div>
      </div>
      <div class="rs-dlg-box" style="background:#fffbeb">
        <button type="button" class="rs-say-btn" data-say="${d(n)}">🔊</button>
        <div class="rs-card-meta">${e.faces} Khách (${e.size} người):</div>
        <div class="rs-dlg-zh">${d(n)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(i)}</div>`:""}
        <div class="rs-dlg-vi">Chào bạn, chúng tôi đi tất cả ${e.size} người.</div>
      </div>
      <p class="rs-card-meta" style="margin:6px 0 12px">
        ${t?`✅ Có bàn trống phù hợp: <b>${d(t.label)}</b> (${t.seats} chỗ · ${d(t.zoneLabel)}).`:`⚠️ Hiện chưa có bàn trống ≥ ${e.size} chỗ. Hãy bấm <b>Yêu cầu đợi</b> (khách đợi ngoài cửa không bị trừ điểm!).`}
      </p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        <button type="button" class="rs-btn green" id="btn-grp-seat" ${t?"":"disabled"} style="padding:10px 18px;font-size:0.9rem">
          ✅ 确认安排 · Xác nhận dẫn bàn
        </button>
        <button type="button" class="rs-btn blue" id="btn-grp-wait" style="padding:10px 18px;font-size:0.9rem">
          ⏳ 请稍等 · Yêu cầu đợi một chút
        </button>
      </div>
    `),this.bindSayButtons(),document.getElementById("btn-grp-seat").onclick=()=>{t&&(this.seatGroup(e.id,t.id),this.closeModal())},document.getElementById("btn-grp-wait").onclick=()=>{e.waiting=!0,g("请稍等一下！",this.sfx.enabled),this.toast(`⏳ Nhóm ${e.size} khách đang vui vẻ đứng đợi ở cổng (không giới hạn thời gian).`),this.closeModal(),this.renderEntrance()}}findAvailableTable(s){return this.state.unlockedTables.map(t=>this.tblMap[t]).filter(t=>t&&this.tableRT[t.id].state==="Table_Available"&&t.seats>=s).sort((t,a)=>t.seats-a.seats)[0]||null}seatGroup(s,e){const t=this.groups.findIndex(i=>i.id===s);if(t<0)return;const a=this.groups.splice(t,1)[0],n=this.tableRT[e];n.state="Table_Occupied",n.group=a,n.waitSec=0,n.eatSec=0,n.thirsty=!1,n.waterBonus=!1,n.dishesOnTable=[],this.sfx.pop(),g("这边请！",this.sfx.enabled),this.floatFx(e,`👥 ${a.size}位入座`),this.renderEntrance(),this.renderTables()}openOrderModal(s){const e=this.tblMap[s],t=this.tableRT[s];if(!t||t.state!=="Table_Occupied")return;const a=this.state.activeDishes.map(l=>this.recMap[l]).filter(Boolean);if(!a.length)return this.toast("Thực đơn chưa có món nào!",!0);const n=x(Math.min(t.group.size,3),1,3),i=[];for(let l=0;l<n;l++){const p=f(a),y=Math.random()<.35&&p.removeOpts.length?f(p.removeOpts):"";i.push({rec:p,note:y})}const r=this.data.ingredients.filter(l=>l.isDrink&&l.unlockLv<=this.state.level&&(this.state.inventory[l.id]||0)>0),o=r.length&&Math.random()<.65?f(r):null,c={};i.forEach(({rec:l})=>{l.ingredients.forEach(p=>{c[p.id]=(c[p.id]||0)+p.qty})}),o&&(c[o.id]=(c[o.id]||0)+1);const u=Object.entries(c).filter(([l,p])=>(this.state.inventory[l]||0)<p),b=`服务员，我们要${i.map(l=>l.rec.zh).join("、")}${o?`，再来一杯${o.zh}`:""}！`,T=`Fúwùyuán, wǒmen yào ${i.map(l=>l.rec.pinyin).join(", ")}${o?`, zài lái yī bēi ${o.pinyin}`:""}!`;g(b,this.sfx.enabled);const m=i.reduce((l,p)=>l+p.rec.price,0)+(o?o.sell:0);this.openModal(`📝 Ghi Order · ${d(e.label)}`,`
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${d(b)}">🔊</button>
        <div class="rs-card-meta">${t.group.faces} Khách gọi món:</div>
        <div class="rs-dlg-zh">${d(b)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(T)}</div>`:""}
        <div class="rs-dlg-vi">Phục vụ ơi, cho chúng tôi ${i.map(l=>l.rec.vi+(l.note?` (${l.note})`:"")).join(", ")}${o?` + 1 ${o.vi}`:""}!</div>
      </div>
      <div class="rs-grid" style="margin-bottom:10px">
        ${i.map(l=>`
          <div class="rs-card">
            <div class="rs-card-top"><span class="rs-card-ico">${l.rec.icon}</span><div><div class="rs-card-title">${d(l.rec.vi)}</div><div class="rs-card-zh">${d(l.rec.zh)}</div></div></div>
            <div class="rs-card-meta">Giá: ¥${l.rec.price} · Nấu ${l.rec.cookTime}s ${l.note?`<br>📌 ${d(l.note)}`:""}</div>
          </div>`).join("")}
        ${o?`
          <div class="rs-card">
            <div class="rs-card-top"><span class="rs-card-ico">${o.icon}</span><div><div class="rs-card-title">${d(o.vi)}</div><div class="rs-card-zh">${d(o.zh)}</div></div></div>
            <div class="rs-card-meta">Đồ uống · Giá: ¥${o.sell}</div>
          </div>`:""}
      </div>
      ${u.length?`
        <div class="rs-dlg-box" style="background:#fef2f2;border-color:#fca5a5">
          <b>⚠️ Thiếu nguyên liệu trong kho:</b>
          ${u.map(([l,p])=>{var y;return`${((y=this.ingMap[l])==null?void 0:y.vi)||l} (cần ${p}, còn ${this.state.inventory[l]||0})`}).join(", ")}
        </div>`:""}
      <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap">
        <b>Tổng đơn: ¥${m}</b>
        <button type="button" class="rs-btn green" id="btn-ord-confirm" ${u.length?"disabled":""} style="padding:10px 20px">🍳 下单 · Chuyển bếp nấu</button>
        ${u.length?'<button type="button" class="rs-btn" id="btn-ord-shop">🏪 Mua nguyên liệu ngay</button>':""}
      </div>
    `),this.bindSayButtons();const k=document.getElementById("btn-ord-shop");k&&(k.onclick=()=>this.openPanel("shop")),document.getElementById("btn-ord-confirm").onclick=()=>{if(u.length)return;Object.entries(c).forEach(([$,M])=>{this.state.inventory[$]=Math.max(0,(this.state.inventory[$]||0)-M)});const l=this.cookSpeedMult(),p=i.map($=>({icon:$.rec.icon,name:$.rec.vi,duration:Math.max(2.5,$.rec.cookTime*l),elapsed:0,cooking:!1,done:!1}));o&&p.push({icon:o.icon,name:o.vi,duration:1.5,elapsed:1.5,cooking:!1,done:!0});const y=`ORD_${this.nextId++}`;this.orders.push({id:y,tableId:s,tableNum:e.num,items:p,bill:m,status:"queued"}),t.state="Table_WaitingFood",t.orderId=y,t.bill=m,t.waitSec=0,t.maxWait=45+p.length*8,this.sfx.pop(),this.closeModal(),this.renderOrderBar(),this.renderTables()}}serveOrder(s,e=!1){const t=this.orders.findIndex(i=>i.id===s);if(t<0)return;const a=this.orders[t];if(a.status!=="ready"){e||this.toast("🍳 Bếp đang chế biến món cho Bàn "+a.tableNum+"...");return}this.orders.splice(t,1);const n=this.tableRT[a.tableId];n.state="Table_Dining",n.eatSec=0,n.eatTotal=13+a.items.length*2,n.dishesOnTable=a.items.map(i=>i.icon),e||(this.sfx.ding(),g("您的菜齐了，请慢用！",this.sfx.enabled)),this.floatFx(a.tableId,"🍽️ 上菜!"),this.renderOrderBar(),this.renderTables()}openWaterModal(s){const e=this.tblMap[s],t="服务员，麻烦倒点儿水！",a="Fúwùyuán, máfan dào diǎnr shuǐ!";g(t,this.sfx.enabled),this.openModal(`💧 Khách xin nước · ${d(e.label)}`,`
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${d(t)}">🔊</button>
        <div class="rs-dlg-zh">${d(t)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(a)}</div>`:""}
        <div class="rs-dlg-vi">Phục vụ ơi, phiền rót giúp chút nước nhé!</div>
      </div>
      <div style="text-align:center">
        <button type="button" class="rs-btn blue" id="btn-pour-water" style="padding:10px 22px">💧 倒水 · Rót nước ngay (+15 Hot 🔥)</button>
      </div>
    `),this.bindSayButtons(),document.getElementById("btn-pour-water").onclick=()=>{this.pourWater(s,!1),this.closeModal()}}pourWater(s,e=!1){const t=this.tableRT[s];!t||!t.thirsty||(t.thirsty=!1,t.waterBonus=!0,this.addHot(15),this.state.dayStats.incidentsFixed+=1,e||this.sfx.ding(),this.floatFx(s,"💧 +15🔥"),this.renderTables())}spawnIncident(){const s=Math.random()<.5?"broken":"spill",t=f([{x:30,y:62},{x:46,y:66},{x:38,y:74},{x:74,y:48},{x:79,y:60}]);this.incidents.push({id:`INC_${this.nextId++}`,type:s,x:t.x,y:t.y}),this.sfx.warn(),this.renderIncidents()}openIncidentModal(s){const e=this.incidents.find(r=>r.id===s);if(!e)return;const t=e.type==="broken",a=t?"不好意思，杯子打碎了！":"地上洒了汤，小心滑倒！",n=t?"Bù hǎoyìsi, bēizi dǎsuì le!":"Dìshàng sǎ le tāng, xiǎoxīn huádǎo!",i=t?"Xin lỗi, ly bị làm vỡ rồi!":"Sàn nhà bị đổ canh, cẩn thận trơn trượt!";g(a,this.sfx.enabled),this.openModal(t?"💥 Sự cố bể ly / chén":"🧹 Sự cố sàn nhà bị bẩn",`
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${d(a)}">🔊</button>
        <div class="rs-dlg-zh">${d(a)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(n)}</div>`:""}
        <div class="rs-dlg-vi">${d(i)}</div>
      </div>
      <div style="text-align:center">
        <button type="button" class="rs-btn green" id="btn-fix-inc" style="padding:10px 22px">
          ${t?"🧹 Quét dọn mảnh vỡ (+10 EXP)":"🧽 Lau sạch sàn nhà (+10 EXP)"}
        </button>
      </div>
    `),this.bindSayButtons(),document.getElementById("btn-fix-inc").onclick=()=>{this.fixIncident(e.id,!1),this.closeModal()}}fixIncident(s,e=!1){const t=this.incidents.findIndex(a=>a.id===s);t<0||(this.incidents.splice(t,1),this.addExp(10),this.state.dayStats.incidentsFixed+=1,e||(this.sfx.ding(),this.toast("✨ Đã dọn dẹp sạch sẽ! Khách hàng rất hài lòng.")),this.renderIncidents())}openPaymentModal(s){const e=this.tblMap[s],t=this.tableRT[s];if(!t||t.state!=="Table_Payment")return;const a=t.bill||30,n=f(["cash","qr","card"]),i=n==="cash"?a<=50?50:a<=100?100:Math.ceil(a/50)*50:a,r=n==="cash"?i-a:a,o={cash:{zh:`你好，买单！我付现金，给你${i}块。`,pin:`Nǐ hǎo, mǎidān! Wǒ fù xiànjīn, gěi nǐ ${i} kuài.`,vi:`Chào bạn, tính tiền! Tôi trả tiền mặt, đưa bạn ¥${i}.`,prompt:`Nhập số tiền cần THỐI LẠI (¥${i} - ¥${a}):`},qr:{zh:"你好，买单！我可以扫码支付吗？",pin:"Nǐ hǎo, mǎidān! Wǒ kěyǐ sǎomǎ zhīfù ma?",vi:"Chào bạn, tính tiền! Tôi quét mã QR được không?",prompt:`Chọn QR & nhập đúng tổng hóa đơn (¥${a}) để tạo mã:`},card:{zh:"你好，买单！我想刷银行卡。",pin:"Nǐ hǎo, mǎidān! Wǒ xiǎng shuā yínhángkǎ.",vi:"Chào bạn, tính tiền! Tôi muốn quẹt thẻ ngân hàng.",prompt:`Chọn máy POS & nhập đúng tổng hóa đơn (¥${a}):`}}[n];g(o.zh,this.sfx.enabled),this.payState={tid:s,bill:a,method:n,selectedMethod:n,cashGiven:i,expected:r,input:""},this.openModal(`💰 Thanh toán · ${d(e.label)} (Hóa đơn ¥${a})`,`
      <div class="rs-dlg-box">
        <button type="button" class="rs-say-btn" data-say="${d(o.zh)}">🔊</button>
        <div class="rs-dlg-zh">${d(o.zh)}</div>
        ${this.showPinyin?`<div class="rs-dlg-pin">${d(o.pin)}</div>`:""}
        <div class="rs-dlg-vi">${d(o.vi)}</div>
      </div>
      <div class="rs-pay-methods" id="rs-pay-methods">
        <button type="button" class="rs-pm-btn ${n==="cash"?"active":""}" data-pm="cash">💵 现金<br><small>Tiền mặt</small></button>
        <button type="button" class="rs-pm-btn ${n==="qr"?"active":""}" data-pm="qr">📱 扫码支付<br><small>Quét mã QR</small></button>
        <button type="button" class="rs-pm-btn ${n==="card"?"active":""}" data-pm="card">💳 银行卡<br><small>Quẹt thẻ POS</small></button>
      </div>
      <p class="rs-card-meta" style="text-align:center;margin:0 0 6px"><b>${d(o.prompt)}</b></p>
      <div class="rs-pay-screen" id="rs-pay-screen">¥ 0</div>
      <div class="rs-numpad" id="rs-numpad">
        ${[1,2,3,4,5,6,7,8,9,"C",0,"⌫"].map(c=>`<button type="button" class="rs-num-key" data-nk="${c}">${c}</button>`).join("")}
      </div>
      <div style="text-align:center;margin-top:12px">
        <button type="button" class="rs-btn green" id="btn-pay-ok" style="padding:10px 28px;font-size:0.95rem">✅ 确认收款 · Xác nhận thanh toán</button>
      </div>
    `),this.bindSayButtons(),document.getElementById("rs-pay-methods").addEventListener("click",c=>{const u=c.target.closest("[data-pm]");u&&(this.payState.selectedMethod=u.dataset.pm,document.querySelectorAll(".rs-pm-btn").forEach(b=>b.classList.toggle("active",b===u)))}),document.getElementById("rs-numpad").addEventListener("click",c=>{const u=c.target.closest("[data-nk]");if(!u)return;const b=u.dataset.nk;b==="C"?this.payState.input="":b==="⌫"?this.payState.input=this.payState.input.slice(0,-1):this.payState.input.length<5&&(this.payState.input+=b),document.getElementById("rs-pay-screen").textContent=`¥ ${this.payState.input||"0"}`,this.sfx.pop()}),document.getElementById("btn-pay-ok").onclick=()=>{const c=this.payState;if(c.selectedMethod!==c.method)return this.sfx.warn(),this.toast("⚠️ Khách yêu cầu hình thức thanh toán khác! Hãy chọn đúng nút phía trên.",!0);if(Number(c.input||"0")!==c.expected)return this.sfx.warn(),this.toast(`⚠️ Sai số tiền! Hãy kiểm tra lại (${c.method==="cash"?`Tiền thối = ${c.cashGiven} - ${c.bill}`:`Tổng hóa đơn = ${c.bill}`}).`,!0);this.completePayment(c.tid,!1),this.closeModal()}}completePayment(s,e=!1){const t=this.tableRT[s];if(!t||t.state!=="Table_Payment")return;const a=(e?Math.round(t.bill*.1):0)+(this.state.upgrades.UPG_TBL_QUAL>=5?Math.round(t.bill*.1):0),n=t.bill+a;this.state.money+=n,this.state.dayStats.revenue+=n,this.state.dayStats.served+=1,this.addExp(24+t.group.size*5);const i=t.waitSec/Math.max(1,t.maxWait);let r=5;i>1.35?r=2:i>1?r=3:i>.72&&!t.waterBonus&&(r=4),this.incidents.length>=2&&(r=Math.max(1,r-1)),this.recordReview(r),t.state="Table_Cleaning",t.group=null,t.dishesOnTable=[],this.sfx.coin(),this.floatFx(s,`+¥${n} ${"★".repeat(r)}`),this.save(),this.renderHUD(),this.renderTables()}recordReview(s){this.state.ratingSum+=s,this.state.ratingCount+=1;const e={5:75,4:50,3:15,2:-15,1:-30}[s]||0,t=e>0?Math.round(e*(1+this.decorHotBonus())):e;this.addHot(t);const a=this.data.reviews.filter(r=>r.stars===s),i={...f(a)||{stars:s,zh:"菜很好吃！",pinyin:"Cài hěn hǎochī!",vi:"Món ăn rất ngon!",slang:""},day:this.state.day};this.state.reviews.unshift(i),this.state.reviews.length>60&&(this.state.reviews.length=60),this.state.dayStats.newReviews.unshift(i)}addHot(s){this.state.hotPoints=Math.max(0,this.state.hotPoints+s),this.state.dayStats.hotGain+=s}cleanTable(s,e=!1){const t=this.tableRT[s];!t||t.state!=="Table_Cleaning"||(t.state="Table_Available",this.dirtyStack+=1,this.addExp(8),e||this.sfx.pop(),this.floatFx(s,"✨ 已清理"),this.renderTables(),this.renderHotspots())}washDishesManual(){if(this.dirtyStack<=0)return this.toast("🧼 Khu rửa chén (洗碗区) đã sạch bong!");const s=this.dirtyStack;this.dirtyStack=0,this.state.dayStats.dishesWashed+=s,this.addExp(s*4),this.sfx.ding(),this.toast(`🧼 Đã rửa sạch ${s} chồng bát đĩa tại 洗碗区 (+${s*4} EXP)!`),this.renderHotspots()}receiveDelivery(){!this.pendingDelivery||!this.pendingDelivery.ready||(Object.entries(this.pendingDelivery.items).forEach(([s,e])=>{this.state.inventory[s]=(this.state.inventory[s]||0)+e}),this.pendingDelivery=null,this.sfx.coin(),this.toast("📦 Đã nhập toàn bộ hàng hóa vào kho (仓库)!"),this.save(),this.renderHotspots())}openPanel(s){if(this.sfx.pop(),s==="shop")return this.renderShopPanel();if(s==="warehouse")return this.renderWarehousePanel();if(s==="menu")return this.renderMenuPanel();if(s==="handbook")return this.renderHandbookPanel();if(s==="staff")return this.renderStaffPanel();if(s==="upgrade")return this.renderUpgradePanel();if(s==="tasks")return this.renderTasksPanel()}renderShopPanel(s="all"){const e=["all",...new Set(this.data.ingredients.map(i=>i.group))],t=s==="all"?this.data.ingredients:this.data.ingredients.filter(i=>i.group===s),a=this.storageCap()-this.storageUsed();this.openModal("🏪 Cửa hàng nguyên liệu · 商店",`
      <div class="rs-card-meta" style="margin-bottom:8px">
        💰 Tiền: <b>¥${v(this.state.money)}</b> · 📦 Sức chứa kho còn trống: <b>${a}</b> (${this.storageUsed()}/${this.storageCap()})
        ${this.pendingDelivery?` · 🚚 <b>${this.pendingDelivery.ready?"Hàng đã tới cổng!":`Đang giao (${Math.ceil(this.pendingDelivery.arriveIn)}s)...`}</b>`:""}
      </div>
      <div class="rs-tabs">
        ${e.map(i=>`<button type="button" class="rs-tab ${i===s?"active":""}" data-sf="${d(i)}">${i==="all"?"Tất cả (32)":d(i)}</button>`).join("")}
      </div>
      <div class="rs-grid">
        ${t.map(i=>{const r=this.state.level<i.unlockLv,o=this.state.inventory[i.id]||0;return`
            <div class="rs-card ${r?"locked":""}">
              <div class="rs-card-top">
                <span class="rs-card-ico">${i.icon}</span>
                <div>
                  <div class="rs-card-title">${d(i.vi)}</div>
                  <div class="rs-card-zh">${d(i.zh)}</div>
                  ${this.showPinyin?`<div class="rs-card-pin">${d(i.pinyin)}</div>`:""}
                </div>
              </div>
              <div class="rs-card-meta">Giá: <b>¥${i.cost}</b> · Tồn kho: <b>${o}</b></div>
              <div class="rs-card-btns">
                ${r?`<span class="rs-card-meta">🔒 Mở ở Lv.${i.unlockLv}</span>`:`
                  <button type="button" class="rs-btn" data-buy="${i.id}:1" ${this.state.money>=i.cost?"":"disabled"}>+1</button>
                  <button type="button" class="rs-btn" data-buy="${i.id}:5" ${this.state.money>=i.cost*5?"":"disabled"}>+5</button>
                  <button type="button" class="rs-btn green" data-buy="${i.id}:10" ${this.state.money>=i.cost*10?"":"disabled"}>+10</button>
                `}
              </div>
            </div>`}).join("")}
      </div>
    `);const n=document.getElementById("rs-modal-body");n.onclick=i=>{const r=i.target.closest("[data-sf]");if(r)return this.renderShopPanel(r.dataset.sf);const o=i.target.closest("[data-buy]");if(!o)return;const[c,u]=o.dataset.buy.split(":"),b=Number(u),T=this.ingMap[c],m=T.cost*b;if(this.state.money<m)return this.toast("Không đủ tiền!",!0);if(this.storageUsed()+b>this.storageCap())return this.toast("Kho đã đầy! Hãy nâng cấp Kho chứa (仓库).",!0);this.state.money-=m,this.pendingDelivery||(this.pendingDelivery={items:{},arriveIn:3.5,ready:!1}),this.pendingDelivery.items[c]=(this.pendingDelivery.items[c]||0)+b,this.pendingDelivery.ready=!1,this.pendingDelivery.arriveIn=Math.min(this.pendingDelivery.arriveIn,3.5),this.sfx.coin(),this.toast(`🚚 Đã đặt ${b} ${T.vi} (-¥${m}). Hàng sẽ tới cổng sau 3 giây!`),this.renderHUD(),this.renderShopPanel(s)}}renderWarehousePanel(){const s=this.storageUsed(),e=this.storageCap(),t=this.data.ingredients.filter(n=>(this.state.inventory[n.id]||0)>0||n.unlockLv<=this.state.level);this.openModal(`📦 Kho nguyên liệu · 仓库 (${s}/${e})`,`
      ${this.pendingDelivery?`
        <div class="rs-dlg-box" style="background:#f0fdf4;border-color:#4ade80;display:flex;justify-content:space-between;align-items:center;gap:10px">
          <div><b>🚚 Đơn hàng đang ở cổng</b><br><small>${Object.entries(this.pendingDelivery.items).map(([n,i])=>{var r;return`${(r=this.ingMap[n])==null?void 0:r.vi}: +${i}`}).join(", ")}</small></div>
          <button type="button" class="rs-btn green" id="btn-wh-recv" ${this.pendingDelivery.ready?"":"disabled"}>${this.pendingDelivery.ready?"📦 Nhập kho ngay":`Đang giao (${Math.ceil(this.pendingDelivery.arriveIn)}s)`}</button>
        </div>`:""}
      <div class="rs-grid">
        ${t.map(n=>{const i=this.state.inventory[n.id]||0,r=i<=4;return`
            <div class="rs-card" style="${r?"border-color:#f87171;background:#fef2f2":""}">
              <div class="rs-card-top"><span class="rs-card-ico">${n.icon}</span><div><div class="rs-card-title">${d(n.vi)}</div><div class="rs-card-zh">${d(n.zh)}</div></div></div>
              <div class="rs-card-meta">Tồn kho: <b style="color:${r?"#dc2626":"#15803d"}">${i} phần</b> ${r?"⚠️ Sắp hết":""}</div>
            </div>`}).join("")}
      </div>
    `);const a=document.getElementById("btn-wh-recv");a&&(a.onclick=()=>{this.receiveDelivery(),this.renderWarehousePanel()})}renderMenuPanel(){const s=this.maxMenuSlots();this.openModal(`🍽️ Thực đơn mở bán hôm nay · 菜单 (${this.state.activeDishes.length}/${s} món)`,`
      <p class="rs-card-meta" style="margin:0 0 10px">
        Quy tắc V4: Cấp hiện tại <b>Lv.${this.state.level}</b> cho phép mở bán tối đa <b>${s} món</b> cùng lúc (mỗi 10 cấp tăng +1 ô, tối đa 12 món ở Lv.91–100).
      </p>
      <div class="rs-grid">
        ${this.data.recipes.map(e=>{const t=this.state.level<e.unlockLv,a=this.state.activeDishes.includes(e.id);return`
            <div class="rs-card ${t?"locked":a?"active":""}">
              <div class="rs-card-top">
                <span class="rs-card-ico">${e.icon}</span>
                <div>
                  <div class="rs-card-title">${d(e.vi)}</div>
                  <div class="rs-card-zh">${d(e.zh)}</div>
                  ${this.showPinyin?`<div class="rs-card-pin">${d(e.pinyin)}</div>`:""}
                </div>
              </div>
              <div class="rs-card-meta">
                Bán: <b>¥${e.price}</b> (Vốn ¥${e.cost}) · ⏱️ ${e.cookTime}s<br>
                NL: ${e.ingredients.map(n=>`${n.name}×${n.qty}`).join(", ")}
              </div>
              <div class="rs-card-btns">
                ${t?`<span class="rs-card-meta">🔒 Mở ở Lv.${e.unlockLv}</span>`:`
                  <button type="button" class="rs-btn ${a?"ghost":"green"}" data-toggle-dish="${e.id}">
                    ${a?"✓ Đang mở bán (Bỏ chọn)":"+ Đưa vào thực đơn"}
                  </button>`}
              </div>
            </div>`}).join("")}
      </div>
    `),document.getElementById("rs-modal-body").onclick=e=>{const t=e.target.closest("[data-toggle-dish]");if(!t)return;const a=t.dataset.toggleDish,n=this.state.activeDishes.indexOf(a);if(n>=0){if(this.state.activeDishes.length<=1)return this.toast("Cần giữ ít nhất 1 món trong thực đơn!",!0);this.state.activeDishes.splice(n,1)}else{if(this.state.activeDishes.length>=s)return this.toast(`Đã đủ giới hạn ${s} món ở Lv.${this.state.level}!`,!0);this.state.activeDishes.push(a)}this.sfx.pop(),this.save(),this.renderMenuPanel()}}renderHandbookPanel(s="dialogues"){let e="";s==="dialogues"?e=this.data.dialogues.map(t=>`
        <div class="rs-dlg-box">
          <button type="button" class="rs-say-btn" data-say="${d(t.zh)}">🔊</button>
          <div class="rs-card-meta"><b>${d(t.situation)}</b> · ${d(t.role)}</div>
          <div class="rs-dlg-zh">${d(t.zh)}</div>
          <div class="rs-dlg-pin">${d(t.pinyin)}</div>
          <div class="rs-dlg-vi">${d(t.vi)}</div>
        </div>`).join(""):s==="recipes"?e=`<div class="rs-grid">${this.data.recipes.map(t=>`
        <div class="rs-card">
          <button type="button" class="rs-say-btn" data-say="${d(t.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
          <div class="rs-card-top"><span class="rs-card-ico">${t.icon}</span><div><div class="rs-card-title">${d(t.vi)}</div><div class="rs-card-zh">${d(t.zh)}</div><div class="rs-card-pin">${d(t.pinyin)}</div></div></div>
          <div class="rs-card-meta">Lv.${t.unlockLv} · ¥${t.price} · ${t.ingredients.map(a=>`${a.name}×${a.qty}`).join(", ")}</div>
        </div>`).join("")}</div>`:e=`<div class="rs-grid">${this.data.ingredients.map(t=>`
        <div class="rs-card">
          <button type="button" class="rs-say-btn" data-say="${d(t.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
          <div class="rs-card-top"><span class="rs-card-ico">${t.icon}</span><div><div class="rs-card-title">${d(t.vi)}</div><div class="rs-card-zh">${d(t.zh)}</div><div class="rs-card-pin">${d(t.pinyin)}</div></div></div>
        </div>`).join("")}</div>`,this.openModal("📖 Sổ tay tiếng Trung nhà hàng · 图鉴",`
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${s==="dialogues"?"active":""}" data-ht="dialogues">💬 Mẫu câu (14)</button>
        <button type="button" class="rs-tab ${s==="recipes"?"active":""}" data-ht="recipes">🍲 Công thức món (19)</button>
        <button type="button" class="rs-tab ${s==="ing"?"active":""}" data-ht="ing">🥬 Nguyên liệu (32)</button>
      </div>
      ${e}
    `),this.bindSayButtons(),document.getElementById("rs-modal-body").addEventListener("click",t=>{const a=t.target.closest("[data-ht]");a&&this.renderHandbookPanel(a.dataset.ht)})}renderStaffPanel(){this.openModal("👥 Quản lý nhân viên & Chủ quán · 员工",`
      <div class="rs-grid">
        ${this.data.staff.map(s=>{const e=this.state.staff[s.id]||{hired:!1,capLv:1,speedLv:1},t=this.state.level<s.unlockLv,a=s.capCosts[e.capLv-1],n=s.speedCosts[e.speedLv-1];return`
            <div class="rs-card ${t?"locked":e.hired?"active":""}">
              <div class="rs-card-title">${d(s.vi)}</div>
              <div class="rs-card-zh">${d(s.zh)}</div>
              <div class="rs-card-meta">
                ${s.isMain?"Chủ quán (Sẵn có)":`Phí thuê: ¥${v(s.hireCost)} · Lương: ¥${v(s.dailyWage)}/ngày`}<br>
                <b>Hiệu suất (Lv.${e.capLv}/5):</b> ${d(s.capDesc.split(`
`)[0])}<br>
                <b>Tốc độ (Lv.${e.speedLv}/5):</b> ${d(s.speedDesc.split(`
`)[0])}
              </div>
              <div class="rs-card-btns">
                ${t?`<span class="rs-card-meta">🔒 Mở ở Lv.${s.unlockLv}</span>`:e.hired?`
                  ${a?`<button type="button" class="rs-btn" data-upst="${s.id}:cap:${a}" ${this.state.money>=a?"":"disabled"}>⬆️ Hiệu suất ¥${v(a)}</button>`:'<span class="rs-card-meta">✅ Max hiệu suất</span>'}
                  ${n?`<button type="button" class="rs-btn blue" data-upst="${s.id}:speed:${n}" ${this.state.money>=n?"":"disabled"}>⚡ Tốc độ ¥${v(n)}</button>`:'<span class="rs-card-meta">✅ Max tốc độ</span>'}
                `:`
                  <button type="button" class="rs-btn green" data-hire="${s.id}" ${this.state.money>=s.hireCost?"":"disabled"}>Thuê (¥${v(s.hireCost)})</button>
                `}
              </div>
            </div>`}).join("")}
      </div>
    `),document.getElementById("rs-modal-body").onclick=s=>{const e=s.target.closest("[data-hire]");if(e){const a=this.data.staff.find(n=>n.id===e.dataset.hire);if(!a||this.state.money<a.hireCost)return;this.state.money-=a.hireCost,this.state.staff[a.id]={hired:!0,capLv:1,speedLv:1},this.sfx.coin(),this.toast(`🎉 Đã tuyển ${a.vi}! Nhân viên sẽ tự động hỗ trợ vận hành quán.`),this.save(),this.renderHUD(),this.renderStaffPanel();return}const t=s.target.closest("[data-upst]");if(t){const[a,n,i]=t.dataset.upst.split(":"),r=Number(i);if(this.state.money<r)return;this.state.money-=r;const o=this.state.staff[a];n==="cap"?o.capLv+=1:o.speedLv+=1,this.sfx.coin(),this.save(),this.renderHUD(),this.renderStaffPanel()}}}renderUpgradePanel(s="tables"){let e="";s==="tables"?e=`<div class="rs-grid">${this.data.tables.map(t=>{const a=this.state.unlockedTables.includes(t.id),n=this.state.level<t.unlockLv;return`
          <div class="rs-card ${a?"active":n?"locked":""}">
            <div class="rs-card-title">${d(t.label)}</div>
            <div class="rs-card-meta">${d(t.zoneLabel)} · ${t.seats} chỗ ngồi</div>
            <div class="rs-card-btns">
              ${a?'<span class="rs-card-meta" style="color:#15803d">✔ Đã mở khóa</span>':n?`<span class="rs-card-meta">🔒 Cần Lv.${t.unlockLv}</span>`:`<button type="button" class="rs-btn green" data-buytbl="${t.id}" ${this.state.money>=t.price?"":"disabled"}>Mua bàn ¥${v(t.price)}</button>`}
            </div>
          </div>`}).join("")}</div>`:e=`<div class="rs-grid">${this.data.upgrades.map(t=>{const a=this.state.upgrades[t.id]||1,n=t.tiers[a-1],i=t.tiers[a],r=i&&this.state.level<i.unlockLv;return`
          <div class="rs-card">
            <div class="rs-card-title">${d(t.vi)}</div>
            <div class="rs-card-zh">${d(t.zh)}</div>
            <div class="rs-card-meta">Hiện tại (Cấp ${a}/5): ${d((n==null?void 0:n.desc)||"")}</div>
            ${i?`<div class="rs-card-meta">Cấp ${a+1}: <b>${d(i.desc)}</b></div>`:""}
            <div class="rs-card-btns">
              ${i?r?`<span class="rs-card-meta">🔒 Mở ở Lv.${i.unlockLv}</span>`:`<button type="button" class="rs-btn" data-upfac="${t.id}" ${this.state.money>=i.cost?"":"disabled"}>Nâng cấp ¥${v(i.cost)}</button>`:'<span class="rs-card-meta" style="color:#15803d">✔ Đã đạt tối đa</span>'}
            </div>
          </div>`}).join("")}</div>`,this.openModal("⬆️ Nâng cấp nhà hàng · 升级",`
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${s==="tables"?"active":""}" data-ut="tables">🪑 Mở khóa Bàn ăn (${this.state.unlockedTables.length}/20)</button>
        <button type="button" class="rs-tab ${s==="facility"?"active":""}" data-ut="facility">🏗️ Cơ sở vật chất (4 mục)</button>
      </div>
      ${e}
    `),document.getElementById("rs-modal-body").onclick=t=>{const a=t.target.closest("[data-ut]");if(a)return this.renderUpgradePanel(a.dataset.ut);const n=t.target.closest("[data-buytbl]");if(n){const r=this.tblMap[n.dataset.buytbl];if(!r||this.state.money<r.price)return;this.state.money-=r.price,this.state.unlockedTables.push(r.id),this.tableRT[r.id].state="Table_Available",this.sfx.coin(),this.toast(`🪑 Đã mở khóa ${r.label} (${r.zoneLabel})!`),this.save(),this.renderHUD(),this.renderTables(),this.renderUpgradePanel("tables");return}const i=t.target.closest("[data-upfac]");if(i){const r=this.data.upgrades.find(u=>u.id===i.dataset.upfac),o=this.state.upgrades[r.id]||1,c=r.tiers[o];if(!c||this.state.money<c.cost)return;this.state.money-=c.cost,this.state.upgrades[r.id]=o+1,this.sfx.coin(),this.toast(`⬆️ Đã nâng cấp ${r.vi} lên Cấp ${o+1}!`),this.save(),this.renderHUD(),this.renderUpgradePanel("facility")}}}renderTasksPanel(){const s=[{id:"t_serve3",title:"Phục vụ 3 bàn khách trong ngày",cur:this.state.dayStats.served,need:3,money:200,exp:60},{id:"t_inc1",title:"Xử lý 1 sự cố / rót nước cho khách",cur:this.state.dayStats.incidentsFixed,need:1,money:120,exp:40},{id:"t_wash2",title:"Rửa sạch 2 chồng bát đĩa tại 洗碗区",cur:this.state.dayStats.dishesWashed,need:2,money:100,exp:35},{id:"t_tbl5",title:"Mở rộng lên 5 bàn ăn trở lên",cur:this.state.unlockedTables.length,need:5,money:400,exp:100},{id:"t_hot1000",title:"Đạt 1,000 điểm Độ Hot (Bậc 1)",cur:this.state.hotPoints,need:1e3,money:600,exp:150}];this.openModal("📋 Nhiệm vụ nhà hàng · 任务",`
      <div class="rs-grid">
        ${s.map(e=>{const t=!!this.state.tasksDone[e.id],a=!t&&e.cur>=e.need;return`
            <div class="rs-card ${t?"active":""}">
              <div class="rs-card-title">${d(e.title)}</div>
              <div class="rs-card-meta">Tiến độ: <b>${Math.min(e.cur,e.need)}/${e.need}</b> · Thưởng: ¥${e.money} + ${e.exp} EXP</div>
              <div class="rs-card-btns">
                ${t?'<span class="rs-card-meta" style="color:#15803d">✔ Đã nhận thưởng</span>':a?`<button type="button" class="rs-btn green" data-claim="${e.id}:${e.money}:${e.exp}">🎁 Nhận thưởng</button>`:'<span class="rs-card-meta">Đang thực hiện...</span>'}
              </div>
            </div>`}).join("")}
      </div>
    `),document.getElementById("rs-modal-body").onclick=e=>{const t=e.target.closest("[data-claim]");if(!t)return;const[a,n,i]=t.dataset.claim.split(":");this.state.tasksDone[a]=!0,this.state.money+=Number(n),this.addExp(Number(i)),this.sfx.coin(),this.toast(`🎁 Đã nhận thưởng +¥${n} và +${i} EXP!`),this.save(),this.renderHUD(),this.renderTasksPanel()}}openReviewsModal(s=0,e="mine"){const t=e==="mine"&&this.state.reviews.length?this.state.reviews:this.data.reviews,a=s?t.filter(n=>n.stars===s):t;this.openModal(`⭐ Bảng đánh giá thực khách (★ ${this.avgRating().toFixed(1)})`,`
      <div class="rs-tabs">
        <button type="button" class="rs-tab ${e==="mine"?"active":""}" data-rm="mine">🏪 Đánh giá quán bạn (${this.state.reviews.length})</button>
        <button type="button" class="rs-tab ${e==="all300"?"active":""}" data-rm="all300">📚 Kho 300 mẫu Gen Z (1★–5★)</button>
      </div>
      <div class="rs-tabs">
        ${[0,5,4,3,2,1].map(n=>`<button type="button" class="rs-tab ${n===s?"active":""}" data-rs="${n}">${n===0?"Tất cả":`${n}★`}</button>`).join("")}
      </div>
      <div>
        ${a.slice(0,40).map(n=>`
          <div class="rs-review-item">
            <button type="button" class="rs-say-btn" data-say="${d(n.zh)}" style="width:28px;height:28px;font-size:0.75rem">🔊</button>
            <div class="rs-rev-stars">${"★".repeat(n.stars)}${"☆".repeat(5-n.stars)} ${n.day?`<small style="color:#7c5132">· Ngày ${n.day}</small>`:""}</div>
            <div class="rs-dlg-zh" style="font-size:1.02rem;margin-top:3px">${d(n.zh)}</div>
            ${this.showPinyin?`<div class="rs-dlg-pin">${d(n.pinyin)}</div>`:""}
            <div class="rs-dlg-vi" style="font-size:0.82rem">${d(n.vi)}</div>
            ${n.slang?`<div class="rs-rev-slang">🔥 Gen Z: ${d(n.slang)}</div>`:""}
          </div>`).join("")||'<p class="rs-card-meta">Chưa có đánh giá nào cho mức sao này.</p>'}
      </div>
    `),this.bindSayButtons(),document.getElementById("rs-modal-body").addEventListener("click",n=>{const i=n.target.closest("[data-rm]");if(i)return this.openReviewsModal(s,i.dataset.rm);const r=n.target.closest("[data-rs]");if(r)return this.openReviewsModal(Number(r.dataset.rs),e)})}openHotModal(){const s=this.hotTierObj();this.openModal(`🔥 Độ Hot Lũy Tiến 6 Bậc (${v(this.state.hotPoints)} điểm)`,`
      <p class="rs-card-meta" style="margin:0 0 10px">
        Bậc hiện tại: <b>${d(s.label)}</b> · Tần suất khách tăng: <b>+${s.totalBonus}%</b> (Trần tối đa +7.0%).
        <br>Đánh giá 5★ (+75), 4★ (+50), 3★ (+15), 2★ (-15), 1★ (-30). Thưởng trang trí hiện tại: <b>+${Math.round(this.decorHotBonus()*100)}%</b>.
      </p>
      <div class="rs-grid">
        ${this.data.hotTiers.map(e=>`
          <div class="rs-card ${e.tier===s.tier?"active":""}">
            <div class="rs-card-title">${d(e.label)}</div>
            <div class="rs-card-meta">Ngưỡng: <b>${v(e.threshold)} điểm</b><br>Tần suất khách: <b>+${e.totalBonus}%</b></div>
          </div>`).join("")}
      </div>
    `)}openGuideModal(){this.openModal("📖 Hướng dẫn Quản Lý Nhà Hàng (餐厅经理)",`
      <div class="rs-dlg-box">
        <b>Vòng lặp vận hành chuẩn V4:</b>
        <ol style="margin:6px 0 0;padding-left:18px;font-size:0.85rem;line-height:1.55">
          <li>Mua nguyên liệu tại <b>🏪 Cửa hàng</b> → Bấm <b>📦 Nhận hàng</b> ở cổng để nhập kho.</li>
          <li>Chọn món mở bán tại <b>🍽️ Thực đơn</b> (giới hạn theo mốc 10 cấp).</li>
          <li>Bấm <b>Mở cửa</b> ở góc trên phải để đón khách.</li>
          <li>Bấm bong bóng <b>👥 nhóm khách</b> ở cổng → chọn <b>Xác nhận dẫn bàn</b> hoặc <b>Yêu cầu đợi</b> (không giới hạn thời gian đợi).</li>
          <li>Bấm bong bóng <b>📝</b> trên bàn để ghi order tiếng Trung → bếp nấu hiển thị ngay trên <b>Thanh đơn hàng</b> → bấm <b>✅</b> để bưng món.</li>
          <li>Xử lý bong bóng sự cố tối giản: <b>💧 rót nước</b>, <b>💥 dọn mảnh vỡ</b>, <b>🧹 lau sàn</b>.</li>
          <li>Bấm bong bóng <b>💰</b> để thu ngân 3 hình thức (Tiền mặt / QR / Thẻ), thu dọn đĩa bẩn và rửa chén tại <b>洗碗区</b>!</li>
        </ol>
      </div>
    `)}renderAll(){this.renderHUD(),this.renderOrderBar(),this.renderTables(),this.renderEntrance(),this.renderIncidents(),this.renderHotspots()}renderHUD(){document.getElementById("hud-lv").textContent=`Lv.${this.state.level}`,document.getElementById("hud-money").textContent=v(this.state.money),document.getElementById("hud-rating").textContent=this.avgRating().toFixed(1),document.getElementById("hud-hot").textContent=v(this.state.hotPoints),document.getElementById("hud-day").textContent=`第${this.state.day}天`,document.getElementById("hud-time").textContent=this.formatClock();const s=document.getElementById("btn-rs-toggle");s.className=`rs-open-btn ${this.state.isOpen?"open":"closed"}`,document.getElementById("hud-open-zh").textContent=this.state.isOpen?"营业中":"准备中",document.getElementById("hud-open-vi").textContent=this.state.isOpen?"Kết thúc ngày":"Mở cửa";const e=this.state.activeDishes.some(t=>{const a=this.recMap[t];return a&&a.ingredients.some(n=>(this.state.inventory[n.id]||0)<n.qty*2)});document.getElementById("dot-warehouse").hidden=!e&&!(this.pendingDelivery&&this.pendingDelivery.ready)}renderOrderBar(){document.getElementById("ob-count").textContent=`(${this.orders.length})`;const s=document.getElementById("ob-list");if(!this.orders.length){s.innerHTML=`<div class="rs-ob-empty">${this.state.isOpen?"Đang chờ khách gọi món...":"Bấm <b>Mở cửa</b> ở góc trên phải để bắt đầu đón khách!"}</div>`;return}s.innerHTML=this.orders.map(e=>{const t=e.items.reduce((i,r)=>i+r.duration,0)||1,a=e.items.reduce((i,r)=>i+Math.min(r.elapsed,r.duration),0),n=Math.round(a/t*100);return`
        <div class="rs-ob-card ${e.status}" data-serve-ord="${e.id}">
          <div class="rs-ob-top">
            <span class="rs-ob-tbl">桌${e.tableNum}</span>
            <span class="rs-ob-icons">${e.items.map(i=>i.icon).join("")}</span>
          </div>
          ${e.status==="ready"?'<div class="rs-ob-ready-tag">✅ Sẵn sàng bưng!</div>':`<div class="rs-ob-bar"><i style="width:${n}%"></i></div>`}
        </div>`}).join(""),s.onclick=e=>{const t=e.target.closest("[data-serve-ord]");t&&this.serveOrder(t.dataset.serveOrd,!1)}}renderEntrance(){const s=document.getElementById("rs-entrance");s.innerHTML=this.groups.map(e=>`
      <button type="button" class="rs-group-chip ${e.waiting?"waiting":""}" data-gid="${e.id}">
        <span class="rs-group-bubble">${e.waiting?"⏳":"👥"} ${e.size}人</span>
        <span class="rs-group-avatars">${e.faces}</span>
      </button>`).join(""),s.onclick=e=>{const t=e.target.closest("[data-gid]");t&&this.openGroupModal(t.dataset.gid)}}renderTables(){const s=document.getElementById("rs-tables-layer");s.innerHTML=this.data.tables.map(e=>{const t=this.tableRT[e.id],a=t.state!=="Table_Locked",n=t.orderId?this.orders.find(o=>o.id===t.orderId):null;let i="";t.state==="Table_Occupied"?i='<span class="rs-bubble order" title="Ghi order">📝</span>':t.state==="Table_WaitingFood"&&n&&n.status==="ready"?i='<span class="rs-bubble serve" title="Bưng món">✅</span>':t.state==="Table_Dining"&&t.thirsty?i='<span class="rs-bubble water" title="Rót nước">💧</span>':t.state==="Table_Payment"?i='<span class="rs-bubble pay" title="Thanh toán">💰</span>':t.state==="Table_Cleaning"&&(i='<span class="rs-bubble clean" title="Thu dọn bàn">🍽️</span>');let r="";if(t.state==="Table_WaitingFood"){const o=x(1-t.waitSec/t.maxWait,0,1);r=`<div class="rs-tbl-prog"><i class="${o<.25?"bad":o<.55?"warn":""}" style="width:${Math.round(o*100)}%"></i></div>`}else if(t.state==="Table_Dining"){const o=x(t.eatSec/t.eatTotal,0,1);r=`<div class="rs-tbl-prog"><i style="width:${Math.round(o*100)}%;background:#38bdf8"></i></div>`}return`
        <div class="rs-tbl ${e.zone} ${a?"":"locked"}" style="left:${e.x}%;top:${e.y}%" data-tid="${e.id}" title="${d(e.label)} (${e.seats} chỗ)">
          ${i}
          <div class="rs-tbl-top">
            ${a?(t.group?`<span class="rs-tbl-guests">${t.group.faces}</span>`:"")+(t.dishesOnTable.length?`<span class="rs-tbl-dishes">${t.dishesOnTable.slice(0,2).join("")}</span>`:"")+(t.state==="Table_Cleaning"?"<span>🍽️</span>":""):"<span>🔒</span>"}
            <span class="rs-tbl-num">${e.num}</span>
          </div>
          ${r}
        </div>`}).join(""),s.onclick=e=>{const t=e.target.closest("[data-tid]");if(!t)return;const a=t.dataset.tid,n=this.tableRT[a];if(n.state==="Table_Locked")this.openPanel("upgrade");else if(n.state==="Table_Occupied")this.openOrderModal(a);else if(n.state==="Table_WaitingFood"){const i=this.orders.find(r=>r.id===n.orderId);i&&i.status==="ready"?this.serveOrder(i.id,!1):this.toast("🍳 Bếp đang chế biến món cho "+this.tblMap[a].label)}else n.state==="Table_Dining"&&n.thirsty?this.openWaterModal(a):n.state==="Table_Payment"?this.openPaymentModal(a):n.state==="Table_Cleaning"&&this.cleanTable(a,!1)}}renderIncidents(){const s=document.getElementById("rs-incidents-layer");s.innerHTML=this.incidents.map(e=>`
      <button type="button" class="rs-incident-pin" style="left:${e.x}%;top:${e.y}%" data-inc="${e.id}">
        <span class="rs-bubble incident" style="position:relative;top:0;left:0;transform:none">${e.type==="broken"?"💥":"🧹"}</span>
      </button>`).join(""),s.onclick=e=>{const t=e.target.closest("[data-inc]");t&&this.openIncidentModal(t.dataset.inc)}}renderHotspots(){const s=document.getElementById("dishwash-count");s.hidden=this.dirtyStack<=0,s.textContent=String(this.dirtyStack);const e=document.getElementById("hs-delivery");e.hidden=!this.pendingDelivery||!this.pendingDelivery.ready;const t=this.orders.some(a=>a.status==="cooking");document.getElementById("kitchen-fire").hidden=!t}floatFx(s,e){const t=this.tblMap[s];if(!t)return;const a=document.createElement("div");a.className="rs-float-fx",a.style.left=`${t.x}%`,a.style.top=`${t.y-5}%`,a.textContent=e,document.getElementById("rs-fx-layer").appendChild(a),setTimeout(()=>a.remove(),1350)}openModal(s,e){document.getElementById("rs-modal-title").innerHTML=s,document.getElementById("rs-modal-body").innerHTML=e,document.getElementById("rs-modal").hidden=!1}closeModal(){document.getElementById("rs-modal").hidden=!0,document.getElementById("rs-modal-body").onclick=null}bindSayButtons(){document.querySelectorAll("#rs-modal-body [data-say]").forEach(s=>{s.onclick=e=>{e.stopPropagation(),g(s.dataset.say,!0)}})}toast(s,e=!1){const t=document.getElementById("rs-toasts"),a=document.createElement("div");a.className=`rs-toast ${e?"warn":""}`,a.textContent=s,t.appendChild(a),setTimeout(()=>a.remove(),3e3)}}const _=new P;_.init().catch(h=>{console.error("Failed to init Restaurant Game:",h)});
