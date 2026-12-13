// LAST ORDER 画面の切りかえ・ひとり練習(CPU)・対戦(ルーム)
import * as R from './rules.js?v=4';
import { NODES, COP_STARTS } from './map.js?v=4';
import { mapSvg, viewFor } from './draw.js?v=4';

const $ = id => document.getElementById(id);
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NM = id => NODES[id]?.name || '?';
const NUM = ['①', '②', '③', '④', '⑤'];
const GONE_WAIT = 60000;   // 接続が切れた人を待つ時間(全ゲーム共通)
const MAX = 8, MAX_ALL = 16;
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const arr = a => (Array.isArray(a) ? a : a && typeof a === 'object' ? Object.keys(a).sort((x, y) => x - y).map(k => a[k]) : []);

function toast(msg, ms = 2400) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, ms); }
function copy(text) {
  const ok = () => toast('コピーしました');
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(ok, () => prompt('コピーしてください', text));
  else prompt('コピーしてください', text);
}
function show(id) { ['home', 'room', 'gscr'].forEach(k => $(k).hidden = k !== id); if (id !== 'gscr') scrollTo(0, 0); }
function seg(el, items, cur, onPick, dis) {
  el.innerHTML = items.map(([k, label, cls]) => `<button data-k="${k}" class="${k === cur ? 'on ' : ''}${cls || ''}"${dis ? ' disabled' : ''}>${esc(label)}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) onPick(b.dataset.k); };
}

// ================= ゲームの画面(ひとり練習・対戦で共通) =================
// V: いま見ている試合
//  role: 'thief' | 'cop' | 'watch'、phase: 'start' | 'thief' | 'cops' | 'over'
//  g: { turn, cops, log, over, thief(怪盗と結果のときだけ) }、mine: 自分が動かすコマの番号、labels: コマの名前
let V = null;
let sel = null;   // 選んでいるもの(怪盗: { moves, dis, dbl, pend }・刑事: { piece, tg, sent })
const $map = $('map');
// 地図は、空いている場所いっぱいに描く(画面の形に合わせてマスの位置をのばす)
function drawMap(o) {
  const r = document.querySelector('.mapwrap').getBoundingClientRect();
  const size = { w: Math.round(r.width), h: Math.round(r.height) };
  $map.setAttribute('viewBox', viewFor(size));
  $map.innerHTML = mapSvg({ ...o, size });
}
addEventListener('resize', () => { if (!V) return; if (RP) { fitResult(); drawReplay(); } else renderGame(); });

function newSel() {
  sel = V?.role === 'thief' ? { moves: [], dis: false, dbl: false, pend: null } : { piece: V?.mine?.[0] ?? 0, tg: {}, sent: false };
}
function nextReveal(t) { return R.RULES.reveal.find(x => x >= t); }

function thiefFrom() { return sel.moves.length ? sel.moves[sel.moves.length - 1].to : V.g.thief.pos; }
function thiefNeed() { return sel.dbl ? 2 : 1; }
function thiefOpts() {
  if (sel.moves.length >= thiefNeed()) return [];
  const o = R.thiefOptions(V.g, thiefFrom());
  return sel.moves.length ? o.filter(x => x.to !== V.g.thief.pos) : o;
}
function myTurn() {
  if (!V || V.g.over) return false;
  if (V.role === 'thief') return V.phase === 'start' || V.phase === 'thief';
  if (V.role === 'cop') return V.phase === 'cops' && !sel.sent;
  return false;
}

function renderGame() {
  if (!V) return;
  const g = V.g, th = V.role === 'thief', cp = V.role === 'cop';
  $('gscr').className = V.phase === 'over' ? 'end' : th ? 'thief' : 'cop';
  $('badge').textContent = th ? '🔴 怪盗' : cp ? '🔵 刑事' : '👁 観戦';
  $('badge').style.background = th ? '#b02a78' : cp ? '#2a6fdb' : '#6b4a2a';
  renderTurnBox();
  // 地図
  const o = { cops: g.cops.map((c, i) => ({ id: c.pos, label: String(i + 1), dim: cp && (!V.mine.includes(i) || (V.mine.length > 1 && myTurn() && i !== sel.piece)), dx: g.cops.slice(0, i).filter(d => d.pos === c.pos).length * 7 })) };
  const lastAsk = g.log.length ? g.log[g.log.length - 1] : null;
  if (lastAsk?.asks) o.asks = lastAsk.asks;
  if (th && (V.phase === 'start' || g.thief)) {
    if (V.phase === 'start') { o.rings = V.cands; o.labels = Object.fromEntries(V.cands.map((c, i) => [c, 'ABC'[i]])); o.sel = sel.start; if (sel.start) o.thief = sel.start; }
    else {
      o.thief = g.thief.pos; o.thiefGlow = g.thief.pos;
      const steps = R.routeOf(g.thief).map(s => s.to).slice(-4);
      o.route = [...steps, ...sel.moves.map(m => m.to)]; o.routeFaint = 1; o.routeNoNum = 1;
      if (myTurn()) { o.rings = thiefOpts().map(x => x.to); if (sel.moves.length) { o.rings.push(...sel.moves.map(m => m.to)); o.sel = sel.moves[sel.moves.length - 1].to; } }
    }
  } else if (!th) {
    const seen = [...g.log].reverse().find(e => e.seen);
    if (seen) o.cops.push({ id: seen.seen, color: '#d62c2c', label: seen.turn + '', dim: true });
    if (cp && myTurn()) {
      // 決めたコマは、行き先に画びょうを動かして見せる(もとの場所は点線の輪)
      o.cops = g.cops.map((c, i) => {
        const t = sel.tg[i], at = t && t !== 'stay' ? t : c.pos;
        return { id: at, label: String(i + 1), dim: !V.mine.includes(i) || (sel.piece != null && i !== sel.piece && !t), big: i === sel.piece };
      });
      o.moves = V.mine.filter(i => sel.tg[i] && sel.tg[i] !== 'stay').map(i => [g.cops[i].pos, sel.tg[i]]);
      if (sel.piece != null) {
        const c = g.cops[sel.piece];
        o.rings = [...R.copOptions(c).map(x => x.to), c.pos]; o.ringColor = '#2a6fdb'; o.ringFill = 'rgba(42,111,219,.2)';
      }
    }
  }
  drawMap(o);
  // 次に姿が見えるターン(記録のメモの見出しに出す)
  $('sticker').hidden = true;
  V.stk = '';
  if (V.phase === 'start' && th) V.stk = '🤫 刑事には見えない';
  else if (V.phase !== 'over' && g.turn) { const nr = nextReveal(g.turn); if (nr) V.stk = nr === g.turn ? '👀 このターン姿が見える' : `👀 ${nr}ターン目に見える`; }
  renderMemo(); renderTick(); renderBar();
}
function renderTurnBox() {
  if (!V) return;
  const g = V.g, tb = $('turnbox');
  let left = '';
  if (V.deadline && V.phase !== 'over') { const s = Math.max(0, Math.ceil((V.deadline - V.now()) / 1000)); left = ` ・ 残り ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; tb.classList.toggle('hurry', s <= 5); }
  else tb.classList.remove('hurry');
  tb.innerHTML = V.phase === 'start' ? 'スタート' + left : V.phase === 'over' ? '答え合わせ' : `ターン <b>${g.turn}</b> / ${R.RULES.turns}${left}`;
}
function renderMemo() {
  const g = V.g, th = V.role === 'thief';
  const stepsBy = {};
  if (th && g.thief) for (const s of g.thief.steps) (stepsBy[s.turn] ||= []).push(s);
  let h = `<h3><span>${th ? '🐾 あなたの足あと' : '🔴 怪盗の記録'}</span>${V.stk ? `<em>${V.stk}</em>` : ''}</h3><ol>`;
  for (const e of g.log) {
    const icons = e.trs.map(t => R.TR_ICON[t]).join('');
    let txt;
    if (th) txt = icons + ' ' + (stepsBy[e.turn] || []).map(s => NM(s.to)).join('→') + (e.seen ? ' 👀' : '');
    else txt = e.seen ? `${icons} <b class="seen">📍${esc(NM(e.seen))}</b>` : icons + ' ' + (e.trs.length > 1 ? '2回移動' : R.TR_NAME[e.trs[0]]);
    h += `<li><span>${e.turn}</span>${th ? esc(txt) : txt}</li>`;
  }
  if (V.phase !== 'over' && V.phase !== 'start' && g.log.length < g.turn) h += `<li class="q"><span>${g.turn}</span>❓ ${th ? 'どこへ？' : '考え中…'}</li>`;
  if (V.phase === 'start') h += `<li class="q"><span>S</span>${th ? '🎲 スタートを選ぶ' : '❓ スタートを選んでいます'}</li>`;
  const mm = $('memo'); mm.innerHTML = h + '</ol>'; mm.scrollTop = mm.scrollHeight;
}
function renderTick() {
  const g = V.g, el = $('tick');
  if (V.role === 'thief' && V.phase === 'start') { el.onclick = null; el.innerHTML = `<h3 style="color:#2a6fdb">刑事のスタート</h3>` + g.cops.map((c, i) => `<div class="r">${NUM[i]} ${esc(NM(c.pos))}</div>`).join(''); return; }
  if (V.role === 'thief' && g.thief) {
    const T = g.thief, can = myTurn();
    el.innerHTML = `<h3 style="color:#b02a78">切り札</h3>`
      + `<div class="r tg ${T.dis <= 0 ? 'off' : sel.dis ? 'on' : ''}" data-tg="dis">🎭 変装<span>× ${T.dis}</span></div>`
      + `<div class="r tg ${T.dbl <= 0 ? 'off' : sel.dbl ? 'on' : ''}" data-tg="dbl">⚡ 2回移動<span>× ${T.dbl}</span></div>`
      + `<div class="r" style="color:#777;font-size:10px">乗り物は使い放題</div>`;
    el.onclick = e => {
      const b = e.target.closest('[data-tg]'); if (!b || !can) return;
      const k = b.dataset.tg; if ((k === 'dis' ? T.dis : T.dbl) <= 0) return;
      sel[k] = !sel[k];
      if (k === 'dbl' && !sel.dbl && sel.moves.length > 1) sel.moves.length = 1;
      renderGame();
    };
    return;
  }
  el.onclick = null;
  const i = V.role === 'cop' ? sel.piece : -1, c = g.cops[i];
  if (c) el.innerHTML = `<h3>${NUM[i]} のきっぷ</h3><div class="r">🚶 徒歩<span>∞</span></div><div class="r">🚌 バス<span>× ${c.bus}</span></div><div class="r">🚃 電車<span>× ${c.train}</span></div>`;
  else el.innerHTML = `<h3>刑事のきっぷ</h3>` + g.cops.map((c, i) => `<div class="r">${NUM[i]}<span>🚌${c.bus} 🚃${c.train}</span></div>`).join('');
}
function renderBar() {
  renderBar2();
  $('hint').hidden = !!$('chips').innerHTML;
}
function renderBar2() {
  const g = V.g, th = V.role === 'thief', hint = $('hint'), chips = $('chips'), btns = $('btns');
  chips.innerHTML = ''; btns.innerHTML = '';
  if (V.phase === 'over') { hint.textContent = ''; return; }
  if (th && V.phase === 'start') {
    hint.textContent = sel.start ? `スタート：${NM(sel.start)}` : 'A・B・C から、スタートの場所を選んでください';
    btns.innerHTML = `<button class="btn sub" id="b1"${V.reroll ? '' : ' disabled'}>🎲 くじ直し${V.reroll ? '' : '(使った)'}</button><button class="btn go th" id="b2"${sel.start ? '' : ' disabled'}>ここから逃げる</button>`;
    $('b1').onclick = () => { if (V.reroll) { sel.start = null; V.onReroll(); } };
    $('b2').onclick = () => { if (sel.start) V.onStart(sel.start); };
    return;
  }
  if (th && V.phase === 'thief') {
    if (sel.pend) {
      hint.textContent = `${NM(sel.pend.to)} へ、どの乗り物で行く？(みんなに見える)`;
      chips.innerHTML = sel.pend.ts.map(t => `<button class="chip th" data-tr="${t}">${R.TR_ICON[t]} ${R.TR_NAME[t]}</button>`).join('');
      chips.onclick = e => { const b = e.target.closest('[data-tr]'); if (!b) return; sel.moves.push({ to: sel.pend.to, tr: b.dataset.tr }); sel.pend = null; renderGame(); };
    } else {
      const done = sel.moves.length >= thiefNeed();
      hint.textContent = sel.moves.length ? '行き先：' + sel.moves.map(m => `${NM(m.to)}(${R.TR_ICON[m.tr]} ${R.TR_NAME[m.tr]})`).join(' → ') + (sel.dis ? ' 🎭' : '') + (done ? '' : ' → もう1マス')
        : sel.dbl ? '⚡ 2回移動：1つ目の行き先をタップ' : '行き先のマスをタップ';
    }
    const done = sel.moves.length >= thiefNeed();
    btns.innerHTML = `<button class="btn sub" id="b1"${sel.moves.length || sel.pend ? '' : ' disabled'}>やり直す</button><button class="btn go th" id="b2"${done ? '' : ' disabled'}>決定</button>`;
    $('b1').onclick = () => { sel.moves = []; sel.pend = null; renderGame(); };
    $('b2').onclick = () => { if (sel.moves.length >= thiefNeed()) V.onMove(sel.moves.slice(), sel.dis); };
    return;
  }
  if (th) { hint.textContent = V.phase === 'cops' ? '刑事が動いています…' : ''; return; }
  if (V.role === 'cop' && V.phase === 'cops') {
    if (sel.sent) { hint.textContent = '✓ 決定しました。ほかの刑事を待っています…'; return; }
    const n = V.mine.length, done = V.mine.filter(i => sel.tg[i]).length;
    if (sel.piece != null) {
      const who = V.movers?.[sel.piece];
      hint.textContent = `${n > 1 ? NUM[sel.piece] + '：' : ''}行き先の青い輪をタッチ(待つ＝今のマス)${who ? `　${who}が選んだ` : ''}`;
    } else hint.textContent = n > 1 ? '全部決まったら「決定」(選び直し＝画びょうをタッチ)' : '「決定」を押す(選び直し＝画びょうをタッチ)';
    btns.innerHTML = `<button class="btn sub" id="b1"${done ? '' : ' disabled'}>やり直す</button><button class="btn go" id="b2"${done === n ? '' : ' disabled'}>決定${n > 1 ? `(${done}/${n})` : ''}</button>`;
    $('b1').onclick = () => { sel.tg = {}; sel.piece = V.mine[0]; renderGame(); };
    $('b2').onclick = () => { if (V.mine.some(i => !sel.tg[i])) return; sel.sent = true; V.onCops(V.mine.map(i => [i, sel.tg[i]])); renderGame(); };
    return;
  }
  hint.textContent = V.phase === 'start' ? '怪盗がスタートの場所を選んでいます…' : V.phase === 'thief' ? '怪盗が逃げています…' : V.role === 'watch' ? '観戦しています' : '';
}
function nextPiece() {
  const rest = V.mine.filter(i => !sel.tg[i]);
  sel.piece = rest.length ? rest[0] : null;
}
$map.addEventListener('click', e => {
  const n = e.target.closest('.node'); if (!n || !V || !myTurn()) return;
  const id = n.dataset.id;
  if (V.role === 'thief') {
    if (V.phase === 'start') { if (V.cands.includes(id)) { sel.start = id; renderGame(); } return; }
    if (sel.moves.length && sel.moves[sel.moves.length - 1].to === id) { sel.moves.pop(); sel.pend = null; renderGame(); return; }
    const o = thiefOpts().find(x => x.to === id); if (!o) return;
    if (o.ts.length > 1) sel.pend = { to: id, ts: o.ts }; else { sel.pend = null; sel.moves.push({ to: id, tr: o.ts[0] }); }
    renderGame();
  } else {
    const g = V.g;
    if (sel.piece != null) {
      const c = g.cops[sel.piece];
      if (id === c.pos) { sel.tg[sel.piece] = 'stay'; nextPiece(); renderGame(); return; }
      if (R.copOptions(c).some(x => x.to === id)) { sel.tg[sel.piece] = id; nextPiece(); renderGame(); return; }
    }
    // 自分のコマ(の画びょう)をタッチ → そのコマを選び直す
    const hit = V.mine.find(i => { const t = sel.tg[i]; return (t && t !== 'stay' ? t : g.cops[i].pos) === id; });
    if (hit != null) { delete sel.tg[hit]; sel.piece = hit; renderGame(); }
  }
});

// 聞き込みの結果を知らせる
function tellAsks(asks) {
  const a = Object.entries(asks || {}); if (!a.length) return;
  toast('🍺 聞き込み：' + a.map(([n, y]) => `${NM(n)}「${y ? '最近、怪しい人が来たよ！' : '見てないなあ'}」`).join(' / '), 3600);
}

// ================= 結果(足あとの再生) =================
let RP = null;   // { route, idx, timer, end }
function showResult(g, names, btnsHtml, onBtns) {
  // g: { cops, log, over, route: [{turn,to,tr}] }
  stopReplay(); $('toast').hidden = true;
  V = { ...V, phase: 'over', g: { ...g } };
  renderGame();
  const ov = g.over || {}, route = g.route || [];
  const copName = i => names?.[i] ? `${names[i]}(刑事${NUM[i]})` : `刑事${NUM[i]}`;
  $('sign').hidden = ov.win !== 'thief'; $('sign').classList.remove('small');
  if (ov.win === 'thief') setTimeout(() => $('sign').classList.add('small'), 2200);
  $('restitle').textContent = ov.win === 'cops' ? '🚔 刑事の勝ち！' : '🎩 怪盗の勝ち！';
  $('ressub').innerHTML = ov.why === 'catch' ? `${esc(copName(ov.by))} が <b>${esc(NM(ov.at))}</b> で逮捕！(${ov.turn}ターン目)`
    : ov.why === 'stuck' ? `怪盗が <b>${esc(NM(ov.at))}</b> で囲まれて、動けなくなった！(${ov.turn}ターン目)`
      : ov.why === 'gone' ? '怪盗の接続が切れました'
        : `${esc(V.thiefName || '怪盗')} が ${R.RULES.turns}ターン逃げ切った！`;
  // 数字
  const st = [];
  if (ov.win === 'cops' && ov.by >= 0) st.push(`👏 決め手：${copName(ov.by)}`);
  if (ov.win === 'thief' && route.length) {
    const end = route[route.length - 1].to; let best = -1, d = 99;
    g.cops.forEach((c, i) => { const k = R.DIST[c.pos][end]; if (k < d) { d = k; best = i; } });
    if (best >= 0) st.push(`😣 おしい！：${copName(best)}(${d}マス差)`);
  }
  st.push(`🎭 変装 ${g.log.filter(e => e.dis).length}`, `⚡ 2回移動 ${g.log.filter(e => e.dbl).length}`);
  const used = g.cops.reduce((a, c) => ({ bus: a.bus + (c.used?.bus || 0), train: a.train + (c.used?.train || 0) }), { bus: 0, train: 0 });
  st.push(`刑事のきっぷ 🚌${used.bus} 🚃${used.train}`);
  $('stats').innerHTML = st.map(s => `<span>${esc(s)}</span>`).join('');
  $('rbtns').innerHTML = btnsHtml; onBtns();
  $('result').hidden = false;
  fitResult();
  RP = { route, idx: 0, timer: 0, g };
  if (route.length) playReplay(true); else drawReplay();
}
function drawReplay() {
  if (!RP) return;
  const { route, idx, g } = RP, ov = g.over || {};
  const seenTurns = new Set(g.log.filter(e => e.seen).map(e => e.turn));
  const seenIdx = new Set(); route.forEach((s, i) => { const nx = route[i + 1]; if (i && seenTurns.has(s.turn) && (!nx || nx.turn !== s.turn)) seenIdx.add(i); });
  const end = idx >= route.length - 1;
  const o = { cops: g.cops.map((c, i) => ({ id: c.pos, label: String(i + 1) })) };
  if (route.length) {
    o.route = route.map(s => s.to); o.routeN = idx; o.routeSeen = seenIdx;
    o.thief = route[idx].to;
    if (end && ov.win === 'cops' && ov.why === 'catch') o.stamp = ov.at;
  }
  drawMap(o);
  $('pbar').style.width = route.length > 1 ? (idx / (route.length - 1) * 100) + '%' : '100%';
  $('pnum').textContent = route.length ? `${route[idx].turn} / ${route[route.length - 1].turn}` : '';
  $('pplay').textContent = RP.timer ? '⏸' : '▶';
  const s = route[idx];
  if (!s) { $('pcap').textContent = ''; return; }
  if (!idx) { $('pcap').innerHTML = `スタート：<b>${esc(NM(s.to))}</b>`; return; }
  const e = g.log.find(x => x.turn === s.turn) || {};
  const before = s.turn >= 2 ? arr(g.log.find(x => x.turn === s.turn - 1)?.cops) : COP_STARTS.slice(0, g.cops.length);
  let near = '';
  if (before.length) { const d = R.minDist(s.to, before.filter(Boolean)); if (d <= 1) near = '(刑事のすぐそば！)'; }
  $('pcap').innerHTML = `${s.turn}ターン目：${e.dis ? '🎭 変装 ' : ''}${R.TR_ICON[s.tr]} → <b>${esc(NM(s.to))}</b>${e.seen && seenIdx.has(idx) ? ' 👀' : ''}${near}`;
}
function playReplay(fromStart) {
  if (!RP) return;
  clearInterval(RP.timer);
  if (fromStart || RP.idx >= RP.route.length - 1) RP.idx = 0;
  RP.timer = setInterval(() => {
    if (RP.idx >= RP.route.length - 1) { clearInterval(RP.timer); RP.timer = 0; drawReplay(); return; }
    RP.idx++; drawReplay();
  }, 900);
  drawReplay();
}
function stopReplay() { if (RP) { clearInterval(RP.timer); RP = null; } }
$('pfirst').onclick = () => { if (!RP) return; clearInterval(RP.timer); RP.timer = 0; RP.idx = 0; drawReplay(); };
$('pend').onclick = () => { if (!RP) return; clearInterval(RP.timer); RP.timer = 0; RP.idx = Math.max(0, RP.route.length - 1); drawReplay(); };
$('pplay').onclick = () => { if (!RP) return; if (RP.timer) { clearInterval(RP.timer); RP.timer = 0; drawReplay(); } else playReplay(false); };
function hideResult() { stopReplay(); $('result').hidden = true; $('gscr').style.paddingBottom = ''; }
// 結果のカードとボタンの高さだけ、地図を上にちぢめる(かぶらないように)
function fitResult() {
  const res = document.querySelector('#result .res'), bar = document.querySelector('#result .bar');
  const h = Math.ceil(innerHeight - res.getBoundingClientRect().top) + 6;
  $('gscr').style.paddingBottom = h + 'px';
}

// ================= ひとりで練習(CPU) =================
let soloRole = LS.get('lo_role') === 'cop' ? 'cop' : 'thief';
let solo = null;   // { g, role, timer }
function renderSoloRole() {
  seg($('srole'), [['thief', '🔴 怪盗', 'th'], ['cop', '🔵 刑事', 'cp']], soloRole, k => { soloRole = k; LS.set('lo_role', k); renderSoloRole(); });
  $('srolenote').textContent = soloRole === 'thief' ? '怪盗になって、CPU の刑事3人から逃げる' : '刑事3コマを動かして、CPU の怪盗を追う';
  $('play').style.background = soloRole === 'thief' ? '#b02a78' : '#2a6fdb';
}
$('play').onclick = () => startSolo(soloRole);
function pub(g, withThief) { return { turn: g.turn, cops: g.cops, log: g.log, over: g.over, thief: withThief ? g.thief : null }; }
function startSolo(role) {
  hideResult(); clearTimeout(solo?.timer);
  const g = R.newGame(3);
  solo = { g, role };
  const labels = ['刑事①', '刑事②', '刑事③'];
  V = { mode: 'solo', role, now: () => Date.now(), deadline: 0, mine: role === 'cop' ? [0, 1, 2] : [], labels, g: pub(g, role === 'thief'), phase: 'start', thiefName: role === 'thief' ? 'あなた' : 'CPU の怪盗' };
  if (role === 'thief') {
    V.cands = R.startCandidates(g); V.reroll = 1;
    V.g.thief = { pos: null, steps: [], dis: R.RULES.dis, dbl: R.RULES.dbl };
    V.onReroll = () => { V.cands = R.startCandidates(g); V.reroll = 0; renderGame(); };
    V.onStart = node => { R.setStart(g, node); V.phase = 'thief'; V.g = pub(g, true); newSel(); renderGame(); };
    V.onMove = (moves, dis) => {
      try { R.thiefMove(g, moves, dis); } catch (e) { toast('そこへは行けません'); newSel(); renderGame(); return; }
      V.phase = 'cops'; V.g = pub(g, true); newSel(); renderGame();
      solo.timer = setTimeout(() => {
        const r = R.copsMove(g, R.cpuCops(g)); V.g = pub(g, true); tellAsks(r.asks);
        if (g.over) return soloOver();
        V.phase = 'thief'; newSel(); renderGame();
      }, 900);
    };
  } else {
    R.setStart(g, R.cpuThiefStart(g, R.startCandidates(g)));
    V.onCops = pairs => {
      const tg = g.cops.map(() => null); for (const [i, t] of pairs) tg[i] = t === 'stay' ? null : t;
      const r = R.copsMove(g, tg); V.g = pub(g, false); tellAsks(r.asks);
      if (g.over) return soloOver();
      V.phase = 'thief'; renderGame();
      solo.timer = setTimeout(soloThief, 900);
    };
    setTimeout(soloThief, 600);
  }
  newSel(); show('gscr'); renderGame();
  BackGuard.set('game', quitSolo);
}
function soloThief() {
  const g = solo.g, m = R.cpuThief(g);
  if (!m) { g.over = { win: 'cops', by: -1, why: 'stuck', turn: g.turn, at: g.thief.pos }; return soloOver(); }
  R.thiefMove(g, m.moves, m.dis);
  V.phase = 'cops'; V.g = pub(g, false); newSel(); renderGame();
}
function soloOver() {
  const g = solo.g;
  showResult({ ...pub(g, false), route: R.routeOf(g.thief) }, null,
    `<button class="btn sub" id="ra">もどる</button><button class="btn sub" id="rc">役を変える</button><button class="btn go red" id="rb">もう一回</button>`,
    () => { $('ra').onclick = quitSolo; $('rb').onclick = () => startSolo(solo.role); $('rc').onclick = () => { soloRole = solo.role === 'thief' ? 'cop' : 'thief'; LS.set('lo_role', soloRole); startSolo(soloRole); }; });
}
function quitSolo() { clearTimeout(solo?.timer); solo = null; hideResult(); V = null; show('home'); renderSoloRole(); BackGuard.set('home'); }

// ================= 対戦(ルーム) =================
let net = null, uid = null, rid = null, room = null, unsubs = [], leaving = false, roomTimer = 0;
const goneSince = {};
let sec = null;          // 怪盗のひみつ(自分が怪盗のとき)
let shownRole = null;    // 役の画面を見せたゲーム
let busy = false;        // 怪盗のスマホが判定している
let lastKey = '';        // 画面の作り直しの目印

async function ensureNet() {
  if (!net) net = await import('./net.js?v=4');
  if (!uid) uid = await net.login();
}
function myName() { return ($('nm').value || '').trim().slice(0, 10); }
function needName() { const n = myName(); if (!n) { toast('なまえを入れてください'); $('nm').focus(); return null; } LS.set('lo_name', n); return n; }

async function createRoom() {
  const name = needName(); if (!name) return;
  try {
    await ensureNet();
    for (let i = 0; i < 20; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const s = await net.get(net.R(code)); if (s.exists()) continue;
      await net.set(net.R(code), { created: net.serverNow(), host: uid, set: { how: 'vol', pick: '' } });
      return enterRoom(code, name);
    }
    toast('ルームが作れませんでした');
  } catch (e) { console.error(e); toast('つながりません。タブを閉じて開き直してください'); }
}
async function joinRoom(code, auto) {
  const name = auto ? (LS.get('lo_name') || '') : needName(); if (!name) return;
  code = String(code || '').replace(/\D/g, '');
  if (code.length !== 4) { if (!auto) toast('ルーム番号は4けたです'); return; }
  try {
    await ensureNet();
    const s = await net.get(net.R(code));
    if (!s.exists()) { if (auto) LS.del('lo_room'); else toast('そのルームはありません'); return; }
    const pl = s.val().players || {};
    if (Object.keys(pl).length >= MAX_ALL && !pl[uid]) { toast('ルームがいっぱいです'); return; }
    enterRoom(code, name);
  } catch (e) { console.error(e); if (!auto) toast('つながりません。タブを閉じて開き直してください'); }
}
async function presence() {
  const pl = room?.players || {}, mine = pl[uid];
  const players = Object.values(pl).filter(p => !p.watch).length;
  const pr = net.R(`${rid}/players/${uid}`);
  await net.set(pr, { name: myName() || LS.get('lo_name') || '?', t: mine?.t || net.serverNow(), want: mine?.want ? 1 : 0, watch: mine ? (mine.watch ? 1 : 0) : (players >= MAX ? 1 : 0) });
  net.onDisconnect(pr).remove();
}
async function enterRoom(code, name) {
  rid = code; leaving = false; room = null; sec = null; shownRole = null;
  $('nm').value = name;
  LS.set('lo_room', code); LS.set('lo_last', code); $('rid').value = code;
  room = (await net.get(net.R(code))).val();
  await presence();
  // 自分が怪盗なら、ひみつを読む(読み直したとき)
  try { const s = await net.get(net.S(`${code}/${uid}`)); sec = s.exists() ? s.val() : null; } catch (e) { sec = null; }
  unsubs.push(net.onValue(net.R(code), snap => { room = snap.val(); onRoom(); }));
  clearInterval(roomTimer); roomTimer = setInterval(roomTick, 1000);
}
async function leaveRoom() {
  if (!rid) return;
  leaving = true; const code = rid;
  unsubs.forEach(f => { try { f(); } catch (e) { } }); unsubs = []; clearInterval(roomTimer);
  hideResult(); $('role').hidden = true;
  try {
    const others = Object.entries(room?.players || {}).filter(([u]) => u !== uid).sort((a, b) => a[1].t - b[1].t);
    if (!others.length) await net.remove(net.R(code));
    else {
      const up = { [`players/${uid}`]: null };
      if (room?.host === uid) up.host = (others.find(([, p]) => !p.watch) || others[0])[0];
      await net.update(net.R(code), up);
    }
    net.onDisconnect(net.R(`${code}/players/${uid}`)).cancel();
    net.remove(net.S(`${code}/${uid}`)).catch(() => { });
  } catch (e) { console.warn(e); }
  LS.del('lo_room'); rid = null; room = null; V = null; sec = null;
  show('home'); renderSoloRole(); BackGuard.set('home');
}
$('mk').onclick = createRoom;
$('jn').onclick = () => joinRoom($('rid').value);
$('out').onclick = leaveRoom;
$('rcopy').onclick = () => copy(rid);
$('nm').addEventListener('input', () => LS.set('lo_name', myName()));

const isHost = () => room?.host === uid;
const present = () => Object.entries(room?.players || {}).map(([u, p]) => ({ uid: u, ...p })).sort((a, b) => (a.t || 0) - (b.t || 0));

function onRoom() {
  if (leaving) return;
  if (!room) { LS.del('lo_room'); toast('ルームがなくなりました'); rid = null; V = null; hideResult(); $('role').hidden = true; show('home'); renderSoloRole(); BackGuard.set('home'); return; }
  if (!room.players?.[uid]) { presence().catch(() => { }); return; }
  const gm = room.game;
  if (gm) inGame(gm);
  else { V = null; hideResult(); $('role').hidden = true; renderRoom(); show('room'); BackGuard.set('room', leaveRoom); }
}
function roomTick() {
  if (!room || !rid) return;
  const now = net.serverNow(), pl = room.players || {}, gm = room.game;
  Object.keys(goneSince).forEach(u => { if (pl[u]) delete goneSince[u]; });
  const need = new Set([room.host, ...(gm && !gm.over ? Object.keys(gm.names || {}) : [])]);
  need.forEach(u => { if (u && !pl[u] && !goneSince[u]) goneSince[u] = now; });
  // 管理者が60秒もどらなければ、いちばん前からいる人が管理者に
  if (room.host && !pl[room.host] && now - goneSince[room.host] > GONE_WAIT) {
    const first = present().find(p => !p.watch) || present()[0];
    if (first?.uid === uid) net.runTransaction(net.R(`${rid}/host`), c => (c === room.host ? uid : c)).catch(() => { });
  }
  if (gm && !gm.over) {
    // 怪盗が60秒もどらなければ、刑事の勝ち(管理者が書く)
    if (isHost() && gm.thief !== uid && !pl[gm.thief] && goneSince[gm.thief] && now - goneSince[gm.thief] > GONE_WAIT)
      net.update(net.R(`${rid}/game`), { phase: 'over', over: { win: 'cops', by: -1, why: 'gone', turn: gm.turn || 0 } }).catch(() => { });
    if (gm.thief === uid) referee(gm);
    renderTurnBox();
  }
  if (!gm && !$('room').hidden) renderMembers();
}

// ---- ルームの画面 ----
const HOW = [['vol', '立候補＋くじ'], ['rot', '順番に交代'], ['pick', '指名']];
function renderMembers() {
  const ps = present(), pl = ps.filter(p => !p.watch), wl = ps.filter(p => p.watch), s = room.set || {};
  $('mcount').textContent = `${pl.length} / ${MAX}人`;
  let h = pl.slice(0, MAX).map((p, i) => `<div class="m${p.uid === uid ? ' me' : ''}${s.how === 'pick' && isHost() ? ' pk' : ''}${s.how === 'pick' && s.pick === p.uid ? ' chosen' : ''}" data-u="${p.uid}"><i>${i + 1}</i><b>${esc(p.name)}${p.uid === room.host ? ' 👑' : ''}</b>${s.how === 'vol' && p.want ? '<em>🙋 怪盗</em>' : s.how === 'pick' && s.pick === p.uid ? '<em>🎩 怪盗</em>' : ''}</div>`).join('');
  for (let i = pl.length; i < MAX; i++) h += `<div class="m empty"><i>·</i><b>あき</b></div>`;
  $('mem').innerHTML = h;
  $('wlist').textContent = wl.length ? '👁 観戦：' + wl.map(p => p.name).join('・') : '';
}
$('mem').onclick = e => {
  const m = e.target.closest('.m[data-u]'); if (!m || !isHost() || room.set?.how !== 'pick') return;
  net.update(net.R(`${rid}/set`), { pick: m.dataset.u });
};
function renderRoom() {
  const host = isHost(), s = room.set || {};
  $('rcode').textContent = rid;
  renderMembers();
  seg($('how'), HOW, s.how || 'vol', k => net.update(net.R(`${rid}/set`), { how: k }), !host);
  const pl = present().filter(p => !p.watch), wants = pl.filter(p => p.want);
  const nCops = Math.max(1, pl.length - 1), pieces = R.piecesFor(nCops);
  const per = nCops >= pieces ? (nCops === pieces ? '1人1コマ' : '何人かで1コマを相談') : `1人で${pieces / nCops === Math.floor(pieces / nCops) ? pieces / nCops : '1〜' + Math.ceil(pieces / nCops)}コマ`;
  $('hownote').innerHTML = (s.how === 'vol' ? `「怪盗やりたい」の人${wants.length ? '(' + esc(wants.map(p => p.name).join('・')) + ')' : ''}からくじ。だれもいなければ全員からくじ。`
    : s.how === 'rot' ? `もう一回するたびに、怪盗がとなりの人へ。${room.last ? '前の怪盗：' + esc(room.players?.[room.last]?.name || '?') : ''}`
      : host ? 'メンバーを押して、怪盗を指名してください。' : '管理者が怪盗を指名します。')
    + `<br>刑事は${nCops}人 → コマ${pieces}つ(${per})`;
  const me = room.players?.[uid];
  $('want').hidden = s.how !== 'vol';
  $('want').textContent = me?.want ? '🙋 怪盗やりたい！(取り消す)' : '🙋 怪盗やりたい！';
  $('want').classList.toggle('on', !!me?.want);
  $('go').hidden = !host;
  $('gowait').textContent = host ? (pl.length < 2 ? '2人からスタートできます' : 'みんなそろったら、スタート') : '管理者のスタートを待っています';
  $('go').disabled = pl.length < 2;
}
$('want').onclick = () => { const me = room?.players?.[uid]; net.update(net.R(`${rid}/players/${uid}`), { want: me?.want ? 0 : 1 }); };
$('go').onclick = () => startOnline();

async function startOnline() {
  if (!isHost()) return;
  const s = room.set || {}, pl = present().filter(p => !p.watch).slice(0, MAX);
  if (pl.length < 2) { toast('2人からスタートできます'); return; }
  // 怪盗を決める
  let thief;
  if (s.how === 'pick' && pl.some(p => p.uid === s.pick)) thief = s.pick;
  else if (s.how === 'rot') { const i = pl.findIndex(p => p.uid === room.last); thief = pl[(i + 1) % pl.length].uid; }
  else { const w = pl.filter(p => p.want); const from = w.length ? w : pl; thief = from[Math.floor(Math.random() * from.length)].uid; }
  const cops = pl.filter(p => p.uid !== thief), n = R.piecesFor(cops.length);
  const ctrl = Array.from({ length: n }, () => ({}));
  if (cops.length >= n) cops.forEach((p, j) => { ctrl[j % n][p.uid] = 1; });
  else for (let i = 0; i < n; i++) ctrl[i][cops[i % cops.length].uid] = 1;
  const names = Object.fromEntries(pl.map(p => [p.uid, p.name]));
  const g0 = R.newGame(n), now = net.serverNow();
  await net.update(net.R(rid), {
    last: thief,
    game: { id: String(now), thief, names, ctrl, n, phase: 'start', turn: 0, deadline: now + (R.RULES.startSec + 8) * 1000, cops: g0.cops, log: [], moves: null, movers: null, over: null, route: null },
  });
}

// ---- 対戦中 ----
function liveG(gm) {
  return { turn: gm.turn || 0, cops: arr(gm.cops).map(c => ({ ...c, used: c.used || { walk: 0, bus: 0, train: 0 } })), log: arr(gm.log).map(e => ({ ...e, trs: arr(e.trs), asks: e.asks || {}, cops: arr(e.cops) })), over: gm.over || null };
}
function myPieces(gm) { return arr(gm.ctrl).map((c, i) => (c && c[uid] ? i : -1)).filter(i => i >= 0); }
function pieceNames(gm) { return arr(gm.ctrl).map(c => Object.keys(c || {}).map(u => gm.names?.[u] || '?').join('・')); }

function inGame(gm) {
  const role = gm.thief === uid ? 'thief' : myPieces(gm).length ? 'cop' : 'watch';
  const g = liveG(gm);
  if (role === 'thief' && sec && sec.gid === gm.id && sec.start) g.thief = { start: sec.start, pos: sec.pos, steps: arr(sec.steps), dis: sec.dis, dbl: sec.dbl };
  const key = `${gm.id}/${gm.phase}/${gm.turn}`;
  const fresh = key !== lastKey; lastKey = key;
  const prevPhase = V?.phase, prevTurn = V?.g?.turn;
  V = {
    mode: 'online', role, now: net.serverNow, deadline: gm.deadline || 0, mine: role === 'cop' ? myPieces(gm) : [],
    labels: pieceNames(gm), g, phase: gm.phase, thiefName: gm.names?.[gm.thief] || '怪盗', movers: {},
    shared: role === 'cop' && myPieces(gm).some(i => Object.keys(arr(gm.ctrl)[i] || {}).length > 1),
    cands: sec?.gid === gm.id ? arr(sec.cands) : [], reroll: sec?.gid === gm.id ? sec.reroll : 0,
  };
  const mv = gm.moves || {};
  for (const [k, v] of Object.entries(gm.movers || {})) if (mv[k]?.turn === gm.turn) V.movers[+k.slice(1)] = v;
  V.onReroll = () => thiefReroll(room.game);
  V.onStart = node => thiefStart(room.game, node);
  V.onMove = (moves, dis) => thiefMoveOnline(room.game, moves, dis);
  V.onCops = pairs => {
    const up = {};
    for (const [i, t] of pairs) { up[`moves/p${i}`] = { to: t, turn: gm.turn }; up[`movers/p${i}`] = myName(); }
    net.update(net.R(`${rid}/game`), up).catch(e => { console.warn(e); toast('送れませんでした'); });
  };
  if (gm.phase === 'over') {
    if (fresh || $('result').hidden) {
      $('role').hidden = true;
      const res = { ...g, route: arr(gm.route) };
      showResult(res, pieceNames(gm), isHost()
        ? `<button class="btn sub" id="ra">ルームに戻る</button><button class="btn go red" id="rb">もう一回(${esc(HOW.find(h => h[0] === (room.set?.how || 'vol'))[1])})</button>`
        : `<p class="wait">管理者を待っています</p>`,
        () => { if (isHost()) { $('ra').onclick = () => net.update(net.R(rid), { game: null }); $('rb').onclick = () => startOnline(); } });
      show('gscr');
    }
    BackGuard.set('room', leaveRoom);
    return;
  }
  hideResult();
  // 刑事の選んだもの(自分が決定ずみか)
  if (fresh || !sel || prevPhase !== gm.phase || prevTurn !== g.turn) newSel();
  if (role === 'cop' && gm.phase === 'cops') {
    const sent = V.mine.every(i => mv[`p${i}`]?.turn === gm.turn);
    if (sent) sel.sent = true;
  }
  // 聞き込みのお知らせ(刑事が動いたあと)
  if (fresh && gm.phase === 'thief' && g.log.length && g.log[g.log.length - 1].turn === g.turn - 1) tellAsks(g.log[g.log.length - 1].asks);
  // 役が決まった画面
  if (gm.phase === 'start' && shownRole !== gm.id) { shownRole = gm.id; showRole(gm); }
  show('gscr'); renderGame();
  BackGuard.set('game', () => { if (confirm('ルームから出ますか？')) leaveRoom(); });
  if (role === 'thief') referee(gm);
}
function showRole(gm) {
  const me = gm.thief === uid;
  $('wname').textContent = gm.names?.[gm.thief] || '?';
  $('wtop').textContent = me ? '今回の怪盗は…あなた！' : '今回の怪盗は…';
  $('wturns').textContent = R.RULES.turns;
  const names = pieceNames(gm), starts = arr(gm.cops).map(c => c.pos);
  let h = `<h3>🔵 刑事チーム(${Object.keys(gm.names || {}).length - 1}人・コマ${gm.n}つ)</h3>`;
  names.forEach((n, i) => { h += `<div class="r${myPieces(gm).includes(i) ? ' me' : ''}"><i>${i + 1}</i><b>${esc(n)}</b><span>${esc(NM(starts[i]))}から</span></div>`; });
  const mine = myPieces(gm);
  h += `<div class="you">${me ? 'あなたは <b class="th">怪盗</b>。スタートの場所を選ぼう！' : mine.length ? `あなたは <b>刑事${mine.map(i => NUM[i]).join('')}</b>。${esc(NM(starts[mine[0]]))}から出発！` : '観戦します'}</div>`;
  $('team').innerHTML = h;
  $('rolehint').textContent = me ? '' : '怪盗がスタートの場所を選んでいます…';
  $('role').hidden = false;
}
$('roleok').onclick = () => { $('role').hidden = true; };

// ---- 怪盗のスマホが進める(怪盗の居場所は、怪盗にしか見えないため) ----
function fullG(gm) {
  const g = liveG(gm);
  g.thief = { start: sec.start, pos: sec.pos, steps: arr(sec.steps).map(s => ({ ...s })), dis: sec.dis, dbl: sec.dbl };
  return g;
}
async function saveSec(patch) { sec = { ...(sec || {}), ...patch }; await net.set(net.S(`${rid}/${uid}`), sec); }
async function referee(gm) {
  if (busy || gm.thief !== uid || gm.over) return;
  const now = net.serverNow();
  try {
    busy = true;
    if (!sec || sec.gid !== gm.id) {
      const g = R.newGame(gm.n); g.cops = arr(gm.cops);
      await saveSec({ gid: gm.id, cands: R.startCandidates(g), reroll: 1, start: null, pos: null, steps: [], dis: R.RULES.dis, dbl: R.RULES.dbl });
      busy = false; onRoom(); return;
    }
    if (gm.phase === 'start' && now > gm.deadline) {
      const g = liveG(gm); const node = R.cpuThiefStart(g, arr(sec.cands));
      busy = false; await thiefStart(gm, node, true); return;
    }
    if (gm.phase === 'thief' && now > gm.deadline && sec.start) {
      const m = R.cpuThief(fullG(gm));
      busy = false; if (m) await thiefMoveOnline(gm, m.moves, m.dis, true); return;
    }
    if (gm.phase === 'cops' && sec.start) {
      const mv = gm.moves || {};
      const all = arr(gm.cops).every((c, i) => mv[`p${i}`]?.turn === gm.turn);
      if (all || now > gm.deadline + 800) await resolveCops(gm);
    }
  } catch (e) { console.warn(e); }
  busy = false;
}
async function thiefReroll(gm) {
  if (!sec?.reroll) return;
  const g = R.newGame(gm.n); g.cops = arr(gm.cops);
  await saveSec({ cands: R.startCandidates(g), reroll: 0 });
  onRoom();
}
async function thiefStart(gm, node, auto) {
  if (busy || gm.phase !== 'start') return;
  busy = true;
  try {
    await saveSec({ start: node, pos: node, steps: [], dis: R.RULES.dis, dbl: R.RULES.dbl });
    await net.update(net.R(`${rid}/game`), { phase: 'thief', turn: 1, deadline: net.serverNow() + R.RULES.thiefSec * 1000 });
    if (auto) toast('時間切れ：スタートを自動で選びました');
  } catch (e) { console.warn(e); toast('送れませんでした'); }
  busy = false;
}
async function thiefMoveOnline(gm, moves, dis, auto) {
  if (busy || gm.phase !== 'thief') return;
  busy = true;
  try {
    const g = fullG(gm);
    R.thiefMove(g, moves, dis);
    await saveSec({ pos: g.thief.pos, steps: g.thief.steps, dis: g.thief.dis, dbl: g.thief.dbl });
    await net.update(net.R(`${rid}/game`), { log: g.log, phase: 'cops', moves: null, movers: null, deadline: net.serverNow() + R.RULES.copSec * 1000 });
    if (auto) toast('時間切れ：自動で逃げました');
  } catch (e) { console.warn(e); toast('そこへは行けません'); newSel(); renderGame(); }
  busy = false;
}
async function resolveCops(gm) {
  const g = fullG(gm), mv = gm.moves || {};
  const tg = g.cops.map((c, i) => { const m = mv[`p${i}`]; return m?.turn === gm.turn && m.to !== 'stay' ? m.to : null; });
  R.copsMove(g, tg);
  const up = { cops: g.cops, log: g.log, turn: g.turn, moves: null, movers: null };
  if (g.over) Object.assign(up, { phase: 'over', over: g.over, route: R.routeOf(g.thief), deadline: 0 });
  else Object.assign(up, { phase: 'thief', deadline: net.serverNow() + R.RULES.thiefSec * 1000 });
  await net.update(net.R(`${rid}/game`), up);
}

// ---- 遊び方 ----
function howto() {
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'howto';
  ov.innerHTML = `<div class="card"><h2>📖 LAST ORDER の遊び方</h2>
  <p>怪盗1人と刑事チームの追いかけっこ。舞台は横浜・大倉山のまわり。</p>
  <ul><li>怪盗は、刑事に見えないように逃げる。<b>${R.RULES.turns}ターン(ラストオーダー)</b>まで逃げ切れば怪盗の勝ち。</li>
  <li>刑事は、怪盗と同じマスに止まれば<b>逮捕</b>！</li>
  <li>1ターン：怪盗がこっそり動く → 刑事がみんな同時に動く。</li>
  <li>怪盗が使った乗り物(🚶 徒歩・🚌 バス・🚃 電車)は、みんなに見える。<b>${R.RULES.reveal.join('・')}ターン目</b>は、居場所も見える。</li>
  <li>刑事のきっぷ：徒歩は何回でも。バス${R.RULES.bus}回・電車${R.RULES.train}回まで(コマごと)。</li>
  <li>怪盗の切り札：🎭 変装(乗り物をかくす)・⚡ 2回移動(1ターンに2マス)。</li>
  <li>🍺 聞き込み：刑事がお店のマスに止まると、怪盗が最近(${R.RULES.ask}ターン以内)そこを通ったかわかる。</li>
  <li>怪盗は刑事のいるマスには入れない。まわりを全部ふさがれたら、刑事の勝ち。</li></ul>
  <button class="bigbtn blue" id="hclose">とじる</button></div>`;
  document.body.appendChild(ov);
  $('hclose').onclick = () => ov.remove();
}
document.querySelector('.foot a[href="howto.html"]')?.addEventListener('click', e => { e.preventDefault(); howto(); });

// ---- はじめ ----
$('nm').value = LS.get('lo_name') || '';
$('rid').value = LS.get('lo_last') || '';
renderSoloRole();
BackGuard.set('home');
setInterval(() => { if (V && V.deadline && V.phase !== 'over') renderTurnBox(); }, 500);
const back = LS.get('lo_room');
if (back && LS.get('lo_name')) joinRoom(back, true);
// テスト用
window.__lo = { startSolo, get V() { return V; }, get solo() { return solo; }, R };
