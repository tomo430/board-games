// 実行: node test/bridge.test.js
const assert = require('assert');
const { Bridge, think } = require('../js/bridge.js');

for (const k of [3, 4, 5, 7]) {
  const b = new Bridge(k), L = 2 * k + 1;
  assert.strictEqual(b.t.spots.length, 2 * k * k - 2 * k + 1); // 置ける場所の数
  assert.strictEqual(b.need(0), k); assert.strictEqual(b.need(1), k);
  // まっすぐ縦に赤を並べると勝ち
  const col = b.t.spots.map((c, s) => [c, s]).filter(([c]) => c % L === 1 && (c / L | 0) % 2 === 1).map(x => x[1]);
  col.forEach((s, i) => assert.strictEqual(b.place(s, 0), i === col.length - 1));
  assert.strictEqual(b.winningSticks(0).length, k);
  assert.strictEqual(b.need(1), 99); // 赤が渡ったら青は渡れない
}
for (let t = 0; t < 400; t++) { // 盤が埋まるまでに必ずどちらかが勝つ（引き分けがない）
  const k = 3 + t % 4, b = new Bridge(k); let p = t & 1, w = -1;
  for (const s of b.free().sort(() => Math.random() - .5)) { if (b.place(s, p)) { w = p; break; } p ^= 1; }
  assert(w >= 0);
  assert(b.won(w) && !b.won(1 - w));
  assert.strictEqual(new Set(b.winningSticks(w)).size, b.winningSticks(w).length);
  assert(b.winningSticks(w).every(s => b.own[s] === w));
}
{ const b = new Bridge(3); const l = b.need(0, true).sticks; l.slice(0, -1).forEach(s => b.place(s, 0)); const s = think(b, 0, 2); b.place(s, 0); assert(b.won(0)); }
console.log('ok');
