// Who is still at the keyboard, and which accounts an admin has signed out from a distance.

const activity = new Map();    // email → { lastActiveAt, page }
const signedOutAt = new Map(); // email → ms
const revokedTokens = new Set();
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

/** `idleSeconds` is how long the page has seen no mouse, key, touch or playing video. */
export function noteActivity(email, idleSeconds, page = '', now = Date.now()) {
  if (!email || !Number.isFinite(idleSeconds)) return;
  const lastActiveAt = now - Math.max(0, idleSeconds) * 1000;
  // of several open tabs or devices, the one used last counts
  if (lastActiveAt >= (activity.get(email)?.lastActiveAt || 0)) activity.set(email, { lastActiveAt, page: String(page).slice(0, 80) });
}

/** Whole minutes without any use, or null when the page has not said (an old tab). */
export function idleMinutes(email, now = Date.now()) {
  const seen = activity.get(email);
  return seen ? Math.max(0, Math.floor((now - seen.lastActiveAt) / 60000)) : null;
}

export function signOutAccount(email, tokens = [], at = Date.now()) {
  signedOutAt.set(email, at);
  tokens.forEach(token => revokedTokens.add(token));
  activity.delete(email);
}

/** Restores a sign-out stored in the database, so that it survives a restart. */
export function rememberSignOut(email, at) {
  const ms = new Date(at).getTime();
  if (ms > (signedOutAt.get(email) || 0)) signedOutAt.set(email, ms);
}

/** When the account was signed out, or 0. A valid session made afterwards is not affected. */
export function signedOutSince(email, now = Date.now()) {
  const at = signedOutAt.get(email) || 0;
  return now - at < REMEMBER_MS ? at : 0;
}

export const isRevokedToken = token => revokedTokens.has(token);
