// 実行: node test/reversi.test.js
const assert = require('assert');
const { Reversi, think } = require('../js/reversi.js');

for (const n of [6, 8, 10]) { // 回転：右→左で元に戻る。輪の長さ分回すと一周する
  const g = new Reversi(n, 0, Array.from({ length: n * n }, (_, c) => c % 3 - 1)), a = [...g.cells];
  g.rotate(0); assert.notDeepStrictEqual([...g.cells], a);
  g.rotate(1); assert.deepStrictEqual([...g.cells], a);
  const h = new Reversi(n, 0, new Array(n * n).fill(-1)); h.cells[0] = 1;
  h.rotate(0); assert.strictEqual(h.cells[1], 1); // 左上の角は右へ
  for (let i = 1; i < 4 * (n - 1); i++) h.rotate(0);
  assert.strictEqual(h.cells[0], 1);
}
// 回らない8×8の、局面の数（知られている値）
const perft = (g, p, d) => { if (!d) return 1; const l = g.moves(p); let k = 0; for (const c of l) { const keep = g.cells.slice(); g.place(c, p); k += perft(g, 1 - p, d - 1); g.cells = keep; } return k; };
assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map(d => perft(new Reversi(8, 3), 0, d)), [4, 12, 56, 244, 1396, 8200]);
for (let i = 0; i < 400; i++) { // ランダム対局：石の数が1つずつ増え、置ける手の判定が一致する
  const n = [6, 8, 10][i % 3], g = new Reversi(n, i % 4); let p = 0, pass = 0, k = 0;
  while (pass < 2) {
    const l = g.moves(p);
    for (let c = 0; c < n * n; c++) assert.strictEqual(l.includes(c), g.flips(c, p).length > 0);
    if (!l.length) { pass++; p ^= 1; continue; }
    pass = 0;
    const { dir } = g.place(l[Math.random() * l.length | 0], p);
    assert.strictEqual(dir, [0, 1, k % 2, -1][i % 4]);
    assert.strictEqual(g.placed(), ++k); p ^= 1;
  }
}
{ const g = new Reversi(8, 2), keep = [...g.cells], c = think(g, 0, 2); assert(g.moves(0).includes(c)); assert.deepStrictEqual([...g.cells], keep); }
console.log('ok');
