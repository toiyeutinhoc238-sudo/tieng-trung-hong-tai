// ĐẤU 2 NGƯỜI theo thời gian thực: Leo Trường Thành (chọn nghĩa) và Phá Thành (gõ pinyin).
// Máy chủ giữ luật và chấm điểm; đáp án không được gửi trước khi người chơi trả lời.
// Lobby / Match không đụng tới mạng nên thử được bằng đồng hồ giả; attachVersus() gắn chúng vào WebSocket.
import { WebSocketServer } from 'ws';

export const VERSUS_GAMES = ['climb', 'siege'];
export const VERSUS_LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];

export const RULES = {
  countdownMs: 3000,
  loadMs: 120000,     // chờ hai máy tải xong game
  waitMs: 10 * 60000, // phòng chờ đối thủ
  awayMs: 20000,      // rớt mạng giữa trận: chờ vào lại
  roomAwayMs: 120000, // chủ phòng thoát ra gửi link rồi quay lại
  climb: { questions: 20, answerMs: 10000, revealMs: 2200 },
  siege: { hp: 100, damage: 5, matchMs: 180000, wordMs: 15000, lockEvery: 10, lockMs: 5000, revealMs: 1600, words: 120 }
};

const BOTS = {
  easy: { name: 'Máy (Dễ)', right: 0.55, think: [3500, 8000], perLetter: 520 },
  medium: { name: 'Máy (Vừa)', right: 0.72, think: [2500, 5500], perLetter: 330 },
  hard: { name: 'Máy (Khó)', right: 0.88, think: [1400, 3500], perLetter: 200 }
};

// ---------------------------------------------------------------- từ vựng

const decodeEntities = text => String(text ?? '')
  .replace(/&#x([0-9a-f]+);/gi, (m, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (m, dec) => String.fromCodePoint(Number(dec)))
  .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Chữ thường, bỏ dấu thanh; ü gõ được bằng "ü", "v" hoặc "u:". */
export function normalizePinyin(text) {
  return decodeEntities(text).toLowerCase().replace(/u:/g, 'v').normalize('NFD')
    .replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
}

/** Mọi cách gõ được chấp nhận: nhiều cách đọc cách nhau bằng / , ; và phần trong ngoặc là tuỳ chọn. */
export function pinyinAnswers(pinyin) {
  const answers = new Set();
  for (const part of decodeEntities(pinyin).split(/[/,;，；、]/)) {
    for (const form of [part.replace(/[(（][^)）]*[)）]/g, ''), part.replace(/[()（）]/g, '')]) {
      const typed = normalizePinyin(form);
      if (typed) answers.add(typed);
    }
  }
  return answers;
}

// Phím tạo dấu của bộ gõ Telex (dấu mũ của â ê ô là do gõ hai lần nguyên âm)
const TELEX_KEYS = { '\u0301': 's', '\u0300': 'f', '\u0309': 'r', '\u0303': 'x', '\u0323': 'j', '\u0306': 'w', '\u031b': 'w' };

function telexReading(chars, answers) {
  let plain = '';
  const eaten = []; // { key, after: vị trí trong `plain` của chữ mang dấu }
  for (const c of chars) {
    if (c === '\u0111') {
      plain += 'd';
      eaten.push({ key: 'd', after: plain.length - 1 });
    } else if (c === '\u0302' || TELEX_KEYS[c]) {
      eaten.push({ key: TELEX_KEYS[c] || plain.at(-1), after: plain.length - 1 });
    } else if (c >= 'a' && c <= 'z') plain += c;
  }
  return [...answers].some((answer) => {
    if (answer.length !== plain.length + eaten.length) return false;
    const at = [];
    const spare = [];
    for (let i = 0; i < answer.length; i++) {
      if (at.length < plain.length && answer[i] === plain[at.length]) at.push(i);
      else spare.push(i);
    }
    if (at.length !== plain.length) return false;
    return [...eaten].sort((a, b) => b.after - a.after).every(({ key, after }) => {
      const found = spare.findIndex(i => i > at[after] && answer[i] === key);
      if (found < 0) return false;
      spare.splice(found, 1);
      return true;
    });
  });
}

/**
 * Quên tắt bộ gõ tiếng Việt thì "laoshi" hiện thành "láohi" (chữ s biến thành dấu sắc).
 * Tính lại những phím đã bị bộ gõ "nuốt" rồi mới chấm.
 */
export function telexMatches(text, answers) {
  const chars = String(text ?? '').toLowerCase().normalize('NFD');
  if (!/[\u0300-\u036f\u0111]/.test(chars)) return false;
  // "ư" có thể do gõ "uw" hoặc chỉ một chữ "w"
  return telexReading(chars, answers) || telexReading(chars.replace(/u\u031b/g, 'w'), answers);
}

export function shortMeaning(meaning, max = 34) {
  let s = decodeEntities(meaning).split(/[;；\/\n]/)[0].replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) s = decodeEntities(meaning).trim();
  if (s.length <= max) return s;
  const comma = s.slice(0, max).lastIndexOf(',');
  return comma > 8 ? s.slice(0, comma) : `${s.slice(0, max - 1).trim()}…`;
}

const shuffle = (list, rng) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const between = ([low, high], rng) => low + rng() * (high - low);

/** Từ dùng được: toàn chữ Hán, đủ pinyin và nghĩa. */
export function usableWords(words, maxChars = 6) {
  const seen = new Set();
  return (words || []).filter((w) => {
    const word = String(w?.word || '');
    if (!/^[\u3400-\u9fff]+$/.test(word) || word.length > maxChars || seen.has(word)) return false;
    if (!w.meaning || !pinyinAnswers(w.pinyin).size) return false;
    seen.add(word);
    return true;
  });
}

export function buildClimbQuestions(words, count, rng = Math.random) {
  const pool = shuffle(usableWords(words), rng);
  return pool.slice(0, count).map((w) => {
    const right = shortMeaning(w.meaning);
    const options = [right];
    for (const other of shuffle(pool, rng)) {
      if (options.length === 4) break;
      const text = shortMeaning(other.meaning);
      if (!options.some(o => o.toLowerCase() === text.toLowerCase())) options.push(text);
    }
    const mixed = shuffle(options, rng);
    return { word: w.word, pinyin: decodeEntities(w.pinyin), meaning: right, options: mixed, answer: mixed.indexOf(right) };
  });
}

export function buildSiegeWords(words, count, rng = Math.random) {
  return shuffle(usableWords(words, 4), rng).slice(0, count).map(w => ({
    word: w.word, pinyin: decodeEntities(w.pinyin), meaning: shortMeaning(w.meaning, 40), answers: pinyinAnswers(w.pinyin)
  }));
}

// ---------------------------------------------------------------- một trận

const realClock = {
  now: () => Date.now(),
  set: (fn, ms) => setTimeout(fn, ms),
  clear: handle => clearTimeout(handle)
};

class Match {
  constructor({ game, words, bots, send, onEnd, clock, rng }) {
    Object.assign(this, { game, bots, send, onEnd, clock, rng });
    this.timers = new Set();
    this.over = false;
    this.result = null;
    this.rules = RULES[game];
    this.correct = [0, 0];
    if (game === 'climb') {
      this.questions = buildClimbQuestions(words, this.rules.questions, rng);
      this.steps = [0, 0];
      this.spent = [0, 0]; // tổng thời gian của các câu đúng, để phân định khi bằng bậc
      this.index = -1;
      this.phase = 'wait';
    } else {
      this.words = buildSiegeWords(words, this.rules.words, rng);
      this.hp = [this.rules.hp, this.rules.hp];
      this.streak = [0, 0];
      this.index = [0, 0];
      this.lockedUntil = [0, 0];
      this.word = [null, null]; // đồng hồ của từ đang gõ
    }
  }

  get size() { return this.game === 'climb' ? this.questions.length : this.words.length; }

  later(fn, ms) {
    const handle = this.clock.set(() => {
      this.timers.delete(handle);
      if (!this.over) fn();
    }, ms);
    this.timers.add(handle);
    return handle;
  }

  cancel(handle) {
    if (handle === null || handle === undefined) return;
    this.clock.clear(handle);
    this.timers.delete(handle);
  }

  stop() {
    this.over = true;
    this.timers.forEach(handle => this.clock.clear(handle));
    this.timers.clear();
  }

  all(message) { this.send(0, message); this.send(1, message); }

  start() {
    if (this.game === 'climb') return this.nextQuestion();
    this.endsAt = this.clock.now() + this.rules.matchMs;
    this.later(() => this.finishSiege('time'), this.rules.matchMs);
    this.all(this.siegeState());
    this.nextWord(0);
    this.nextWord(1);
  }

  finish(winner, reason) {
    if (this.over) return;
    this.stop();
    this.result = {
      t: 'end', winner, reason, correct: this.correct,
      ...(this.game === 'climb' ? { steps: this.steps, seconds: this.spent.map(ms => Math.round(ms / 100) / 10) } : { hp: this.hp })
    };
    this.all(this.result);
    this.onEnd(this.result);
  }

  // ---------------- Leo Trường Thành

  questionMessage() {
    const q = this.questions[this.index];
    return { t: 'q', n: this.index, total: this.size, word: q.word, options: q.options, ms: Math.max(0, this.deadline - this.clock.now()) };
  }

  nextQuestion() {
    this.index += 1;
    if (this.index >= this.size) return this.finishClimb();
    this.phase = 'ask';
    this.picks = [null, null];
    this.deadline = this.clock.now() + this.rules.answerMs;
    this.all(this.questionMessage());
    this.questionTimer = this.later(() => this.reveal(), this.rules.answerMs);
    this.bots.forEach((bot, seat) => { if (bot) this.botAnswer(seat, BOTS[bot]); });
  }

  botAnswer(seat, bot) {
    const n = this.index;
    const q = this.questions[n];
    const choice = this.rng() < bot.right ? q.answer : (q.answer + 1 + Math.floor(this.rng() * 3)) % q.options.length;
    this.later(() => this.answer(seat, n, choice), Math.min(between(bot.think, this.rng), this.rules.answerMs - 500));
  }

  answer(seat, n, choice) {
    if (this.over || this.game !== 'climb' || this.phase !== 'ask' || n !== this.index || this.picks[seat]) return;
    if (!Number.isInteger(choice) || choice < 0 || choice >= this.questions[n].options.length) return;
    this.picks[seat] = { choice, ms: this.rules.answerMs - Math.max(0, this.deadline - this.clock.now()) };
    this.all({ t: 'picked', seat, n });
    if (this.picks[0] && this.picks[1]) this.reveal();
  }

  reveal() {
    if (this.over || this.phase !== 'ask') return;
    this.phase = 'reveal';
    this.cancel(this.questionTimer);
    const q = this.questions[this.index];
    const ok = [0, 1].map(seat => this.picks[seat]?.choice === q.answer);
    ok.forEach((right, seat) => {
      if (!right) return;
      this.steps[seat] += 1;
      this.correct[seat] += 1;
      this.spent[seat] += this.picks[seat].ms;
    });
    this.lastReveal = {
      t: 'reveal', n: this.index, answer: q.answer, picks: this.picks.map(p => (p ? p.choice : -1)),
      ok, steps: [...this.steps], word: q.word, pinyin: q.pinyin, meaning: q.meaning
    };
    this.all(this.lastReveal);
    this.later(() => this.nextQuestion(), this.rules.revealMs);
  }

  finishClimb() {
    const [a, b] = this.steps;
    if (a !== b) return this.finish(a > b ? 0 : 1, 'steps');
    const [x, y] = this.spent;
    if (a > 0 && x !== y) return this.finish(x < y ? 0 : 1, 'speed');
    this.finish(null, 'draw');
  }

  // ---------------- Phá Thành

  siegeState() {
    return {
      t: 'state', hp: [...this.hp], streak: [...this.streak], correct: [...this.correct],
      ms: Math.max(0, this.endsAt - this.clock.now()),
      locked: this.lockedUntil.map(until => Math.max(0, until - this.clock.now()))
    };
  }

  wordMessage(seat) {
    const w = this.words[this.index[seat] % this.size];
    const timer = this.word[seat];
    return { t: 'q', n: this.index[seat], word: w.word, meaning: w.meaning, ms: Math.max(0, timer.until - this.clock.now()) };
  }

  armWord(seat, ms) {
    this.word[seat] = { until: this.clock.now() + ms, open: true };
    this.word[seat].handle = this.later(() => this.giveUp(seat, this.index[seat]), ms);
  }

  nextWord(seat) {
    this.armWord(seat, this.rules.wordMs);
    this.send(seat, this.wordMessage(seat));
    if (this.bots[seat]) this.botType(seat, BOTS[this.bots[seat]]);
  }

  botType(seat, bot) {
    const n = this.index[seat];
    const w = this.words[n % this.size];
    const right = this.rng() < bot.right;
    const answer = [...w.answers][0];
    const delay = between(bot.think, this.rng) + answer.length * bot.perLetter;
    const act = () => {
      if (this.index[seat] !== n) return;
      const locked = this.lockedUntil[seat] - this.clock.now();
      if (locked > 0) return void this.later(act, locked + 400);
      if (right) this.type(seat, n, answer);
      else this.giveUp(seat, n);
    };
    this.later(act, Math.min(delay, this.rules.wordMs - 500));
  }

  type(seat, n, text) {
    if (this.over || this.game !== 'siege' || n !== this.index[seat] || !this.word[seat]?.open) return;
    if (this.lockedUntil[seat] > this.clock.now()) return;
    const w = this.words[n % this.size];
    const raw = String(text ?? '').slice(0, 60);
    const typed = normalizePinyin(raw);
    if (!typed) return;
    if (!w.answers.has(typed) && !telexMatches(raw, w.answers)) {
      this.streak[seat] = 0;
      this.send(seat, { t: 'miss', n });
      return this.all(this.siegeState());
    }
    const other = 1 - seat;
    this.word[seat].open = false;
    this.cancel(this.word[seat].handle);
    this.streak[seat] += 1;
    this.correct[seat] += 1;
    this.hp[other] = Math.max(0, this.hp[other] - this.rules.damage);
    this.all({ t: 'shot', from: seat, damage: this.rules.damage, hp: [...this.hp], streak: [...this.streak], word: w.word, pinyin: w.pinyin });
    if (this.hp[other] <= 0) return this.finishSiege('castle');
    if (this.streak[seat] % this.rules.lockEvery === 0) this.lock(other);
    this.all(this.siegeState());
    this.index[seat] += 1;
    this.nextWord(seat);
  }

  lock(seat) {
    const now = this.clock.now();
    this.lockedUntil[seat] = now + this.rules.lockMs;
    // bị khoá thì không bị mất luôn từ đang gõ
    const timer = this.word[seat];
    if (timer?.open) {
      this.cancel(timer.handle);
      this.armWord(seat, Math.max(0, timer.until - now) + this.rules.lockMs);
    }
    this.all({ t: 'lock', seat, ms: this.rules.lockMs });
  }

  giveUp(seat, n) {
    if (this.over || this.game !== 'siege' || n !== this.index[seat] || !this.word[seat]?.open) return;
    const w = this.words[n % this.size];
    this.word[seat].open = false;
    this.cancel(this.word[seat].handle);
    this.streak[seat] = 0;
    this.send(seat, { t: 'reveal', n, word: w.word, pinyin: w.pinyin, meaning: w.meaning });
    this.all(this.siegeState());
    this.later(() => {
      this.index[seat] += 1;
      this.nextWord(seat);
    }, this.rules.revealMs);
  }

  finishSiege(reason) {
    const pick = (a, b) => (a === b ? null : a > b ? 0 : 1);
    const winner = pick(this.hp[0], this.hp[1]) ?? pick(this.correct[0], this.correct[1]);
    this.finish(winner, winner === null ? 'draw' : reason);
  }

  /** Những gì một người cần để vẽ lại trận đấu sau khi vào lại. */
  resume(seat) {
    if (this.over) return [this.result];
    if (this.game === 'climb') {
      const out = [{ t: 'steps', steps: [...this.steps] }];
      if (this.phase === 'ask') out.push(this.questionMessage());
      return out;
    }
    if (this.endsAt === undefined) return []; // còn đang đếm ngược, chưa có đồng hồ trận
    const out = [this.siegeState()];
    if (this.word[seat]?.open) out.push(this.wordMessage(seat));
    return out;
  }
}

// ---------------------------------------------------------------- phòng và ghép cặp

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // bỏ các ký tự dễ nhầm

const publicPlayer = seat => (seat.bot
  ? { name: BOTS[seat.bot].name, picture: '', bot: true }
  : { name: String(seat.user.name || 'Người chơi').slice(0, 24), picture: seat.user.picture || '', bot: false });

export class Lobby {
  constructor({ getWords, clock = realClock, rng = Math.random, maxRooms = 300 }) {
    Object.assign(this, { getWords, clock, rng, maxRooms });
    this.rooms = new Map();  // mã phòng → phòng
    this.byUser = new Map(); // tài khoản → mã phòng
  }

  code() {
    for (;;) {
      let code = '';
      for (let i = 0; i < 5; i++) code += CODE_LETTERS[Math.floor(this.rng() * CODE_LETTERS.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  send(seat, message) {
    if (seat && !seat.bot && seat.conn) seat.conn.send(message);
  }

  roomOf(conn) {
    const room = this.rooms.get(this.byUser.get(conn.userId));
    const index = room ? room.seats.findIndex(s => s && s.conn === conn) : -1;
    return index < 0 ? {} : { room, index, seat: room.seats[index] };
  }

  setTimer(room, name, ms, fn) {
    this.clearTimer(room, name);
    room.timers[name] = this.clock.set(() => {
      delete room.timers[name];
      fn();
    }, ms);
  }

  clearTimer(room, name) {
    if (room.timers[name] === undefined) return;
    this.clock.clear(room.timers[name]);
    delete room.timers[name];
  }

  closeRoom(room) {
    if (this.rooms.get(room.code) !== room) return;
    this.rooms.delete(room.code);
    Object.keys(room.timers).forEach(name => this.clearTimer(room, name));
    room.match?.stop();
    for (const seat of room.seats) {
      if (seat && !seat.bot && this.byUser.get(seat.user.id) === room.code) this.byUser.delete(seat.user.id);
    }
  }

  /** Yêu cầu đầu tiên của một kết nối. `user` đã được xác thực: { id, name, picture, vip }. */
  async hello(conn, user, request) {
    conn.userId = user.id;
    const { mode, code, bot } = request;
    const fail = (error, message) => conn.send({ t: 'error', code: error, message });
    const held = this.rooms.get(this.byUser.get(user.id));

    if (mode === 'join' || mode === 'resume') {
      const wanted = this.rooms.get(String(code || '').toUpperCase().trim());
      if (!wanted) return fail('no-room', 'Không tìm thấy phòng này. Có thể phòng đã đóng.');
      const mine = wanted.seats.findIndex(s => s && !s.bot && s.user.id === user.id);
      if (mine >= 0) return this.takeSeat(wanted, mine, conn, user);
      if (mode === 'resume') return fail('no-room', 'Trận đấu đã kết thúc.');
      if (wanted.state !== 'waiting' || wanted.seats[1]) return fail('full', 'Phòng này đã đủ người.');
      if (wanted.level !== '1' && !user.vip) return fail('vip', `Phòng này đấu HSK ${wanted.level}, cần tài khoản VIP.`);
      if (held) this.leave(held, user.id);
      wanted.seats[1] = { user, conn };
      this.byUser.set(user.id, wanted.code);
      return this.matched(wanted);
    }

    const { game, level } = request;
    if (!VERSUS_GAMES.includes(game) || !VERSUS_LEVELS.includes(level)) return fail('bad-request', 'Yêu cầu không hợp lệ.');
    if (level !== '1' && !user.vip) return fail('vip', `HSK ${level} cần tài khoản VIP.`);

    // Quay lại đúng phòng của mình (vd. vừa chuyển sang ứng dụng khác để gửi link): phòng đang chờ,
    // hoặc trận đã ghép mà máy này đang mất kết nối. Mở thêm cửa sổ khác thì coi như bỏ trận cũ.
    if (held && held.state !== 'over' && held.game === game && held.level === level && held.kind === mode) {
      const mine = held.seats.findIndex(s => s && !s.bot && s.user.id === user.id);
      if (held.state === 'waiting' || !held.seats[mine].conn) return this.takeSeat(held, mine, conn, user);
    }
    if (held) this.leave(held, user.id);

    if (mode === 'quick') {
      const open = [...this.rooms.values()].find(r => r.kind === 'quick' && r.state === 'waiting' && r.game === game && r.level === level
        && r.seats[0].conn && r.seats[0].user.id !== user.id);
      if (open) {
        open.seats[1] = { user, conn };
        this.byUser.set(user.id, open.code);
        return this.matched(open);
      }
    } else if (mode !== 'create' && mode !== 'bot') {
      return fail('bad-request', 'Yêu cầu không hợp lệ.');
    }

    if (this.rooms.size >= this.maxRooms) return fail('busy', 'Máy chủ đang đông, bạn thử lại sau ít phút.');
    const room = { code: this.code(), game, level, kind: mode, state: 'waiting', seats: [{ user, conn }, null], timers: {}, match: null };
    this.rooms.set(room.code, room);
    this.byUser.set(user.id, room.code);
    if (mode === 'bot') {
      room.seats[1] = { bot: BOTS[bot] ? bot : 'medium' };
      return this.matched(room);
    }
    this.setTimer(room, 'wait', RULES.waitMs, () => {
      this.send(room.seats[0], { t: 'error', code: 'timeout', message: 'Chưa có ai vào phòng. Bạn thử lại hoặc luyện với máy nhé.' });
      this.closeRoom(room);
    });
    conn.send({ t: 'waiting', code: mode === 'create' ? room.code : '', game, level, kind: mode });
  }

  matchedMessage(room, index) {
    return { t: 'matched', you: index, code: room.code, game: room.game, level: room.level, kind: room.kind, players: room.seats.map(publicPlayer), rules: RULES[room.game] };
  }

  /** Đủ hai người: chờ cả hai tải xong game rồi mới đếm ngược. */
  matched(room) {
    this.clearTimer(room, 'wait');
    room.state = 'loading';
    room.seats.forEach((seat, index) => {
      seat.ready = !!seat.bot;
      this.send(seat, this.matchedMessage(room, index));
    });
    // chủ phòng còn đang ở ứng dụng khác: chỉ chờ thêm một lúc rồi báo cho khách
    room.seats.forEach((seat, index) => {
      if (seat.bot || seat.conn) return;
      this.send(room.seats[1 - index], { t: 'peer', connected: false, ms: RULES.awayMs });
      this.setTimer(room, `away${index}`, RULES.awayMs, () => this.leave(room, seat.user.id));
    });
    this.setTimer(room, 'load', RULES.loadMs, () => {
      room.seats.forEach(seat => this.send(seat, { t: 'error', code: 'timeout', message: 'Một máy tải game quá lâu. Bạn thử lại nhé.' }));
      this.closeRoom(room);
    });
  }

  takeSeat(room, index, conn, user) {
    const seat = room.seats[index];
    const old = seat.conn;
    seat.conn = conn;
    seat.user = user;
    this.byUser.set(user.id, room.code);
    if (old && old !== conn) {
      old.send({ t: 'error', code: 'replaced', message: 'Trận đấu đã được mở ở cửa sổ khác.' });
      old.close?.();
    }
    this.clearTimer(room, `away${index}`);
    if (room.state === 'waiting') {
      return conn.send({ t: 'waiting', code: room.kind === 'create' ? room.code : '', game: room.game, level: room.level, kind: room.kind });
    }
    this.send(room.seats[1 - index], { t: 'peer', connected: true });
    conn.send(this.matchedMessage(room, index));
    if (room.state === 'loading') seat.ready = false;
    else if (room.match) room.match.resume(index).forEach(message => conn.send(message));
  }

  handle(conn, message) {
    const { room, index, seat } = this.roomOf(conn);
    if (!room) return;
    if (message.t === 'ready') {
      seat.ready = true;
      if (room.state === 'loading' && room.seats.every(s => s.ready)) this.countdown(room);
    } else if (message.t === 'answer') {
      room.match?.answer(index, message.n, message.choice);
    } else if (message.t === 'type') {
      room.match?.type(index, message.n, message.text);
    } else if (message.t === 'skip') {
      room.match?.giveUp(index, message.n);
    } else if (message.t === 'rematch') {
      if (room.state !== 'over') return;
      seat.rematch = true;
      this.send(room.seats[1 - index], { t: 'rematch', seat: index });
      if (room.seats.every(s => s.bot || s.rematch)) this.countdown(room);
    } else if (message.t === 'leave') {
      this.leave(room, conn.userId);
    }
  }

  async countdown(room) {
    this.clearTimer(room, 'load');
    this.clearTimer(room, 'over');
    room.state = 'countdown';
    room.seats.forEach((s) => { if (s) s.rematch = false; });
    let words;
    try {
      words = await this.getWords(room.level);
    } catch (error) {
      console.error('[versus] could not load words:', error.message);
    }
    if (this.rooms.get(room.code) !== room) return; // đã đóng trong lúc chờ
    if (usableWords(words, 4).length < 20) {
      room.seats.forEach(s => this.send(s, { t: 'error', code: 'words', message: 'Không tải được từ vựng cho cấp độ này.' }));
      return this.closeRoom(room);
    }
    room.match = new Match({
      game: room.game, words, clock: this.clock, rng: this.rng,
      bots: room.seats.map(s => s.bot || null),
      send: (index, message) => this.send(room.seats[index], message),
      onEnd: () => {
        room.state = 'over';
        this.setTimer(room, 'over', RULES.waitMs, () => {
          room.seats.forEach(s => this.send(s, { t: 'left' }));
          this.closeRoom(room);
        });
      }
    });
    room.seats.forEach(s => this.send(s, { t: 'countdown', ms: RULES.countdownMs }));
    this.setTimer(room, 'start', RULES.countdownMs, () => {
      room.state = 'playing';
      room.match.start();
    });
  }

  /** Một người chủ động rời phòng (bấm thoát, hoặc vào phòng khác). */
  leave(room, userId) {
    const index = room.seats.findIndex(s => s && !s.bot && s.user.id === userId);
    if (index < 0) return;
    const other = room.seats[1 - index];
    this.byUser.delete(userId);
    if (other && !other.bot) {
      if (room.state === 'countdown' || room.state === 'playing') {
        room.match?.finish(1 - index, 'left');
      }
      this.send(other, { t: 'left' });
    }
    this.closeRoom(room);
  }

  /** Kết nối bị mất (đóng tab, rớt mạng): giữ chỗ một lúc cho người chơi vào lại. */
  disconnected(conn) {
    const { room, index, seat } = this.roomOf(conn);
    if (!room) return;
    seat.conn = null;
    const other = room.seats[1 - index];
    if (room.state === 'waiting') {
      return this.setTimer(room, `away${index}`, RULES.roomAwayMs, () => this.closeRoom(room));
    }
    if (!other || other.bot) {
      return this.setTimer(room, `away${index}`, RULES.awayMs, () => this.closeRoom(room));
    }
    if (room.state === 'over') {
      this.send(other, { t: 'left' });
      return this.closeRoom(room);
    }
    this.send(other, { t: 'peer', connected: false, ms: RULES.awayMs });
    this.setTimer(room, `away${index}`, RULES.awayMs, () => this.leave(room, seat.user.id));
  }
}

// ---------------------------------------------------------------- WebSocket

/**
 * Gắn trận đấu vào máy chủ HTTP tại /ws/versus.
 * authenticate(token) → { id, name, picture, vip } hoặc null; getWords(level) → danh sách từ của cấp đó.
 */
export function attachVersus(httpServer, { authenticate, getWords, path = '/ws/versus', pingMs = 25000, helloMs = 15000, ...options }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  const lobby = new Lobby({ getWords, ...options });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try { pathname = new URL(req.url, 'http://localhost').pathname; } catch { /* địa chỉ hỏng */ }
    if (pathname !== path) return void socket.destroy();
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws) => {
    ws.alive = true;
    let hello = null; // đang / đã xác thực
    let budget = { second: 0, count: 0 };
    const conn = {
      send: message => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message)); },
      close: () => ws.close()
    };
    const refuse = (code, message) => {
      conn.send({ t: 'error', code, message });
      ws.close();
    };
    // mở kết nối mà không xin vào trận thì đóng
    const idle = setTimeout(() => { if (!hello) ws.close(); }, helloMs);
    idle.unref?.();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', async (data) => {
      const second = Math.floor(Date.now() / 1000);
      if (budget.second !== second) budget = { second, count: 0 };
      if (++budget.count > 20) return;
      let message;
      try { message = JSON.parse(data.toString()); } catch { return; }
      if (!message || typeof message.t !== 'string') return;
      try {
        if (message.t === 'hello') {
          if (hello) return;
          hello = (async () => {
            const user = await authenticate(String(message.token || ''));
            if (!user) return refuse('auth', 'Phiên đăng nhập đã hết hạn. Bạn đăng nhập lại nhé.');
            if (ws.readyState !== ws.OPEN) return;
            await lobby.hello(conn, user, message);
          })();
          await hello;
        } else if (hello) {
          await hello;
          lobby.handle(conn, message);
        }
      } catch (error) {
        console.error('[versus] message failed:', error);
        refuse('server', 'Máy chủ gặp lỗi. Bạn thử lại nhé.');
      }
    });
    ws.on('close', () => { clearTimeout(idle); lobby.disconnected(conn); });
  });

  // dọn các kết nối đã chết (điện thoại tắt màn hình, mất mạng)
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, pingMs);
  ping.unref?.();

  return { wss, lobby, close: () => { clearInterval(ping); wss.clients.forEach(ws => ws.terminate()); wss.close(); } };
}
