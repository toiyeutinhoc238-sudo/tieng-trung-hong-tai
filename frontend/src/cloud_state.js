/**
 * Tiếng Trung HongTai - Unified Cross-Device Cloud State Sync
 * Đảm bảo mọi dữ liệu học tập đồng bộ tuyệt đối giữa các thiết bị và giữ nguyên sau logout/login.
 */

const pendingPatches = {};
const pendingExact = new Set();
let flushTimer = null;
let cachedState = null;
let cachedEmail = null;
let cachedAt = 0;
let inflightFetch = null;

export function getStoredUser() {
  try {
    const raw =
      localStorage.getItem('user') ||
      localStorage.getItem('currentUser') ||
      localStorage.getItem('hongtai_user') ||
      localStorage.getItem('hongtai_current_user') ||
      sessionStorage.getItem('user');
    if (!raw) return null;
    const u = JSON.parse(raw);
    return (u && u.email) ? u : null;
  } catch {
    return null;
  }
}

export function getCurrentUserEmail() {
  const u = getStoredUser();
  return u && u.email ? String(u.email).toLowerCase().trim() : null;
}

export function getSessionToken() {
  try {
    const t = localStorage.getItem('session_token');
    if (t) return t;
    const u = getStoredUser();
    if (u && u.token) return u.token;
  } catch { }
  return null;
}

export function getAuthHeaders(extra = {}) {
  const headers = { ...extra };
  const token = getSessionToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    headers['x-session-token'] = token;
  }
  return headers;
}

export async function fetchCloudAppState(force = false) {
  const email = getCurrentUserEmail();
  const token = getSessionToken();
  // Still allow cookie-based session check if user object or token exists
  if (!email && !token) return null;

  const now = Date.now();
  if (!force && cachedState && cachedEmail === email && (now - cachedAt < 2500)) {
    return cachedState;
  }
  if (inflightFetch && !force) return inflightFetch;

  inflightFetch = (async () => {
    try {
      const res = await fetch('/api/user/app-state', {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
        cache: 'no-store'
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.success && data.appState) {
        cachedState = data.appState;
        cachedEmail = data.email || email;
        cachedAt = Date.now();
        return cachedState;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

export function queueCloudAppStateSave(section, data, options = {}) {
  if (!section) return;
  const email = getCurrentUserEmail();
  const token = getSessionToken();
  if (!email && !token) return;

  pendingPatches[section] = data;
  if (options.exact) pendingExact.add(section);

  // Update in-memory cache optimistically
  if (cachedState && cachedEmail === email) {
    cachedState[section] = data;
  }

  if (options.immediate) {
    flushCloudAppState({ keepalive: !!options.keepalive });
    return;
  }

  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushCloudAppState();
  }, options.delayMs || 350);
}

export async function flushCloudAppState(options = {}) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const keys = Object.keys(pendingPatches);
  if (keys.length === 0) return null;

  const patch = {};
  keys.forEach((k) => {
    patch[k] = pendingPatches[k];
    delete pendingPatches[k];
  });
  const exactSections = Array.from(pendingExact);
  pendingExact.clear();

  const body = JSON.stringify({
    patch,
    exactSections,
    exactCustomLists: exactSections.includes('customLists')
  });

  try {
    const res = await fetch('/api/user/app-state', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body,
      credentials: 'include',
      keepalive: !!options.keepalive
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json && json.success && json.appState) {
        cachedState = json.appState;
        cachedEmail = getCurrentUserEmail();
        cachedAt = Date.now();
        return cachedState;
      }
    }
  } catch {
    // Re-queue if network transiently failed (only if not keepalive unload)
    if (!options.keepalive) {
      Object.assign(pendingPatches, patch);
      exactSections.forEach(s => pendingExact.add(s));
    }
  }
  return null;
}

export function invalidateCloudAppStateCache() {
  cachedState = null;
  cachedEmail = null;
  cachedAt = 0;
}

export async function clearLocalUserCachesOnLogout() {
  invalidateCloudAppStateCache();
  try {
    // Clear auth & transient non-email-scoped reading/practice caches so guest or next user gets a clean slate
    const keysToRemove = [
      'user',
      'currentUser',
      'hongtai_user',
      'hongtai_current_user',
      'session_token',
      'reading_completed_articles',
      'reading_random_seen_ids',
      'reading_last_article_id',
      'hongtai_reorder_streak',
      'hongtai_reorder_correct',
      'hsk_completed_passages',
      'hsk_passage_last_id_global'
    ];
    keysToRemove.forEach((k) => {
      try { localStorage.removeItem(k); } catch { }
    });
    // Also remove any per-book local progress & quiz star keys from logged-in session
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('hongtai_book_progress_') || k.startsWith('quiz_stars_'))) {
        try { localStorage.removeItem(k); } catch { }
      }
    }
    try { sessionStorage.removeItem('user'); } catch { }
  } catch { }

  // Clear Vocabulary Cache API so logged-out / next user never sees stale progress
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      await caches.delete('tiengtrung_vocab_cache_v2');
    } catch { }
  }
}

// Flush pending saves automatically when user leaves/switches tab
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    flushCloudAppState({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushCloudAppState({ keepalive: true });
    }
  });

  window.HongTaiCloudState = {
    getStoredUser,
    getCurrentUserEmail,
    getSessionToken,
    getAuthHeaders,
    fetchCloudAppState,
    queueCloudAppStateSave,
    flushCloudAppState,
    invalidateCloudAppStateCache,
    clearLocalUserCachesOnLogout
  };
}
