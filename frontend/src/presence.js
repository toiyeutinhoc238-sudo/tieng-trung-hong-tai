/**
 * Có người đang ngồi trước máy không? Dùng cho mọi trang:
 *  - window.htIsIdle() / htIdleSeconds(): các bộ đếm giờ và các lịch hỏi máy chủ tạm dừng khi máy treo (đỡ tốn băng thông)
 *  - báo cho máy chủ mỗi phút để quản trị viên thấy ai đang treo
 *  - đăng xuất khi quản trị viên đăng xuất tài khoản từ xa
 */
import { getStoredUser, getSessionToken, getAuthHeaders, clearLocalUserCachesOnLogout } from './cloud_state.js';

const IDLE_AFTER_SECONDS = 5 * 60;
const BEAT_MS = 60 * 1000;
const WATCHING_LIMIT_MS = 60 * 60 * 1000; // a video or audio left playing counts for this long after the last touch
// no 'scroll': pages that scroll by themselves would look used for ever
const INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'touchmove'];

const inFrame = window.self !== window.top;
let lastInput = Date.now();  // a mouse, key or finger
let lastActive = Date.now(); // the same, or something being watched or listened to

function markActive() {
  lastInput = lastActive = Date.now();
}

const watched = new WeakSet();
function watch(doc) {
  if (!doc || watched.has(doc)) return;
  watched.add(doc);
  INPUT_EVENTS.forEach((type) => doc.addEventListener(type, markActive, { capture: true, passive: true }));
}

// The Godot games run in frames of this site and carry none of our code: listen inside them from here
function watchFrames(doc) {
  doc.querySelectorAll('iframe').forEach((frame) => {
    try {
      const inner = frame.contentDocument;
      if (!inner) return;
      watch(inner);
      watchFrames(inner);
    } catch { /* another site's frame */ }
  });
}

// Sounds made with new Audio() are not in the page, so remember whatever was told to play
const players = new Set();
const play = window.HTMLMediaElement?.prototype.play;
if (play) {
  window.HTMLMediaElement.prototype.play = function (...args) {
    players.add(this);
    return play.apply(this, args);
  };
}
// background music that loops by itself says nothing about anyone listening
const audible = (el) => !el.paused && !el.ended && !el.muted && !el.loop && el.volume > 0;

function watching() {
  try {
    if (window.htMediaPlaying?.()) return true; // a page that knows its player (YouTube) says so
    for (const el of players) {
      if (audible(el)) return true;
      if (el.paused || el.ended) players.delete(el);
    }
    if ([...document.querySelectorAll('video, audio')].some(audible)) return true;
    if (window.speechSynthesis?.speaking) return true;
    // another site's player tells us nothing: having clicked into it counts as watching
    const frame = document.activeElement;
    return !window.htMediaPlaying && document.visibilityState === 'visible' &&
      frame?.tagName === 'IFRAME' && !frame.contentDocument;
  } catch {
    return false;
  }
}

function idleSeconds() {
  if (inFrame) {
    try {
      if (window.top.htIdleSeconds) return window.top.htIdleSeconds(); // the page around us knows better
    } catch { /* framed by another site */ }
  }
  if (Date.now() - lastInput < WATCHING_LIMIT_MS && watching()) lastActive = Date.now();
  return Math.floor((Date.now() - lastActive) / 1000);
}

function apiBase() {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '') return 'http://localhost:5000';
  if (host.includes('tieng-trung-hong-tai-1.onrender.com')) return 'https://tiengtrunghongtai.online';
  return window.location.origin;
}

function clientId() {
  let id = localStorage.getItem('hongtai_client_id');
  if (!id) {
    id = 'client_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
    localStorage.setItem('hongtai_client_id', id);
  }
  return id;
}

let leaving = false;
let lastBeatAt = 0;
async function signOut() {
  if (leaving) return;
  leaving = true;
  try {
    await fetch(`${apiBase()}/api/auth/logout`, { method: 'POST', headers: getAuthHeaders(), credentials: 'include' });
  } catch { /* the server has ended the session already */ }
  await clearLocalUserCachesOnLogout();
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch { /* sign-in script not loaded */ }
  sessionStorage.setItem('ht_signed_out', '1');
  localStorage.setItem('ht_signed_out_at', String(Date.now())); // tells the other open tabs
  window.location.reload();
}

async function beat() {
  const user = getStoredUser();
  if (!user && document.visibilityState !== 'visible') return;
  lastBeatAt = Date.now();
  const token = getSessionToken();
  try {
    const email = user?.email || '';
    const headers = getAuthHeaders({ 'Content-Type': 'application/json' });
    if (email) headers['x-user-email'] = email;
    const res = await fetch(`${apiBase()}/api/presence/heartbeat`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ clientId: clientId(), email, path: window.location.pathname, idleSeconds: idleSeconds() })
    });
    if (!res.ok) return;
    const data = await res.json();
    // only if nobody has signed in again while the answer was on its way
    if (data.signedOut && (user || token) && getSessionToken() === token) await signOut();
  } catch { /* offline, or the server is starting: the next beat tries again */ }
}

// Shown once, after the reload that follows a sign-out from a distance
function showSignedOutNotice() {
  if (sessionStorage.getItem('ht_signed_out') !== '1') return;
  sessionStorage.removeItem('ht_signed_out');
  const host = document.createElement('div');
  host.id = 'ht-signed-out-notice';
  const root = host.attachShadow({ mode: 'open' }); // looks the same on every page, whatever its styles
  root.innerHTML = `
    <style>
      :host { all: initial; }
      .veil { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(2, 6, 23, .75); font-family: system-ui, 'Segoe UI', Roboto, Arial, sans-serif; }
      .card { max-width: 360px; padding: 26px 24px; border-radius: 18px; background: #fff; color: #0f172a; text-align: center; box-shadow: 0 24px 60px rgba(2, 6, 23, .45); }
      h2 { margin: 0 0 10px; font-size: 20px; line-height: 1.35; }
      p { margin: 0 0 18px; font-size: 15px; line-height: 1.55; color: #334155; }
      button { min-width: 140px; min-height: 44px; border: 0; border-radius: 12px; background: #1d4ed8; color: #fff; font: 700 15px system-ui, 'Segoe UI', sans-serif; cursor: pointer; }
      button:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }
    </style>
    <div class="veil" role="alertdialog" aria-modal="true" aria-labelledby="t" aria-describedby="d">
      <div class="card">
        <h2 id="t">Bạn đã được đăng xuất từ xa</h2>
        <p id="d">Quản trị viên vừa đăng xuất tài khoản của bạn (thường là do máy để treo lâu). Tiến độ đã lưu vẫn còn nguyên, bạn đăng nhập lại để học tiếp nhé.</p>
        <button type="button">Đã hiểu</button>
      </div>
    </div>`;
  root.querySelector('button').addEventListener('click', () => host.remove());
  document.body.appendChild(host);
  root.querySelector('button').focus();
}

watch(document);
window.htMarkActive = markActive;
window.htIdleSeconds = idleSeconds;
window.htIsIdle = () => idleSeconds() >= IDLE_AFTER_SECONDS;

if (!inFrame) {
  // a frame that has just loaded, a click that moved into one, and a check now and then for the rest
  document.addEventListener('load', (event) => { if (event.target?.tagName === 'IFRAME') watchFrames(document); }, true);
  window.addEventListener('blur', () => { if (document.activeElement?.tagName === 'IFRAME') markActive(); });
  setInterval(() => { watchFrames(document); idleSeconds(); }, 5000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    markActive();
    if (Date.now() - lastBeatAt > 20 * 1000) beat(); // so an admin's sign-out reaches a tab come back to
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== 'ht_signed_out_at' || !event.newValue || leaving) return;
    leaving = true;
    sessionStorage.setItem('ht_signed_out', '1');
    window.location.reload();
  });
  setTimeout(beat, 3000);
  setInterval(beat, BEAT_MS);
  showSignedOutNotice();
}
