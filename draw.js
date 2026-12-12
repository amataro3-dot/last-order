// LAST ORDER の地図を描く(SVG)。地図のデータは map.js。
import { NODES, EDGES, W, H, RIVER, PARKS, LINE_COLOR } from './map.js?v=1';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAD = 8;  // 紙のまわり
export const VIEW = `${-PAD} ${-PAD} ${W + PAD * 2} ${H + PAD * 2}`;

// 画びょう
export function pin(x, y, c, sc = 1, label = '') {
  return `<g class="pin" transform="translate(${x + 10},${y - 5}) scale(${sc})"><ellipse cx="2" cy="7" rx="4" ry="1.6" fill="rgba(0,0,0,.3)"/>`
    + `<line x1="0" y1="0" x2="1.5" y2="6" stroke="#888" stroke-width="1.2"/>`
    + `<circle r="5.5" fill="${c}" stroke="rgba(0,0,0,.35)"/><circle cx="-1.6" cy="-1.8" r="1.6" fill="rgba(255,255,255,.7)"/>`
    + (label ? `<text x="7" y="-5" font-size="9.5" font-weight="900" fill="#fff" stroke="${c}" stroke-width="3" paint-order="stroke">${esc(label)}</text>` : '')
    + `</g>`;
}

function nodeSvg(id, n) {
  const { x, y, kind } = n, r = 10;
  let s = '';
  if (kind === 'shop') s = `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6b73c" stroke="#7a4a12" stroke-width="1.4"/>`;
  else if (kind === 'st') s = `<rect x="${x - r}" y="${y - r * .8}" width="${r * 2}" height="${r * 1.6}" rx="2" fill="#fff" stroke="#222" stroke-width="1.6"/>`;
  else s = `<rect x="${x - r * .75}" y="${y - r * .75}" width="${r * 1.5}" height="${r * 1.5}" transform="rotate(45 ${x} ${y})" fill="#e9e2cf" stroke="#555" stroke-width="1.3"/>`;
  const hw = n.name.length * (/^[\x00-\x7f]+$/.test(n.name) ? 2.9 : 4.9);   // 名前のはばの半分(だいたい)
  if (n.lab === 'l') s += `<text x="${x - r - 3}" y="${y + 3.5}" font-size="9.5" text-anchor="end" class="lab">${esc(n.name)}</text>`;
  else if (n.lab === 'r') s += `<text x="${x + r + 3}" y="${y + 3.5}" font-size="9.5" class="lab">${esc(n.name)}</text>`;
  else s += `<text x="${Math.min(Math.max(x, hw + 3), W - hw - 3)}" y="${n.lab === 'u' ? y - r - 4 : y + r + 10}" font-size="9.5" text-anchor="middle" class="lab">${esc(n.name)}</text>`;
  return `<g class="node" data-id="${id}">${s}<circle cx="${x}" cy="${y}" r="19" fill="transparent"/></g>`;
}

// o: { rings: [id], sel: id, cops: [{ id, label, dim }], thief: id, thiefGlow, route: [id](足あと), routeSeen: Set(番号), routeN,
//      asks: { id: true/false }, stamp: id, string: id(赤いひものもと) }
export function mapSvg(o = {}) {
  let s = `<defs><pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f5edd6"/><circle cx="1" cy="1" r=".6" fill="#e6dbbd"/><circle cx="4" cy="3.5" r=".5" fill="#ece2c6"/></pattern>`
    + `<marker id="arr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#b02a78"/></marker></defs>`;
  s += `<g transform="rotate(-.6 ${W / 2} ${H / 2})"><rect x="2" y="3" width="${W}" height="${H}" fill="rgba(0,0,0,.28)"/><rect width="${W}" height="${H}" fill="url(#paper)" stroke="#d9cdb0"/>`;
  s += `<clipPath id="pc"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#pc)">`;
  s += `<polyline points="${RIVER.map(p => p.join(',')).join(' ')}" fill="none" stroke="#9fc7e3" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<text x="292" y="30" font-size="9.5" fill="#4d86ad" font-weight="700" transform="rotate(-5 292 30)">鶴見川</text>`;
  for (const p of PARKS) s += `<ellipse cx="${p.x}" cy="${p.y}" rx="${p.rx}" ry="${p.ry}" fill="${p.c}"/>`;
  // 線(徒歩 → バス → 電車の順に重ねる)
  const L = e => `x1="${NODES[e.a].x}" y1="${NODES[e.a].y}" x2="${NODES[e.b].x}" y2="${NODES[e.b].y}"`;
  for (const e of EDGES) if (e.t === 'walk') s += `<line ${L(e)} stroke="#5a5048" stroke-width="1.4" stroke-dasharray="2.5 2.5"/>`;
  for (const e of EDGES) if (e.t === 'bus') s += `<line ${L(e)} stroke="#2f9e57" stroke-width="3" stroke-linecap="round" opacity=".85"/>`;
  for (const e of EDGES) if (e.t === 'train') s += `<line ${L(e)} stroke="${LINE_COLOR[e.line]}" stroke-width="4.6" stroke-linecap="round"/>`;
  // 足あと
  if (o.route?.length) {
    const n = o.routeN ?? o.route.length - 1;
    for (let i = 0; i < n; i++) { const a = NODES[o.route[i]], b = NODES[o.route[i + 1]]; s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#d62c2c" stroke-width="3.2" stroke-linecap="round" opacity="${o.routeFaint ? .5 : 1}"/>`; }
  }
  if (o.thiefGlow) { const t = NODES[o.thiefGlow]; s += `<circle cx="${t.x}" cy="${t.y}" r="22" fill="rgba(214,44,44,.18)"/>`; }
  for (const [id, n] of Object.entries(NODES)) s += nodeSvg(id, n);
  // 足あとの番号
  if (o.route?.length && !o.routeNoNum) {
    const n = o.routeN ?? o.route.length - 1;
    for (let i = 0; i <= n; i++) {
      const p = NODES[o.route[i]], red = i === 0 || o.routeSeen?.has(i);
      s += `<g transform="translate(${p.x - 16 + (o.routeOff?.[i] || 0)},${p.y - 16})"><circle r="8.5" fill="${red ? '#d62c2c' : '#fff'}" stroke="#d62c2c" stroke-width="2"/><text y="3.6" font-size="10" text-anchor="middle" font-weight="900" fill="${red ? '#fff' : '#d62c2c'}">${i === 0 ? 'S' : i}</text></g>`;
    }
  }
  // 聞き込みの結果
  for (const [id, yes] of Object.entries(o.asks || {})) {
    const p = NODES[id];
    s += `<g transform="translate(${p.x + 12},${p.y + 4})"><rect x="-2" y="-9" width="${yes ? 46 : 38}" height="14" rx="7" fill="${yes ? '#d62c2c' : '#6b6b6b'}"/><text x="${yes ? 21 : 17}" y="1.5" font-size="9" text-anchor="middle" fill="#fff" font-weight="900">${yes ? '👣 通った' : '✕ いない'}</text></g>`;
  }
  // 行けるマスの輪
  for (const id of o.rings || []) { const p = NODES[id]; s += `<circle class="ring" cx="${p.x}" cy="${p.y}" r="17" fill="${id === o.sel ? (o.ringFill || 'rgba(176,42,120,.2)') : 'none'}" stroke="${o.ringColor || '#b02a78'}" stroke-width="${id === o.sel ? 3 : 2.2}" stroke-dasharray="${id === o.sel ? '0' : '4 3'}"/>`; }
  if (o.labels) for (const [id, t] of Object.entries(o.labels)) { const p = NODES[id]; s += `<g transform="translate(${p.x - 30},${p.y - 30})"><circle r="10" fill="#b02a78"/><text y="4" font-size="11" text-anchor="middle" fill="#fff" font-weight="900">${esc(t)}</text></g>`; }
  s += `</g></g>`;
  // 画びょう
  for (const c of o.cops || []) { const p = NODES[c.id]; if (p) s += `<g opacity="${c.dim ? .45 : 1}">${pin(p.x + (c.dx || 0), p.y, c.color || '#2a6fdb', 1, c.label)}</g>`; }
  if (o.thief) { const p = NODES[o.thief]; s += pin(p.x, p.y, '#d62c2c', 1.35); }
  if (o.stamp) { const p = NODES[o.stamp]; s += `<g transform="translate(${Math.min(p.x + 30, W - 120)},${p.y - 10}) rotate(-14)"><rect x="-6" y="-26" width="104" height="40" rx="6" fill="rgba(255,255,255,.6)" stroke="#d62c2c" stroke-width="4"/><text x="46" y="6" font-size="26" font-weight="900" fill="#d62c2c" text-anchor="middle">逮捕！</text></g>`; }
  return s;
}
