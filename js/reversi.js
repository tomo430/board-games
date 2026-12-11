// 回るリバーシのルールとCPU。画面には依存しない（Nodeでもテスト可能）。
// 置いて裏返した後、盤の輪（外側から順に並ぶ四角い輪）ごとに、石が1マスずつ回る。
(function (root) {
  const RIGHT = 0, LEFT = 1, ALT = 2, NONE = 3; // 右回り・左回り・交互・なし
  const cache = {};
  function tables(n) { // 盤の大きさごとに1回だけ作る
    if (cache[n]) return cache[n];
    const right = new Int16Array(n * n), left = new Int16Array(n * n); // right[c] = c の石の行き先
    for (let k = 0; k < n / 2; k++) {
      const a = k, b = n - 1 - k, ring = [];
      for (let x = a; x < b; x++) ring.push(a * n + x);
      for (let y = a; y < b; y++) ring.push(y * n + b);
      for (let x = b; x > a; x--) ring.push(b * n + x);
      for (let y = b; y > a; y--) ring.push(y * n + a);
      ring.forEach((c, i) => { const d = ring[(i + 1) % ring.length]; right[c] = d; left[d] = c; });
    }
    const rays = []; // マスごとに、8方向それぞれの並び
    for (let c = 0; c < n * n; c++) {
      const list = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const r = [];
        for (let x = c % n + dx, y = (c / n | 0) + dy; x >= 0 && y >= 0 && x < n && y < n; x += dx, y += dy) r.push(y * n + x);
        if (r.length > 1) list.push(r);
      }
      rays.push(list);
    }
    const still = new Int8Array(n * n), spin = new Int8Array(n * n); // マスの価値（回らない盤 / 回る盤）
    for (let c = 0; c < n * n; c++) {
      const x = Math.min(c % n, n - 1 - c % n), y = Math.min(c / n | 0, n - 1 - (c / n | 0)), lo = Math.min(x, y), hi = Math.max(x, y);
      still[c] = lo === 0 ? (hi === 0 ? 40 : hi === 1 ? -8 : 4) : lo === 1 ? (hi === 1 ? -16 : -2) : 0;
      spin[c] = lo === 0 ? 5 : lo === 1 ? -1 : 0;
    }
    return cache[n] = { right, left, rays, still, spin };
  }

  class Reversi {
    constructor(n, turn, cells) {
      Object.assign(this, { n, turn, t: tables(n) });
      this.cells = cells ? Int8Array.from(cells) : new Int8Array(n * n).fill(-1);
      if (!cells) { const m = n / 2; this.cells[(m - 1) * n + m - 1] = this.cells[m * n + m] = 1; this.cells[(m - 1) * n + m] = this.cells[m * n + m - 1] = 0; }
    }
    flips(c, p) { // c に置いたときに裏返る石。置けなければ空
      const b = this.cells, out = [];
      if (b[c] >= 0) return out;
      for (const r of this.t.rays[c]) {
        let i = 0;
        while (i < r.length && b[r[i]] === 1 - p) i++;
        if (i && i < r.length && b[r[i]] === p) for (let k = 0; k < i; k++) out.push(r[k]);
      }
      return out;
    }
    can(c, p) {
      const b = this.cells;
      if (b[c] >= 0) return false;
      for (const r of this.t.rays[c]) {
        if (b[r[0]] !== 1 - p) continue;
        let i = 1;
        while (i < r.length && b[r[i]] === 1 - p) i++;
        if (i < r.length && b[r[i]] === p) return true;
      }
      return false;
    }
    moves(p) { const l = []; for (let c = 0; c < this.cells.length; c++) if (this.can(c, p)) l.push(c); return l; }
    count(p) { let k = 0; for (const v of this.cells) if (v === p) k++; return k; }
    placed() { let k = -4; for (const v of this.cells) if (v >= 0) k++; return k; }
    // k 手目（0から）に置いた後の回り方。交互は右から
    spin(k) { return this.turn === NONE ? -1 : this.turn === ALT ? k % 2 : this.turn; }
    rotate(dir) {
      const to = dir === RIGHT ? this.t.right : this.t.left, old = this.cells, now = new Int8Array(old.length);
      for (let c = 0; c < old.length; c++) now[to[c]] = old[c];
      this.cells = now;
    }
    place(c, p) { // { flips, dir } を返す。dir が負なら回らない
      const flips = this.flips(c, p), dir = this.spin(this.placed());
      this.cells[c] = p; for (const f of flips) this.cells[f] = p;
      if (dir >= 0) this.rotate(dir);
      return { flips, dir };
    }
  }

  function search(g, me, { maxDepth, ms, rnd }) {
    const end = Date.now() + ms, w = g.turn === NONE ? g.t.still : g.t.spin, size = g.cells.length;
    let nodes = 0, stop = false;
    const diff = (b, p) => { let d = 0; for (let c = 0; c < size; c++) if (b[c] >= 0) d += b[c] === p ? 1 : -1; return d; };
    const mob = p => { let k = 0; for (let c = 0; c < size; c++) if (g.can(c, p)) k++; return k; };
    const leaf = (p, mine) => {
      let v = 0; const b = g.cells;
      for (let c = 0; c < size; c++) if (b[c] >= 0) v += b[c] === p ? w[c] : -w[c];
      return v + 5 * (mine - mob(1 - p));
    };
    const go = (p, d, k, a, z, passed) => {
      if ((++nodes & 127) === 0 && Date.now() > end) stop = true;
      if (stop) return 0;
      const list = g.moves(p);
      if (!list.length) {
        if (passed || !g.moves(1 - p).length) return 10000 * Math.sign(diff(g.cells, p)) + 10 * diff(g.cells, p);
        return -go(1 - p, d, k, -z, -a, true);
      }
      if (d <= 0) return leaf(p, list.length);
      if (d > 1) list.sort((x, y) => w[y] - w[x]);
      let best = -Infinity; const keep = g.cells;
      for (const c of list) {
        g.cells = keep.slice(); g.placed = () => k;
        g.place(c, p);
        const v = -go(1 - p, d - 1, k + 1, -z, -a, false);
        g.cells = keep;
        if (stop) return 0;
        if (v > best) best = v;
        if (v > a) a = v;
        if (a >= z) break;
      }
      return best;
    };
    const k0 = g.placed(), keep = g.cells;
    let order = g.moves(me).map(c => [w[c] + rnd(), c]).sort((x, y) => y[0] - x[0]).map(x => x[1]), best = order[0];
    const empty = size - 4 - k0;
    for (let d = 1; d <= Math.min(maxDepth, empty) && !stop && order.length > 1; d++) {
      let a = -Infinity, pick = -1;
      for (const c of order) {
        g.cells = keep.slice(); g.placed = () => k0;
        g.place(c, me);
        const v = -go(1 - me, d - 1, k0 + 1, -Infinity, -a, false);
        g.cells = keep;
        if (stop) break;
        if (v > a) { a = v; pick = c; }
      }
      if (stop) break;
      best = pick; order = [pick, ...order.filter(c => c !== pick)];
    }
    delete g.placed;
    return best;
  }
  // level: 0 よわい / 1 ふつう / 2 つよい
  function think(g, me, level, rnd = Math.random) {
    const l = g.moves(me);
    if (level === 2) return search(g, me, { maxDepth: 60, ms: 400, rnd });
    if (level === 1) return rnd() < .08 ? l[rnd() * l.length | 0] : search(g, me, { maxDepth: 2, ms: 250, rnd });
    if (rnd() < .6) return l[rnd() * l.length | 0];
    return l.reduce((a, c) => g.flips(c, me).length > g.flips(a, me).length ? c : a); // とりあえず多く取る
  }

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope)
    root.onmessage = ({ data: { id, n, turn, cells, side, level } }) => root.postMessage({ id, c: think(new Reversi(n, turn, cells), side, level) });
  root.ReversiEngine = { Reversi, think, RIGHT, LEFT, ALT, NONE };
  if (typeof module !== 'undefined') module.exports = root.ReversiEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
