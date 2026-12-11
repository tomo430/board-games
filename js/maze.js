// 「通せんぼ」のルールとCPU。画面には依存しない（Nodeでもテスト可能）。
// プレイヤー0は上の辺から下の辺へ、プレイヤー1は左の辺から右の辺へ進む。
// 壁は2マス分の長さで、マスの間の交点 i（(n-1)×(n-1)個）を中心に横向きか縦向きに置く。
// 手は1つの数：0〜n²-1 はコマの移動先、n²+i は横の壁、n²+(n-1)²+i は縦の壁。
(function (root) {
  const WALLS = { 5: 5, 7: 8, 9: 10 };
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];

  class Maze {
    constructor(n, s) {
      const m = n - 1;
      Object.assign(this, { n, m });
      this.pos = s ? [...s.pos] : [n >> 1, (n >> 1) * n]; // 上の辺の真ん中 / 左の辺の真ん中
      this.left = s ? [...s.left] : [WALLS[n], WALLS[n]];
      this.hw = s ? Uint8Array.from(s.hw) : new Uint8Array(m * m);
      this.vw = s ? Uint8Array.from(s.vw) : new Uint8Array(m * m);
      this.dist = new Int16Array(n * n); this.q = new Int16Array(n * n); this.from = new Int16Array(n * n);
    }
    save() { return { pos: [...this.pos], left: [...this.left], hw: [...this.hw], vw: [...this.vw] }; }
    // (x,y) から (dx,dy) の隣へ進めるか（壁と盤の外）
    open(x, y, dx, dy) {
      const { n, m, hw, vw } = this, X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= n || Y >= n) return false;
      if (dy) { const r = dy > 0 ? y : Y; return !(x < m && hw[r * m + x]) && !(x > 0 && hw[r * m + x - 1]); }
      const c = dx > 0 ? x : X; return !(y < m && vw[y * m + c]) && !(y > 0 && vw[(y - 1) * m + c]);
    }
    goal(p, c) { return p ? c % this.n === this.n - 1 : (c / this.n | 0) === this.n - 1; }
    // 壁だけを見た、ゴールまでの最短の歩数（コマは無視）。道がなければ 99。path を付けると道のマスを返す
    far(p, path = false) {
      const { n, dist, q, from } = this; dist.fill(-1);
      let h = 0, t = 0; q[t++] = this.pos[p]; dist[this.pos[p]] = 0; from[this.pos[p]] = -1;
      while (h < t) {
        const c = q[h++], x = c % n, y = c / n | 0;
        if (this.goal(p, c)) { if (!path) return dist[c]; const out = []; for (let k = c; k >= 0; k = from[k]) out.push(k); return out.reverse(); }
        for (const [dx, dy] of DIRS) if (this.open(x, y, dx, dy)) { const d = c + dy * n + dx; if (dist[d] < 0) { dist[d] = dist[c] + 1; from[d] = c; q[t++] = d; } }
      }
      return path ? null : 99;
    }
    steps(p) { // コマの動ける先：上下左右の1マス。壁の向こうと、相手のコマがいるマスには進めない
      const { n } = this, c = this.pos[p], o = this.pos[1 - p], x = c % n, y = c / n | 0, out = [];
      for (const [dx, dy] of DIRS) { const d = c + dy * n + dx; if (this.open(x, y, dx, dy) && d !== o) out.push(d); }
      return out;
    }
    fits(v, i) { // 壁が重なったり交差したりしないか（道がふさがるかは見ない）
      const { m, hw, vw } = this, x = i % m;
      if (hw[i] || vw[i]) return false;
      return v ? !(i >= m && vw[i - m]) && !(i + m < m * m && vw[i + m]) : !(x > 0 && hw[i - 1]) && !(x < m - 1 && hw[i + 1]);
    }
    canWall(p, v, i) {
      if (!this.left[p] || !this.fits(v, i)) return false;
      const w = v ? this.vw : this.hw; w[i] = 1;
      const ok = this.far(0) < 99 && this.far(1) < 99; w[i] = 0;
      return ok;
    }
    walls(p) { const out = [], k = this.m * this.m, N = this.n * this.n; if (this.left[p]) for (let v = 0; v < 2; v++) for (let i = 0; i < k; i++) if (this.canWall(p, v, i)) out.push(N + v * k + i); return out; }
    decode(a) { const N = this.n * this.n, k = this.m * this.m; return a < N ? { step: a } : { v: a >= N + k ? 1 : 0, i: (a - N) % k }; }
    play(a, p) { // 手を打つ。won と、元に戻す back を返す
      const d = this.decode(a);
      if ('step' in d) { const was = this.pos[p]; this.pos[p] = a; return { won: this.goal(p, a), back: () => { this.pos[p] = was; } }; }
      (d.v ? this.vw : this.hw)[d.i] = 1; this.left[p]--;
      return { won: false, back: () => { (d.v ? this.vw : this.hw)[d.i] = 0; this.left[p]++; } };
    }
    blockers(p) { // 相手の最短の道をふさぐ壁だけを候補にする（全部を調べると重いので）
      const path = this.far(1 - p, true), { n, m } = this, k = m * m, N = n * n, set = new Set();
      if (!this.left[p] || !path) return [];
      for (let j = 0; j + 1 < path.length; j++) {
        const a = path[j], b = path[j + 1], x = Math.min(a % n, b % n), y = Math.min(a / n | 0, b / n | 0);
        if (a % n === b % n) { for (const ix of [x - 1, x]) if (ix >= 0 && ix < m) set.add(N + y * m + ix); }
        else for (const iy of [y - 1, y]) if (iy >= 0 && iy < m) set.add(N + k + iy * m + x);
      }
      return [...set].filter(a => { const d = this.decode(a); return this.canWall(p, d.v, d.i); });
    }
  }

  const WIN = 1000;
  // 相手との歩数の差。壁の残りも少し。+5 は手番を持っている分
  const score = (g, p) => (g.far(1 - p) - g.far(p)) * 10 + (g.left[p] - g.left[1 - p]) * 2 + 5;
  function search(g, me, { depth, ms, rnd, noise }) {
    const end = Date.now() + ms; let stop = false, nodes = 0;
    const order = p => {
      const was = g.pos[p], s = g.steps(p).map(c => { g.pos[p] = c; const d = g.far(p); g.pos[p] = was; return [d, c]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      return [...s.slice(0, 2), ...g.blockers(p), ...s.slice(2)];
    };
    const go = (p, d, a, z, ply) => {
      if ((++nodes & 63) === 0 && Date.now() > end) stop = true;
      if (stop) return 0;
      if (!d) return score(g, p);
      let best = -Infinity;
      for (const act of order(p)) {
        const { won, back } = g.play(act, p);
        const v = won ? WIN - ply : -go(1 - p, d - 1, -z, -a, ply + 1);
        back();
        if (stop) return 0;
        if (v > best) best = v; if (v > a) a = v; if (a >= z) break;
      }
      return best === -Infinity ? score(g, p) - 3 : best; // 何もできないときはパス
    };
    let pick = null;
    for (let d = 1; d <= depth && !stop; d++) {
      let a = -Infinity, best = null;
      for (const act of order(me)) {
        const { won, back } = g.play(act, me);
        const v = won ? WIN * 2 : -go(1 - me, d - 1, -Infinity, -a, 1) + rnd() * noise;
        back();
        if (stop) break;
        if (v > a) { a = v; best = act; }
      }
      if (stop) break;
      pick = best;
      if (a > WIN / 2) break;
    }
    return pick ?? order(me)[0] ?? -1; // -1 はパス
  }
  // level: 0 よわい / 1 ふつう / 2 つよい
  function think(g, me, level, rnd = Math.random) {
    if (level === 2) return search(g, me, { depth: 3, ms: 450, rnd, noise: .5 });
    if (level === 1) return search(g, me, { depth: 1, ms: 250, rnd, noise: 6 });
    const path = g.far(me, true), steps = g.steps(me);
    if (!steps.length) { const w = g.walls(me); return w.length ? w[rnd() * w.length | 0] : -1; }
    if (g.left[me] && rnd() < .2) { const b = g.blockers(me); if (b.length) return b[rnd() * b.length | 0]; }
    if (steps.includes(path[1]) && rnd() < .75) return path[1];
    const was = g.pos[me]; let best = steps[0], bd = 99; // 相手を飛び越す場合などは、ゴールに近づく先を選ぶ
    for (const c of steps) { g.pos[me] = c; const d = g.far(me) + rnd() * 1.5; if (d < bd) { bd = d; best = c; } }
    g.pos[me] = was;
    return best;
  }

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope)
    root.onmessage = ({ data: { id, n, s, side, level } }) => root.postMessage({ id, a: think(new Maze(n, s), side, level) });
  root.MazeEngine = { Maze, think, WALLS };
  if (typeof module !== 'undefined') module.exports = root.MazeEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
