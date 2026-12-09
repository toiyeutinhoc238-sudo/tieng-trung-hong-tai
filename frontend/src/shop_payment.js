/**
 * THANH TOÁN dùng chung cho cả 8 quán + nhà hàng (thay cho hội thoại dài và lặp lại trước đây).
 *
 * Luồng 1 lần thanh toán, rất ngắn:
 *   1) Khách nói MỘT câu: "老板，结账。我刷卡。" (hoặc 转账 / 现金)
 *   2) BẠN chọn đúng hình thức khách vừa nói:  📱 Chuyển khoản · 💳 Quẹt thẻ · 💵 Tiền mặt
 *   3) rồi làm đúng việc của hình thức đó:
 *        • Chuyển khoản → đưa mã QR cho khách → bấm Quét
 *        • Quẹt thẻ     → nhập số tiền trên máy POS → bấm ✔
 *        • Tiền mặt     → khách đưa tiền, bạn lấy tiền thối trong ngăn kéo → bấm Thối tiền
 *   4) Khách cảm ơn, đơn hoàn tất.
 * Chọn sai / nhập sai / thối sai: đếm vào pay.wrong (trừ điểm như hội thoại cũ).
 */
import { pinyin } from 'pinyin-pro';
import { amountToZh } from './shop_dialogue.js';
import './shop_payment.css';

const py = (zh) => { try { return pinyin(zh, { toneType: 'symbol' }); } catch (e) { return ''; } };
const line = (who, zh, vi) => ({ who, zh, pin: py(zh), vi });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cents = (v) => Math.round(Number(v) * 100);
const num = (v) => String(Math.round(Number(v) * 100) / 100).replace('.', ',');
const pickOne = (arr, rand) => arr[Math.floor(rand() * arr.length)];

export const METHODS = {
  qr: { icon: '📱', vi: 'Chuyển khoản', zh: '转账', say: ['我转账吧。', '我扫码付款。'], sayVi: 'Tôi chuyển khoản (quét mã) nhé.' },
  card: { icon: '💳', vi: 'Quẹt thẻ', zh: '刷卡', say: ['我刷卡。', '我用银行卡付。'], sayVi: 'Tôi quẹt thẻ nhé.' },
  cash: { icon: '💵', vi: 'Tiền mặt', zh: '现金', say: ['我付现金。', '我给现金。'], sayVi: 'Tôi trả tiền mặt.' }
};
const OPEN = [
  ['老板，结账。', 'Chủ quán ơi, tính tiền.'],
  ['麻烦结一下账。', 'Phiền bạn tính tiền giúp.'],
  ['好了，我要买单。', 'Xong rồi, tôi muốn thanh toán.']
];
export const DRAWER = [100, 50, 20, 10, 5, 1, 0.5, 0.1];

// tiền khách đưa: thỉnh thoảng đúng số, còn lại là tờ tròn gần nhất bên trên hóa đơn
function pickTender(due, rand) {
  const dc = cents(due);
  if (rand() < 0.15) return due;
  const steps = [5, 10, 20, 50, 100, 200, 500, 1000].filter((s) => s * 100 > dc);
  const first = steps[0] || Math.ceil(due / 100) * 100;
  return rand() < 0.3 && steps[1] && steps[1] - due <= 100 ? steps[1] : first;
}

export function splitNotes(amount) {
  const out = [];
  let left = cents(amount);
  [10000, 5000, 2000, 1000, 500, 100, 50, 10].forEach((d) => { while (left >= d) { out.push(d / 100); left -= d; } });
  return out;
}

/**
 * order: { due, pay?: 'qr' | 'card' | 'cash' | (cũ) 'cash' / 'qr' }
 * Trả về trạng thái thanh toán; dùng payAct() để thao tác, renderPayChat()/renderPayActions() để vẽ.
 */
export function createPayment(order, rand = Math.random) {
  const due = Math.round(Number(order.due) * 100) / 100;
  let method = order.pay;
  // đơn cũ chỉ có 'cash' | 'qr': 'qr' được chia lại giữa quét mã và quẹt thẻ cho đa dạng
  if (method === 'qr') method = rand() < 0.5 ? 'qr' : 'card';
  else if (!METHODS[method]) { const r = rand(); method = r < 0.4 ? 'qr' : r < 0.7 ? 'card' : 'cash'; }
  const m = METHODS[method];
  const o = pickOne(OPEN, rand);
  const sayZh = pickOne(m.say, rand);
  const pay = {
    due, method, payMethod: null, stage: 'choose', wrong: 0, tried: {}, keys: '', tray: [],
    paid: method === 'cash' ? pickTender(due, rand) : due,
    finished: false,
    qrSeed: Math.floor(rand() * 9999),
    log: [line('cust', o[0] + sayZh, o[1] + ' ' + m.sayVi)]
  };
  pay.change = Math.round((pay.paid - due) * 100) / 100;
  return pay;
}

function finish(pay) {
  pay.log.push(line('me', '谢谢惠顾，欢迎下次再来！', 'Cảm ơn quý khách, hoan nghênh lần sau lại đến!'));
  pay.log.push(line('cust', '谢谢，再见！', 'Cảm ơn, tạm biệt!'));
  pay.stage = 'done';
  pay.finished = true;
}

/**
 * Người chơi thao tác. act:
 *   'method' (v = qr|card|cash) · 'qr-show' · 'qr-scan' · 'key' (v = 0-9 . back clear) · 'ok'
 *   'add' (v = mệnh giá) · 'remove' (v = chỉ số) · 'reset' · 'give'
 * Trả về { ok, ignored, why, spoken: [câu nên đọc], finished }
 */
export function payAct(pay, act, v) {
  if (!pay || pay.finished) return { ok: false, ignored: true };
  const stage = pay.stage;
  const bad = (why) => { pay.wrong += 1; return { ok: false, why }; };

  if (act === 'method') {
    if (stage !== 'choose' || !METHODS[v] || pay.tried[v]) return { ok: false, ignored: true };
    if (v !== pay.method) {
      pay.tried[v] = true;
      return bad(`Khách nói “${METHODS[pay.method].zh}” (${METHODS[pay.method].vi.toLowerCase()}), không phải ${METHODS[v].vi.toLowerCase()}. Đọc lại câu của khách nhé!`);
    }
    pay.payMethod = v;
    if (v === 'qr') { pay.stage = 'qr1'; return { ok: true, spoken: [] }; }
    if (v === 'card') { pay.stage = 'card'; return { ok: true, spoken: [] }; }
    pay.stage = 'cash';
    const hand = line('cust', `给你，${amountToZh(pay.paid)}。`, `Của bạn đây, ${num(pay.paid)} tệ.`);
    pay.log.push(hand);
    return { ok: true, spoken: [hand.zh] };
  }

  if (act === 'qr-show' && stage === 'qr1') {
    const a = line('me', '请扫这个二维码付款。', 'Mời quét mã QR này để thanh toán.');
    const b = line('cust', '好，我扫一下。', 'Được, để tôi quét.');
    pay.log.push(a, b);
    pay.stage = 'qr2';
    return { ok: true, spoken: [a.zh, b.zh] };
  }
  if (act === 'qr-scan' && stage === 'qr2') {
    pay.log.push(line('cust', '好了，转账成功了！', 'Xong rồi, chuyển khoản thành công!'));
    finish(pay);
    return { ok: true, spoken: ['转账成功了！', '谢谢惠顾，欢迎下次再来！'], finished: true };
  }

  if (stage === 'card' && act === 'key') {
    if (v === 'back') pay.keys = pay.keys.slice(0, -1);
    else if (v === 'clear') pay.keys = '';
    else if (v === '.') { if (!pay.keys.includes('.') && pay.keys) pay.keys += '.'; }
    else if (/^\d$/.test(v) && pay.keys.length < 7) pay.keys = pay.keys === '0' ? v : pay.keys + v;
    return { ok: true, silent: true, spoken: [] };
  }
  if (stage === 'card' && act === 'ok') {
    const typed = parseFloat(pay.keys);
    if (!pay.keys || Number.isNaN(typed)) return { ok: false, ignored: true };
    if (cents(typed) !== cents(pay.due)) {
      const shown = pay.keys;
      pay.keys = '';
      return bad(`Nhập ${shown} ¥ là sai — hóa đơn là ${num(pay.due)} ¥. Nhập lại nhé!`);
    }
    pay.log.push(line('me', `请刷卡，一共${amountToZh(pay.due)}。`, `Mời quẹt thẻ, tổng cộng ${num(pay.due)} tệ.`));
    pay.log.push(line('cust', '好了，刷卡成功！', 'Xong rồi, quẹt thẻ thành công!'));
    finish(pay);
    return { ok: true, spoken: ['刷卡成功！', '谢谢惠顾，欢迎下次再来！'], finished: true };
  }

  if (stage === 'cash') {
    if (act === 'add') { pay.tray.push(Number(v)); return { ok: true, silent: true, spoken: [] }; }
    if (act === 'remove') { pay.tray.splice(Number(v), 1); return { ok: true, silent: true, spoken: [] }; }
    if (act === 'reset') { pay.tray = []; return { ok: true, silent: true, spoken: [] }; }
    if (act === 'give') {
      const got = pay.tray.reduce((s, x) => s + cents(x), 0);
      const need = cents(pay.change);
      if (Math.round(got / 10) !== Math.round(need / 10)) {
        const diff = (got - need) / 100;
        pay.tray = [];
        return bad(diff > 0 ? `Thối THỪA ${num(diff)} ¥ rồi! Tính lại: ${num(pay.paid)} − ${num(pay.due)}.` : `Thối THIẾU ${num(-diff)} ¥ rồi! Tính lại: ${num(pay.paid)} − ${num(pay.due)}.`);
      }
      pay.log.push(need > 0
        ? line('me', `收您${amountToZh(pay.paid)}，找您${amountToZh(pay.change)}。`, `Nhận ${num(pay.paid)} tệ, thối lại ${num(pay.change)} tệ.`)
        : line('me', `收您${amountToZh(pay.paid)}，正好。`, `Nhận ${num(pay.paid)} tệ, vừa đủ.`));
      finish(pay);
      return { ok: true, spoken: [need > 0 ? `找您${amountToZh(pay.change)}。` : '正好，谢谢！', '谢谢惠顾，欢迎下次再来！'], finished: true };
    }
  }
  return { ok: false, ignored: true };
}

// --------------------------------------------------------------------------- vẽ
function bubble(m, opts) {
  return `<div class="pf-bub ${m.who === 'me' ? 'me' : 'cust'}"><b class="zh">${esc(m.zh)}</b>${opts.showPinyin !== false ? `<small class="pin">${esc(m.pin)}</small>` : ''}${opts.showVi !== false ? `<small class="vi">${esc(m.vi)}</small>` : ''}</div>`;
}

// khung chat: chỉ giữ 2 câu gần nhất để không rối
export function renderPayChat(pay, opts = {}) {
  return pay.log.slice(-2).map((m) => bubble(m, opts)).join('');
}

// mã QR giả (đủ giống để nhận ra), cố định theo seed
export function qrSvg(seed, px = 150) {
  const n = 21;
  let s = (seed * 9301 + 49297) % 233280;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  const finderOn = (x, y) => {
    const fx = x >= n - 7 ? x - (n - 7) : x;
    const fy = y >= n - 7 ? y - (n - 7) : y;
    return fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4);
  };
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const on = finder(x, y) ? finderOn(x, y) : rnd() < 0.48;
    if (on) cells += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
  }
  return `<svg class="pf-qr" viewBox="-1 -1 ${n + 2} ${n + 2}" width="${px}" height="${px}" aria-label="Mã QR"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><g fill="#1b1b1b">${cells}</g></svg>`;
}

const noteCls = (v) => (v >= 1 ? `pf-note n${String(v).replace('.', '_')}` : `pf-coin c${v === 0.5 ? '5' : '1'}`);
const tokenLabel = (v) => (v >= 1 ? `<b>${v}</b><i class="zh">元</i>` : `<b>${v === 0.5 ? 5 : 1}</b><i class="zh">角</i>`);

export function renderPayActions(pay, opts = {}) {
  const dueLine = `<div class="pf-due"><span>账单 Hóa đơn</span><b>${num(pay.due)} ¥</b><small class="zh">${esc(amountToZh(pay.due))}</small></div>`;
  const stage = pay.stage;
  if (stage === 'choose') {
    return `${dueLine}<div class="pf-topic">Khách muốn trả bằng cách nào? Chọn đúng:</div><div class="pf-methods">`
      + ['qr', 'card', 'cash'].map((k) => {
        const m = METHODS[k];
        const tried = pay.tried[k];
        return `<button type="button" class="pf-method ${tried ? 'wrong' : ''}" data-pf="method" data-v="${k}" ${tried ? 'disabled' : ''}><span class="ic">${m.icon}</span><b>${m.vi}</b><small class="zh">${m.zh}</small>${opts.showPinyin !== false ? `<small class="pin">${esc(py(m.zh))}</small>` : ''}</button>`;
      }).join('') + '</div>';
  }
  if (stage === 'qr1') {
    return `${dueLine}<div class="pf-step"><div class="pf-qrbox">${qrSvg(pay.qrSeed, 132)}<small>Mã QR của quán · 二维码</small></div><button type="button" class="pf-big" data-pf="qr-show"><span>📲</span> Đưa mã QR cho khách</button></div>`;
  }
  if (stage === 'qr2') {
    return `${dueLine}<div class="pf-step"><div class="pf-phone"><div class="pf-phone-scr"><div class="pf-scan-line"></div>${qrSvg(pay.qrSeed, 96)}</div><small>Khách đang quét mã…</small></div><button type="button" class="pf-big go" data-pf="qr-scan"><span>📷</span> Quét · Xác nhận đã nhận tiền <b class="zh">扫码</b></button></div>`;
  }
  if (stage === 'card') {
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'back'];
    return `${dueLine}<div class="pf-pos"><div class="pf-pos-scr"><small>Nhập số tiền cần quẹt · 请输入金额</small><b>${pay.keys ? esc(pay.keys.replace('.', ',')) : '0'}<i> ¥</i></b></div>`
      + `<div class="pf-keys">${keys.map((k) => `<button type="button" data-pf="key" data-v="${k}">${k === 'back' ? '⌫' : k === '.' ? ',' : k}</button>`).join('')}</div>`
      + `<div class="pf-pos-row"><button type="button" class="pf-small" data-pf="key" data-v="clear">Xóa</button><button type="button" class="pf-big go" data-pf="ok" ${pay.keys ? '' : 'disabled'}>✔ Xác nhận &amp; quẹt thẻ</button></div></div>`;
  }
  if (stage === 'cash') {
    const got = pay.tray.reduce((s, x) => s + cents(x), 0) / 100;
    return `${dueLine}<div class="pf-cash">`
      + `<div class="pf-guest"><span>Khách đưa <b class="zh">${esc(amountToZh(pay.paid))}</b> · <b>${num(pay.paid)} ¥</b></span><div class="pf-notes">${splitNotes(pay.paid).map((v) => `<span class="${noteCls(v)}">${tokenLabel(v)}</span>`).join('')}</div></div>`
      + `<div class="pf-need">Cần thối = ${num(pay.paid)} − ${num(pay.due)} = <b>?</b> ¥</div>`
      + `<div class="pf-drawer">${DRAWER.map((v) => `<button type="button" class="${noteCls(v)}" data-pf="add" data-v="${v}">${tokenLabel(v)}</button>`).join('')}</div>`
      + `<div class="pf-tray">${pay.tray.length ? pay.tray.map((v, i) => `<button type="button" class="${noteCls(v)}" data-pf="remove" data-v="${i}" title="Bỏ lại ngăn kéo">${tokenLabel(v)}</button>`).join('') : '<em>Chạm tiền trong ngăn kéo để đưa lại cho khách</em>'}</div>`
      + `<div class="pf-row"><span class="pf-sum">Đã lấy: <b>${num(got)} ¥</b></span><button type="button" class="pf-small" data-pf="reset">↺ Xếp lại</button><button type="button" class="pf-big go" data-pf="give">${pay.change > 0 ? '💴 Thối tiền · 找零' : '✔ Nhận tiền · 正好'}</button></div></div>`;
  }
  return '<div class="pf-done">✅ Xong! Cảm ơn quý khách.</div>';
}

export const methodLabel = (pay) => {
  const k = pay && pay.payMethod;
  return k ? `${METHODS[k].icon} ${METHODS[k].vi}` : '…';
};

// Gắn bộ lắng nghe cho một vùng chứa; handler(act, value) được gọi khi bấm nút có data-pf
export function bindPayClicks(root, handler) {
  if (!root) return;
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pf]');
    if (b && !b.disabled && root.contains(b)) handler(b.dataset.pf, b.dataset.v);
  });
}
