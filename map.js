// LAST ORDER の地図(マスとつなぎ方)。マスを足す・消す・動かすときは、このファイルだけ直せばよい。
// 画面の位置 x・y は、紙の地図(はば 382 × 高さ 612)の上の位置。東西南北の並びは本物どおり、外側は近くに寄せてある。
// lab: 名前を書く場所(なし = 下、'l' = 左、'r' = 右、'u' = 上)
// kind: shop = お店(オレンジの丸・聞き込みできる) / st = 駅(白い四角) / mark = 目印(ひし形)
export const W = 382, H = 612;

export const NODES = {
  muddys:   { name: "Muddy's",       kind: 'shop', x: 196, y: 326 },
  glory:    { name: 'Glory',         kind: 'shop', x: 222, y: 222 },
  peace:    { name: 'Bar Peace',     kind: 'shop', x: 168, y: 178 },
  laulau:   { name: 'ラウラウ',       kind: 'shop', x: 212, y: 150 },
  nonoya:   { name: '野々家',         kind: 'shop', x: 118, y: 392 },
  shige:    { name: 'Shigetomi',     kind: 'shop', x: 304, y: 274 },
  barbie:   { name: 'ばぁびぃ',       kind: 'shop', x: 144, y: 294 },
  katsu:    { name: 'かつのや',       kind: 'shop', x: 150, y: 342 },
  raiya:    { name: '来家',           kind: 'shop', x: 278, y: 410 },
  bulls:    { name: 'ブルズ',         kind: 'shop', x: 318, y: 368 },
  hilite:   { name: 'はいらいと',     kind: 'shop', x: 240, y: 374 },
  niha:     { name: '28',            kind: 'shop', x: 38,  y: 112 },
  yakiniku: { name: '焼肉大倉山',     kind: 'shop', x: 326, y: 110 },
  okura:    { name: '大倉山駅',       kind: 'st',   x: 240, y: 276 },
  kikuna:   { name: '菊名駅',         kind: 'st',   x: 250, y: 540 },
  shinyoko: { name: '新横浜駅',       kind: 'st',   x: 108, y: 526 },
  kitashin: { name: '北新横浜駅',     kind: 'st',   x: 88,  y: 330 },
  nippa:    { name: '新羽駅',         kind: 'st',   x: 44,  y: 166 },
  kodukue:  { name: '小机駅',         kind: 'st',   x: 26,  y: 540 },
  kishine:  { name: '岸根公園',       kind: 'st',   x: 150, y: 590, lab: 'l' },
  elm:      { name: 'エルム通り',     kind: 'mark', x: 172, y: 256, lab: 'u' },
  lemon:    { name: 'レモンロード',   kind: 'mark', x: 274, y: 320 },
  kinen:    { name: '記念館',         kind: 'mark', x: 268, y: 158 },
  bairin:   { name: '梅林',           kind: 'mark', x: 262, y: 96 },
  kuyaku:   { name: '区役所',         kind: 'mark', x: 318, y: 452 },
  morooka:  { name: '師岡熊野神社',   kind: 'mark', x: 316, y: 178 },
  futao:    { name: '太尾堤緑道',     kind: 'mark', x: 168, y: 112 },
  tressa:   { name: 'トレッサ横浜',   kind: 'mark', x: 356, y: 214 },
  nakayato: { name: '仲谷戸',         kind: 'mark', x: 358, y: 298 },
  stadium:  { name: '日産スタジアム', kind: 'mark', x: 56,  y: 452, lab: 'r' },
  arena:    { name: '横浜アリーナ',   kind: 'mark', x: 162, y: 474 },
  nippabr:  { name: '新羽橋',         kind: 'mark', x: 118, y: 84 },
  kikkou:   { name: '亀甲橋',         kind: 'mark', x: 30,  y: 404 },
  shinohara:{ name: '篠原池',         kind: 'mark', x: 212, y: 580 },
  library:  { name: '港北図書館',     kind: 'mark', x: 298, y: 502 },
  kikunaike:{ name: '菊名池公園',     kind: 'mark', x: 300, y: 584, lab: 'u' },
  myorenji: { name: '妙蓮寺駅',       kind: 'st',   x: 356, y: 572 },
  ramen:    { name: 'ラーメン博物館', kind: 'mark', x: 98,  y: 492, lab: 'l' },
  police:   { name: '港北警察署',     kind: 'mark', x: 176, y: 424 },
  futaominami:{ name: '太尾南公園',   kind: 'mark', x: 66,  y: 374 },
  taru:     { name: '樽町公園',       kind: 'mark', x: 360, y: 76 },
};

// 🚶 徒歩
const WALK = [
  ['okura', 'muddys'], ['okura', 'glory'], ['okura', 'elm'], ['okura', 'lemon'], ['muddys', 'elm'],
  ['elm', 'barbie'], ['barbie', 'katsu'], ['katsu', 'nonoya'], ['nonoya', 'kitashin'],
  ['glory', 'kinen'], ['kinen', 'bairin'], ['bairin', 'peace'], ['peace', 'laulau'], ['laulau', 'futao'],
  ['lemon', 'shige'], ['shige', 'morooka'], ['morooka', 'tressa'],
  ['lemon', 'hilite'], ['hilite', 'raiya'], ['raiya', 'bulls'], ['bulls', 'kuyaku'], ['kuyaku', 'library'], ['library', 'kikuna'],
  ['tressa', 'nakayato'], ['nakayato', 'kuyaku'], ['nakayato', 'bulls'], ['nakayato', 'morooka'],
  ['futao', 'nippabr'], ['nippabr', 'nippa'], ['nippa', 'niha'],
  ['shinyoko', 'arena'], ['shinyoko', 'stadium'],
  ['kodukue', 'stadium'], ['stadium', 'kikkou'], ['kikkou', 'nippa'], ['stadium', 'kitashin'],
  ['kishine', 'shinohara'], ['shinohara', 'kikuna'],
  ['yakiniku', 'morooka'], ['yakiniku', 'okura'], ['yakiniku', 'bairin'],
  // 2026-12-12 に足した(マスを増やして、道を輪にする)
  ['kikuna', 'kikunaike'], ['kikunaike', 'myorenji'],
  ['shinyoko', 'ramen'], ['ramen', 'arena'], ['ramen', 'stadium'],
  ['arena', 'police'], ['police', 'futaominami'], ['futaominami', 'kitashin'], ['futaominami', 'nonoya'],
  ['yakiniku', 'taru'], ['taru', 'tressa'],
  ['katsu', 'muddys'], ['hilite', 'muddys'], ['bulls', 'lemon'], ['peace', 'elm'], ['shige', 'yakiniku'],
];
// 🚌 バス(本物の市営バス 41・6・104系統をもとに)
const BUS = [
  ['shinyoko', 'okura'], ['okura', 'nippa'],                  // 41系統
  ['okura', 'tressa'],                                        // 6系統
  ['shinyoko', 'arena'], ['arena', 'kuyaku'], ['kuyaku', 'nakayato'], ['nakayato', 'tressa'], // 104系統
];
// 🚃 電車(線の色)
const TRAIN = [
  ['kikuna', 'okura', 'toyoko'], ['myorenji', 'kikuna', 'toyoko'],
  ['kikuna', 'shinyoko', 'yokohama'], ['shinyoko', 'kodukue', 'yokohama'],
  ['kishine', 'shinyoko', 'blue'], ['shinyoko', 'kitashin', 'blue'], ['kitashin', 'nippa', 'blue'],
];
export const LINE_COLOR = { toyoko: '#e8403a', yokohama: '#8fc31f', blue: '#1e73be' };
export const LINE_NAME = { toyoko: '東横線', yokohama: 'JR横浜線', blue: 'ブルーライン' };

export const EDGES = [
  ...WALK.map(([a, b]) => ({ a, b, t: 'walk' })),
  ...BUS.map(([a, b]) => ({ a, b, t: 'bus' })),
  ...TRAIN.map(([a, b, line]) => ({ a, b, t: 'train', line })),
];

// 鶴見川(画面の上の折れ線)と、公園・池(だ円)。飾りなので、ゲームには関係ない
export const RIVER = [[-8, 466], [30, 404], [70, 258], [100, 150], [118, 84], [200, 58], [300, 44], [390, 36]];
export const PARKS = [
  { x: 262, y: 128, rx: 42, ry: 48, c: '#cfe3b8' },  // 大倉山公園
  { x: 58, y: 458, rx: 36, ry: 26, c: '#cfe3b8' },   // 新横浜公園
  { x: 150, y: 590, rx: 32, ry: 18, c: '#cfe3b8' },  // 岸根公園
  { x: 212, y: 580, rx: 18, ry: 11, c: '#9fc7e3' },  // 篠原池
];

// 刑事のスタート(コマの数だけ前から使う)
export const COP_STARTS = ['muddys', 'kikuna', 'shinyoko', 'nippa'];

// となりのマス: ADJ[id] = [{ to, t, line }]
export const ADJ = {};
for (const id of Object.keys(NODES)) ADJ[id] = [];
for (const e of EDGES) {
  if (!NODES[e.a] || !NODES[e.b]) throw new Error('map.js: ないマス ' + e.a + ' / ' + e.b);
  ADJ[e.a].push({ to: e.b, t: e.t, line: e.line });
  ADJ[e.b].push({ to: e.a, t: e.t, line: e.line });
}
