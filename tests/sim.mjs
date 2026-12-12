// CPU 同士で何回も遊ばせて、勝ち負けの割合を見る道具。last-order のフォルダで `node tests/sim.mjs` と打つ。
// 数字(rules.js の RULES)やマス(map.js)を変えたら、これで半々に近いか確かめる。
// ほかに、ルールのきまり(逮捕・聞き込み・怪盗は刑事のマスに入れない)も確かめる。
import * as R from '../rules.js?v=2';
import { NODES, ADJ, EDGES } from '../map.js?v=2';

let bad = 0;
const ok = (c, msg) => { if (!c) { bad++; console.log('NG:', msg); } };

// 地図: 全部のマスがつながっている・同じ線が2本ない
const ids = Object.keys(NODES);
ok(ids.every(a => ids.every(b => R.DIST[a][b] != null)), '行けないマスがある');
const seen = new Set();
for (const e of EDGES) { const k = [e.a, e.b].sort().join('-') + e.t; ok(!seen.has(k), '同じ線が2本: ' + k); seen.add(k); }

// ルールのきまり
{
  const g = R.newGame(3);
  R.setStart(g, 'bairin');
  ok(R.thiefOptions(g).every(o => !R.copPositions(g).includes(o.to)), '怪盗が刑事のマスに入れる');
  R.thiefMove(g, [{ to: 'kinen', tr: 'walk' }], false);
  ok(g.log[0].trs[0] === 'walk' && g.log[0].seen === null, '1ターン目の記録がおかしい');
  g.cops[0].pos = 'glory';
  R.copsMove(g, ['kinen', null, null]);
  ok(g.over && g.over.win === 'cops' && g.over.by === 0, '同じマスに止まったのに逮捕にならない');
}
{
  const g = R.newGame(3);
  R.setStart(g, 'glory');
  R.thiefMove(g, [{ to: 'okura', tr: 'walk' }], true);
  ok(g.log[0].trs[0] === '?', '変装しても乗り物が見える');
  ok(g.thief.dis === R.RULES.dis - 1, '変装の回数が減らない');
  const r = R.copsMove(g, ['elm', null, null]);
  ok(!r.over, 'まだ終わらないはず');
  g.cops[1].pos = 'elm';
  R.thiefMove(g, [{ to: 'lemon', tr: 'walk' }], false);
  const r2 = R.copsMove(g, [null, 'muddys', null]);
  ok(r2.asks.muddys === false, '聞き込み(通っていない)がおかしい');
  ok(R.passedRecently(g, 'okura') === true, '聞き込み(通った)がおかしい');
}

// CPU 同士
const N = +(process.argv[2] || 1000);
for (const n of [3, 4]) {
  let cw = 0, turns = 0; const why = {};
  for (let s = 1; s <= N; s++) {
    const g = R.simulate(n, s);
    if (g.over.win === 'cops') { cw++; turns += g.over.turn; }
    why[g.over.why] = (why[g.over.why] || 0) + 1;
  }
  console.log(`刑事${n}コマ: 刑事の勝ち ${(cw / N * 100).toFixed(1)}%(捕まえた平均 ${(turns / Math.max(cw, 1)).toFixed(1)}ターン)`, why);
}
console.log(bad ? `NG が ${bad} こ` : 'OK: ルールのきまり');
process.exit(bad ? 1 : 0);
