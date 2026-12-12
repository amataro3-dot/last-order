// LAST ORDER のルール(画面なし)。ひとり練習・対戦・CPU 同士のテストで同じものを使う。
import { NODES, ADJ, COP_STARTS } from './map.js?v=1';

// 数字(遊んでみて変える)
export const RULES = {
  turns: 10,          // 10ターン逃げ切れば怪盗の勝ち(10ターン目 = ラストオーダー)
  reveal: [3, 6, 9],  // 怪盗の居場所が見えるターン
  bus: 4,             // 刑事のコマ1つのバスのきっぷ
  train: 2,           // 刑事のコマ1つの電車のきっぷ
  ask: 3,             // 聞き込みでわかる「最近」(ターン)
  dis: 1, dbl: 1,     // 怪盗の切り札の回数(変装・2回移動)
  hide: 0,            // 1 = 怪盗はその場にかくれてもよい(記録は 🚶 徒歩 と同じに見える)
  startDist: 3,       // 怪盗のスタート候補は、刑事から何マス以上はなれたところ
  thiefSec: 30, copSec: 30, startSec: 20,   // 対戦の持ち時間(秒)
};
export const IDS = Object.keys(NODES);
export const TR_ICON = { walk: '🚶', bus: '🚌', train: '🚃', '?': '❓' };
export const TR_NAME = { walk: '徒歩', bus: 'バス', train: '電車', '?': 'ひみつ' };

// 刑事の人数 → コマの数(2〜4人で遊ぶなら3コマ、5〜8人なら4コマ)
export const piecesFor = nCops => (nCops <= 3 ? 3 : 4);

// どのマスからどのマスまで何歩か(乗り物は何でもよい)
export const DIST = {};
for (const a of IDS) {
  const d = { [a]: 0 }, q = [a];
  while (q.length) { const u = q.shift(); for (const e of ADJ[u]) if (d[e.to] == null) { d[e.to] = d[u] + 1; q.push(e.to); } }
  DIST[a] = d;
}
export const minDist = (n, list) => list.reduce((m, c) => Math.min(m, DIST[c][n] ?? 99), 99);

// 乱数(テストで同じ結果を出せるように、種を入れられる)
export function rng(seed) {
  if (seed == null) return Math.random;
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const pick = (a, r) => a[Math.floor(r() * a.length)];
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- 新しいゲーム ----
export function newGame(nPieces) {
  return {
    turn: 1,
    cops: COP_STARTS.slice(0, nPieces).map(pos => ({ pos, bus: RULES.bus, train: RULES.train, used: { walk: 0, bus: 0, train: 0 } })),
    thief: null,    // { start, pos, steps: [{ turn, to, tr }], dis, dbl } … 怪盗にだけ見える
    log: [],        // [{ turn, trs: ['walk'...], seen, asks: { マス: true/false }, cops: [位置] }] … みんなに見える
    over: null,     // { win: 'cops'|'thief', by, at, turn, why }
  };
}
export const copPositions = g => g.cops.map(c => c.pos);

// 怪盗のスタート候補(刑事から離れたマスを3つ)
export function startCandidates(g, r = Math.random, n = 3) {
  const cp = copPositions(g);
  const far = IDS.filter(id => minDist(id, cp) >= RULES.startDist);
  return shuffle(far, r).slice(0, n);
}
export function setStart(g, node) {
  g.thief = { start: node, pos: node, steps: [], dis: RULES.dis, dbl: RULES.dbl };
}

// ---- 動ける先 ----
// 刑事のコマ: 行けるマスごとに、使う乗り物を1つ(徒歩 → バス → 電車 の順。きっぷがないものは使えない)
export function copOptions(c) {
  const best = {};
  const rank = { walk: 0, bus: 1, train: 2 };
  for (const e of ADJ[c.pos]) {
    if (e.t === 'bus' && c.bus <= 0) continue;
    if (e.t === 'train' && c.train <= 0) continue;
    if (!best[e.to] || rank[e.t] < rank[best[e.to].t]) best[e.to] = { to: e.to, t: e.t, line: e.line };
  }
  return Object.values(best);
}
// 怪盗: 行けるマスと、使える乗り物(刑事のいるマスには行けない)
export function thiefOptions(g, from, noHide) {
  const cp = new Set(copPositions(g)), m = {};
  const at = from || g.thief.pos;
  if (RULES.hide && !noHide) m[at] = { to: at, ts: ['walk'], hide: 1 };
  for (const e of ADJ[at]) {
    if (cp.has(e.to)) continue;
    (m[e.to] ||= { to: e.to, ts: [] });
    if (!m[e.to].ts.includes(e.t)) m[e.to].ts.push(e.t);
  }
  return Object.values(m);
}

// ---- 怪盗が動く ----
// moves: [{ to, tr }](2回移動なら2つ)、dis: 変装する
export function thiefMove(g, moves, dis) {
  if (g.over) throw new Error('もう終わっています');
  const T = g.thief;
  if (!moves.length || moves.length > 2) throw new Error('動きがおかしい');
  if (moves.length === 2 && T.dbl <= 0) throw new Error('2回移動はもう使った');
  if (dis && T.dis <= 0) throw new Error('変装はもう使った');
  let at = T.pos;
  for (const mv of moves) {
    const o = thiefOptions(g, at).find(o => o.to === mv.to);
    if (!o || !o.ts.includes(mv.tr)) throw new Error('そこへは行けない: ' + mv.to + ' ' + mv.tr);
    at = mv.to;
  }
  for (const mv of moves) T.steps.push({ turn: g.turn, to: mv.to, tr: mv.tr });
  T.pos = at;
  if (moves.length === 2) T.dbl--;
  if (dis) T.dis--;
  const entry = { turn: g.turn, trs: moves.map(m => (dis ? '?' : m.tr)), seen: RULES.reveal.includes(g.turn) ? at : null, asks: {}, cops: null, dbl: moves.length === 2 ? 1 : 0, dis: dis ? 1 : 0 };
  g.log.push(entry);
  return entry;
}
// 怪盗が動けない(まわりが全部刑事)→ 刑事の勝ち
export function thiefStuck(g) { return !thiefOptions(g, null, true).length; }

// 怪盗が最近(このターンをふくめて RULES.ask ターン)そのマスを通ったか
export function passedRecently(g, node, turn = g.turn) {
  const T = g.thief, from = turn - RULES.ask + 1;
  if (T.start === node && from <= 0) return true;
  return T.steps.some(s => s.turn >= from && s.turn <= turn && s.to === node);
}

// ---- 刑事が動く ----
// targets: コマごとの行き先(null = その場で待つ)
export function copsMove(g, targets) {
  if (g.over) throw new Error('もう終わっています');
  const entry = g.log[g.log.length - 1];
  const moved = [];
  g.cops.forEach((c, i) => {
    const to = targets[i];
    if (!to || to === c.pos) return;
    const o = copOptions(c).find(o => o.to === to);
    if (!o) return;   // 行けないところは無視(その場で待つ)
    if (o.t === 'bus') c.bus--;
    if (o.t === 'train') c.train--;
    c.used[o.t]++;
    c.pos = to; moved.push(i);
  });
  if (entry) entry.cops = copPositions(g);
  // 逮捕
  const by = g.cops.findIndex(c => c.pos === g.thief.pos);
  if (by >= 0) { g.over = { win: 'cops', by, at: g.thief.pos, turn: g.turn, why: 'catch' }; return { asks: {}, over: g.over }; }
  // 聞き込み(お店に動いたコマ)
  const asks = {};
  for (const i of moved) { const n = g.cops[i].pos; if (NODES[n].kind === 'shop') asks[n] = passedRecently(g, n); }
  if (entry) entry.asks = asks;
  if (g.turn >= RULES.turns) { g.over = { win: 'thief', turn: g.turn, why: 'escape', at: g.thief.pos }; return { asks, over: g.over }; }
  g.turn++;
  if (thiefStuck(g)) g.over = { win: 'cops', by: -1, at: g.thief.pos, turn: g.turn, why: 'stuck' };
  return { asks, over: g.over };
}

// 怪盗の通った道(スタート・ターンごと)。結果の再生に使う
export function routeOf(thief) {
  const out = [{ turn: 0, to: thief.start, tr: null }];
  for (const s of thief.steps) out.push(s);
  return out;
}
// いちばん近づいた刑事(結果の「おしい！」)
export function closest(g) {
  let best = -1, d = 99;
  g.cops.forEach((c, i) => { const k = DIST[c.pos][g.thief.pos]; if (k < d) { d = k; best = i; } });
  return { by: best, d };
}

// ================= CPU =================
// 怪盗の CPU: 刑事から遠く、逃げ道が多いマスへ
export function cpuThiefStart(g, cands, r = Math.random) {
  const cp = copPositions(g);
  return cands.slice().sort((a, b) => minDist(b, cp) - minDist(a, cp) || r() - .5)[0];
}
export function cpuThief(g, r = Math.random) {
  const T = g.thief, cp = copPositions(g);
  // 刑事が次に来られるマス(きっぷも考える)
  const danger = new Set(cp);
  g.cops.forEach(c => copOptions(c).forEach(o => danger.add(o.to)));
  // そのマスから、次に安全に逃げられるマスの数(行き止まりに入らない)
  const exits = n => thiefOptions(g, n, true).filter(o => !danger.has(o.to) && o.to !== T.pos).length;
  const room = n => { // 2歩先までの安全なマスの数
    const seen = new Set([n]); let k = 0;
    for (const o of thiefOptions(g, n, true)) if (!danger.has(o.to)) for (const o2 of thiefOptions(g, o.to, true)) if (!seen.has(o2.to) && !cp.includes(o2.to)) { seen.add(o2.to); k++; }
    return k;
  };
  // 刑事より先にたどり着けるマスの数(広いほど逃げやすい)
  const area = n => {
    const d = { [n]: 0 }, q = [n]; let k = 0;
    while (q.length) { const u = q.shift(); for (const e of ADJ[u]) if (d[e.to] == null && !cp.includes(e.to)) { d[e.to] = d[u] + 1; q.push(e.to); } }
    for (const [x, dt] of Object.entries(d)) if (dt < minDist(x, cp)) k++;
    return k;
  };
  const score = n => (danger.has(n) ? -50 : 0) + Math.min(minDist(n, cp), 4) * 3 + exits(n) * 3 + room(n) * .6 + area(n) * 1.5 + r() * 2;
  const one = thiefOptions(g);
  if (!one.length) return null;
  let best = one.map(o => ({ moves: [{ to: o.to, tr: pick(o.ts, r) }], s: score(o.to) })).sort((a, b) => b.s - a.s)[0];
  // あぶないときは2回移動
  if (T.dbl > 0 && best.s < 0) {
    for (const o1 of one) for (const o2 of thiefOptions(g, o1.to, true)) {
      if (o2.to === T.pos) continue;
      const s = score(o2.to) - 2;
      if (s > best.s) best = { moves: [{ to: o1.to, tr: pick(o1.ts, r) }, { to: o2.to, tr: pick(o2.ts, r) }], s };
    }
  }
  // 電車に乗るとき・姿が見える前は、ときどき変装
  const dis = T.dis > 0 && (best.moves.some(m => m.tr === 'train') || RULES.reveal.includes(g.turn + 1)) && r() < .6;
  return { moves: best.moves, dis };
}

// 刑事が知っていること(みんなに見える記録)から、怪盗がいそうなマスを考える
export function belief(g) {
  const startCops = COP_STARTS.slice(0, g.cops.length);
  let set = new Set(IDS.filter(id => minDist(id, startCops) >= RULES.startDist));
  for (const e of g.log) {
    for (const tr of e.trs) {
      const nx = new Set();
      for (const n of set) { if (RULES.hide && (tr === 'walk' || tr === '?')) nx.add(n); for (const a of ADJ[n]) if (tr === '?' || a.t === tr) nx.add(a.to); }
      set = nx;
    }
    if (e.seen) set = new Set([e.seen]);
    if (e.cops) for (const p of e.cops) set.delete(p);
    for (const [n, yes] of Object.entries(e.asks || {})) {
      if (!yes) set.delete(n);
      else { const keep = new Set([...set].filter(x => DIST[n][x] <= RULES.ask)); if (keep.size) set = keep; }
    }
  }
  for (const p of copPositions(g)) set.delete(p);
  return set;
}
// 刑事の CPU: いそうなマスに近づく。となりにいそうなマスがあれば飛びこむ
export function cpuCops(g, r = Math.random) {
  const bel = [...belief(g)];
  const taken = new Set();
  const plan = g.cops.map(() => null);
  const order = g.cops.map((c, i) => i).sort((a, b) => minDist(g.cops[a].pos, bel) - minDist(g.cops[b].pos, bel));
  for (const i of order) {
    const c = g.cops[i], opts = copOptions(c);
    if (!bel.length) { plan[i] = pick(opts, r)?.to || null; continue; }
    let best = null, bs = -1e9;
    for (const o of [...opts, { to: c.pos, t: 'stay' }]) {
      let s = 0;
      if (bel.includes(o.to)) s += 40 / bel.length + 5;
      const near = bel.reduce((m, b) => Math.min(m, DIST[o.to][b]), 99);
      s -= near * 3;
      s -= bel.reduce((a, b) => a + DIST[o.to][b], 0) / bel.length;
      if (taken.has(o.to)) s -= 8;
      if (o.t === 'bus') s -= .6; if (o.t === 'train') s -= 1.2;
      s += r() * .8;
      if (s > bs) { bs = s; best = o; }
    }
    plan[i] = best.to === c.pos ? null : best.to;
    taken.add(best.to);
  }
  return plan;
}

// CPU 同士で1回遊ぶ(テスト・調整用)
export function simulate(nPieces, seed) {
  const r = rng(seed);
  const g = newGame(nPieces);
  setStart(g, cpuThiefStart(g, startCandidates(g, r), r));
  while (!g.over) {
    const m = cpuThief(g, r);
    if (!m) { g.over = { win: 'cops', by: -1, why: 'stuck', turn: g.turn }; break; }
    thiefMove(g, m.moves, m.dis);
    copsMove(g, cpuCops(g, r));
  }
  return g;
}
