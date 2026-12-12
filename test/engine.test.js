// 実行: node test/engine.test.js
const assert = require('assert');
const { Board, think } = require('../js/engine.js');

const naive = (b, p) => { // 素朴な勝敗判定と突き合わせる
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let i = 0;
    for (; i < b.k; i++) { const X = x + dx * i, Y = y + dy * i; if (X >= b.w || Y < 0 || Y >= b.h || b.cells[Y * b.w + X] !== p) break; }
    if (i === b.k) return true;
  }
  return false;
};

for (const cfg of [{ w: 7, h: 6, k: 4, n: 2, gravity: true }, { w: 9, h: 9, k: 4, n: 4, gravity: false }, { w: 13, h: 13, k: 5, n: 3, gravity: false }]) {
  for (let g = 0; g < 300; g++) {
    const b = new Board(cfg), hist = []; let p = 0;
    while (!b.full) {
      const free = [...b.cells.keys()].filter(c => b.cells[c] < 0 && (!b.gravity || b.drop(c % b.w) === c));
      const c = free[Math.random() * free.length | 0];
      const won = b.place(c, p); hist.push(c);
      assert.strictEqual(won === 1, naive(b, p));
      if (won) break;
      p = (p + 1) % b.n;
    }
    while (hist.length) b.remove(hist.pop());
    assert(b.score.every(v => v === 0) && b.cnt.every(v => v === 0) && b.tot.every(v => v === 0));
  }
}
{ // 勝てる手を取り、相手の完成を止める
  const b = new Board({ w: 7, h: 6, k: 4, n: 2, gravity: true });
  [35, 36, 37].forEach(c => b.place(c, 0));
  assert.strictEqual(think(b, 0, 2), 38);
  assert.strictEqual(think(b, 1, 2), 38);
}
console.log('ok');
{ // 特殊ルール：3つ以上つながったら負け。すき間を埋めてk個にしたら勝ち
  const mk = k => new Board({ w: 9, h: 9, k, n: 2, gravity: false, three: true });
  let b = mk(4); assert.deepStrictEqual([0, 1, 2].map(c => b.place(c, 0)), [0, 0, 2]);
  b = mk(4); [0, 1, 3].forEach(c => b.place(c, 0)); assert.strictEqual(b.place(2, 0), 1);
  b = mk(5); [0, 1, 3].forEach(c => b.place(c, 0)); assert.strictEqual(b.place(2, 0), 2);
  b = mk(5); [0, 1, 3, 4].forEach(c => b.place(c, 0)); assert.strictEqual(b.place(2, 0), 1);
  b = mk(4); [0, 1].forEach(c => b.place(c, 0)); assert(b.suicide(2, 0) && !b.moves(0, 99).some(m => m.c === 2)); // CPUは自分から負けない
}
{ // 特殊ルール：重力反転。反転後もコマが浮かず、取り消すと元に戻る
  for (let g = 0; g < 200; g++) {
    const b = new Board({ w: 7, h: 6, k: 4, n: 2, gravity: true, flip: 5 }), hist = []; let p = 0;
    while (!b.full) { const free = [...Array(7).keys()].map(x => b.drop(x)).filter(c => c >= 0); const c = free[Math.random() * free.length | 0]; hist.push(c); if (b.place(c, p)) break; p ^= 1; }
    for (let x = 0; x < 7; x++) { let seen = false; for (let y = 0; y < 6; y++) { if (b.cells[y * 7 + x] >= 0) seen = true; else assert(!seen); } }
    while (hist.length) b.remove(hist.pop());
    assert(b.cells.every(v => v < 0) && b.cnt.every(v => v === 0));
  }
}
