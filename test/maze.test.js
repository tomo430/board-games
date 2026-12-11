// 実行: node test/maze.test.js
const assert = require('assert');
const { Maze, think } = require('../js/maze.js');
{ // 横の壁は上下の移動を、縦の壁は左右の移動をふさぐ。重なり・交差は置けない
  const g = new Maze(5); g.hw[0] = 1;
  assert(!g.open(0, 0, 0, 1) && !g.open(1, 0, 0, 1) && g.open(2, 0, 0, 1) && g.open(0, 0, 1, 0));
  assert(!g.fits(0, 1) && !g.fits(1, 0) && g.fits(0, 2) && g.fits(1, 1));
  const h = new Maze(5); h.vw[5] = 1;
  assert(!h.open(1, 1, 1, 0) && !h.open(1, 2, 1, 0) && h.open(1, 0, 1, 0));
  assert(!h.fits(1, 1) && !h.fits(1, 9) && !h.fits(0, 5) && h.fits(1, 13));
}
{ // 飛び越し・斜めはなし。相手のいるマスには進めない
  const g = new Maze(5); g.pos = [12, 13];
  assert.deepStrictEqual(g.steps(0).sort((a, b) => a - b), [7, 11, 17]);
  const h = new Maze(5); h.pos = [0, 1]; h.hw[0] = 1; h.left = [0, 0]; // 角に閉じこめられたら動けない
  assert.deepStrictEqual(h.steps(0), []); assert.strictEqual(require('../js/maze.js').think(h, 0, 2), -1);
}
for (let t = 0; t < 300; t++) { // ランダムに打っても、両者に必ず道が残る
  const n = [5, 7, 9][t % 3], g = new Maze(n); let p = t & 1;
  for (let k = 0; k < 300; k++) {
    const acts = [...g.steps(p), ...g.walls(p)];
    if (!acts.length) { p ^= 1; continue; } // パス
    const { won } = g.play(acts[Math.random() * acts.length | 0], p);
    assert(g.far(0) < 99 && g.far(1) < 99);
    if (won) break;
    p ^= 1;
  }
}
{ const g = new Maze(5); g.pos = [17, 10]; assert.strictEqual(think(g, 0, 2), 22); } // 1歩で勝てるなら勝つ
console.log('ok');
