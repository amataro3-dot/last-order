// LAST ORDER の地図を描く(SVG)。地図のデータは map.js。
// 画面の大きさ(size: { w, h })をもらうと、マスの位置をその形に合わせてのばす(マスと文字の大きさは変えない)。
import { NODES, EDGES, W, H, RIVER, PARKS, LINE_COLOR } from './map.js?v=4';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAD = 6;   // 紙のまわり
export const VIEW = `${-PAD} ${-PAD} ${W + PAD * 2} ${H + PAD * 2}`;
// 画面の大きさから viewBox(1 = 画面の1px)
export function viewFor(size) {
  if (!size || size.w < 50 || size.h < 50) return VIEW;
  return `${-PAD} ${-PAD} ${size.w} ${size.h}`;
}

// 画びょう
export function pin(x, y, c, sc = 1, label = '') {
  return `<g class="pin" transform="translate(${x + 10},${y - 5}) scale(${sc})"><ellipse cx="2" cy="7" rx="4" ry="1.6" fill="rgba(0,0,0,.3)"/>`
    + `<line x1="0" y1="0" x2="1.5" y2="6" stroke="#888" stroke-width="1.2"/>`
    + `<circle r="5.5" fill="${c}" stroke="rgba(0,0,0,.35)"/><circle cx="-1.6" cy="-1.8" r="1.6" fill="rgba(255,255,255,.7)"/>`
    + (label ? `<text x="7" y="-5" font-size="9.5" font-weight="900" fill="#fff" stroke="${c}" stroke-width="3" paint-order="stroke">${esc(label)}</text>` : '')
    + `</g>`;
}

// o: { size, rings: [id], sel, cops: [{ id, label, dim, dx, color }], thief, thiefGlow, route: [id], routeN, routeSeen: Set, routeFaint, routeNoNum,
//      asks: { id: true/false }, stamp: id, labels: { id: 'A' } }
export function mapSvg(o = {}) {
  const PW = o.size && o.size.w >= 50 ? o.size.w - PAD * 2 : W;
  const PH = o.size && o.size.h >= 50 ? o.size.h - PAD * 2 : H;
  const kx = PW / W, ky = PH / H;
  const X = x => +(x * kx).toFixed(1), Y = y => +(y * ky).toFixed(1);
  const P = id => ({ x: X(NODES[id].x), y: Y(NODES[id].y) });

  let s = `<defs><pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f5edd6"/><circle cx="1" cy="1" r=".6" fill="#e6dbbd"/><circle cx="4" cy="3.5" r=".5" fill="#ece2c6"/></pattern></defs>`;
  s += `<g transform="rotate(-.5 ${PW / 2} ${PH / 2})"><rect x="2" y="3" width="${PW}" height="${PH}" fill="rgba(0,0,0,.28)"/><rect width="${PW}" height="${PH}" fill="url(#paper)" stroke="#d9cdb0"/>`;
  s += `<clipPath id="pc"><rect width="${PW}" height="${PH}"/></clipPath><g clip-path="url(#pc)">`;
  s += `<polyline points="${RIVER.map(([x, y]) => X(x) + ',' + Y(y)).join(' ')}" fill="none" stroke="#9fc7e3" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<text x="${X(292)}" y="${Y(30)}" font-size="9.5" fill="#4d86ad" font-weight="700" transform="rotate(-5 ${X(292)} ${Y(30)})">鶴見川</text>`;
  for (const p of PARKS) s += `<ellipse cx="${X(p.x)}" cy="${Y(p.y)}" rx="${(p.rx * Math.min(kx, ky * 1.1)).toFixed(1)}" ry="${(p.ry * Math.min(ky, kx * 1.1)).toFixed(1)}" fill="${p.c}"/>`;
  // 線(徒歩 → バス → 電車の順に重ねる)
  const L = e => { const a = P(e.a), b = P(e.b); return `x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"`; };
  for (const e of EDGES) if (e.t === 'walk') s += `<line ${L(e)} stroke="#5a5048" stroke-width="1.4" stroke-dasharray="2.5 2.5"/>`;
  for (const e of EDGES) if (e.t === 'bus') s += `<line ${L(e)} stroke="#2f9e57" stroke-width="3" stroke-linecap="round" opacity=".85"/>`;
  for (const e of EDGES) if (e.t === 'train') s += `<line ${L(e)} stroke="${LINE_COLOR[e.line]}" stroke-width="4.6" stroke-linecap="round"/>`;
  // 足あと
  if (o.route?.length) {
    const n = o.routeN ?? o.route.length - 1;
    for (let i = 0; i < n; i++) { const a = P(o.route[i]), b = P(o.route[i + 1]); s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#d62c2c" stroke-width="3.2" stroke-linecap="round" opacity="${o.routeFaint ? .5 : 1}"/>`; }
  }
  if (o.thiefGlow) { const t = P(o.thiefGlow); s += `<circle cx="${t.x}" cy="${t.y}" r="22" fill="rgba(214,44,44,.18)"/>`; }
  // マス
  for (const [id, n] of Object.entries(NODES)) {
    const { x, y } = P(id), r = 10;
    let g = '';
    if (n.kind === 'shop') g = `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6b73c" stroke="#7a4a12" stroke-width="1.4"/>`;
    else if (n.kind === 'st') g = `<rect x="${x - r}" y="${y - r * .8}" width="${r * 2}" height="${r * 1.6}" rx="2" fill="#fff" stroke="#222" stroke-width="1.6"/>`;
    else g = `<rect x="${x - r * .75}" y="${y - r * .75}" width="${r * 1.5}" height="${r * 1.5}" transform="rotate(45 ${x} ${y})" fill="#e9e2cf" stroke="#555" stroke-width="1.3"/>`;
    const hw = n.name.length * (/^[\x00-\x7f]+$/.test(n.name) ? 2.9 : 4.9);   // 名前のはばの半分(だいたい)
    if (n.lab === 'l') g += `<text x="${x - r - 3}" y="${y + 3.5}" font-size="9.5" text-anchor="end" class="lab">${esc(n.name)}</text>`;
    else if (n.lab === 'r') g += `<text x="${x + r + 3}" y="${y + 3.5}" font-size="9.5" class="lab">${esc(n.name)}</text>`;
    else g += `<text x="${Math.min(Math.max(x, hw + 3), PW - hw - 3)}" y="${n.lab === 'u' ? y - r - 4 : y + r + 10}" font-size="9.5" text-anchor="middle" class="lab">${esc(n.name)}</text>`;
    s += `<g class="node" data-id="${id}">${g}<circle cx="${x}" cy="${y}" r="19" fill="transparent"/></g>`;
  }
  // 足あとの番号
  if (o.route?.length && !o.routeNoNum) {
    const n = o.routeN ?? o.route.length - 1;
    for (let i = 0; i <= n; i++) {
      const p = P(o.route[i]), red = i === 0 || o.routeSeen?.has(i);
      s += `<g transform="translate(${p.x - 16},${p.y - 16})"><circle r="8.5" fill="${red ? '#d62c2c' : '#fff'}" stroke="#d62c2c" stroke-width="2"/><text y="3.6" font-size="10" text-anchor="middle" font-weight="900" fill="${red ? '#fff' : '#d62c2c'}">${i === 0 ? 'S' : i}</text></g>`;
    }
  }
  // 聞き込みの結果
  for (const [id, yes] of Object.entries(o.asks || {})) {
    const p = P(id);
    s += `<g transform="translate(${p.x + 12},${p.y + 4})"><rect x="-2" y="-9" width="${yes ? 46 : 38}" height="14" rx="7" fill="${yes ? '#d62c2c' : '#6b6b6b'}"/><text x="${yes ? 21 : 17}" y="1.5" font-size="9" text-anchor="middle" fill="#fff" font-weight="900">${yes ? '👣 通った' : '✕ いない'}</text></g>`;
  }
  // 行けるマスの輪
  for (const id of o.rings || []) { const p = P(id); s += `<circle class="ring" cx="${p.x}" cy="${p.y}" r="17" fill="${id === o.sel ? (o.ringFill || 'rgba(176,42,120,.2)') : 'none'}" stroke="${o.ringColor || '#b02a78'}" stroke-width="${id === o.sel ? 3 : 2.2}" stroke-dasharray="${id === o.sel ? '0' : '4 3'}"/>`; }
  if (o.labels) for (const [id, t] of Object.entries(o.labels)) { const p = P(id); s += `<g transform="translate(${p.x - 26},${p.y - 24})"><circle r="10" fill="#b02a78"/><text y="4" font-size="11" text-anchor="middle" fill="#fff" font-weight="900">${esc(t)}</text></g>`; }
  s += `</g></g>`;
  // 刑事の動き(選んでいるとき): もとの場所から行き先へ点線
  for (const [a, b] of o.moves || []) { const p = P(a), q = P(b); s += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="#2a6fdb" stroke-width="2.4" stroke-dasharray="5 3"/><circle cx="${p.x}" cy="${p.y}" r="13" fill="none" stroke="#2a6fdb" stroke-width="1.6" stroke-dasharray="3 3"/>`; }
  // 画びょう
  for (const c of o.cops || []) { if (!NODES[c.id]) continue; const p = P(c.id); s += `<g opacity="${c.dim ? .45 : 1}">${pin(p.x + (c.dx || 0), p.y, c.color || '#2a6fdb', c.big ? 1.35 : 1, c.label)}</g>`; }
  if (o.thief) { const p = P(o.thief); s += pin(p.x, p.y, '#d62c2c', 1.35); }
  if (o.stamp) { const p = P(o.stamp); s += `<g transform="translate(${Math.min(p.x + 30, PW - 120)},${p.y - 10}) rotate(-14)"><rect x="-6" y="-26" width="104" height="40" rx="6" fill="rgba(255,255,255,.6)" stroke="#d62c2c" stroke-width="4"/><text x="46" y="6" font-size="26" font-weight="900" fill="#d62c2c" text-anchor="middle">逮捕！</text></g>`; }
  return s;
}
