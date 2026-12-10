// 実行: node test/cups.test.js
const assert = require('assert');
const { Cups, think } = require('../js/cups.js');
const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

// 重ねた山を配列で持つ素朴な実装と突き合わせる
for (let g = 0; g < 3000; g++) {
  const b = new Cups(), st = Array.from({ length: 9 }, () => []), hand = [[2, 2, 2], [2, 2, 2]];
  const top = c => st[c][st[c].length - 1], fits = (c, s) => !top(c) || top(c)[1] < s;
  const line = p => L.some(l => l.every(c => top(c) && top(c)[0] === p));
  for (let t = 0, p = 0; t < 60; t++, p ^= 1) {
    const legal = [];
    for (let to = 0; to < 9; to++) {
      for (let s = 0; s < 3; s++) if (hand[p][s] && fits(to, s)) legal.push(s * 9 + to);
      for (let f = 0; f < 9; f++) if (f !== to && top(f) && top(f)[0] === p && fits(to, top(f)[1])) legal.push((f + 3) * 9 + to);
    }
    assert.deepStrictEqual([...b.moves(p)].sort((x, y) => x - y), legal.sort((x, y) => x - y));
    assert(legal.length);
    const m = legal[Math.random() * legal.length | 0], from = m / 9 | 0;
    if (from < 3) { hand[p][from]--; st[m % 9].push([p, from]); } else st[m % 9].push(st[from - 3].pop());
    const w = b.place(m, p);
    assert.strictEqual(w, line(1 - p) ? 1 - p : line(p) ? p : -1);
    for (let c = 0; c < 9; c++) assert.deepStrictEqual(b.top(c), top(c) || null);
    for (let s = 0; s < 3; s++) assert.strictEqual(b.stock(p, s), hand[p][s]);
    if (w >= 0) break;
  }
}
{ // 大を持ち上げて相手の3つ並びが現れたら、自分が並んでも負け
  const b = new Cups();
  b.o.set([0, 0, 1 | 1 << 4 | 0, 1 | 2 | 4, 0, 0]); // 赤の大: 0と4 / 青の小: 0,1,2（0は赤の下）
  assert.deepStrictEqual(b.top(0), [0, 2]);
  assert.strictEqual(b.place(3 * 9 + 8, 0), 1);
}
for (const lv of [1, 2]) { // 勝てる手を取る
  const b = new Cups(); b.place(2 * 9, 0); b.place(0 * 9 + 8, 1); b.place(2 * 9 + 1, 0); b.place(0 * 9 + 7, 1);
  assert.strictEqual(think(b, 0, lv, () => .5) % 9, 2);
}
console.log('ok');
