// 「はしわたし」のルールとCPU。画面には依存しない（Nodeでもテスト可能）。
// (2k+1)×(2k+1) の格子。赤の点は (x奇数, y偶数)、青の点は (x偶数, y奇数)。
// 棒を置ける場所は内側の (x+y が偶数) の点で、そこに赤か青の棒が1本だけ入る（だから交差しない）。
//   (奇,奇)：赤なら縦、青なら横 / (偶,偶)：赤なら横、青なら縦
// 赤は上の辺 (y=0) から下の辺 (y=2k) へ、青は左の辺 (x=0) から右の辺 (x=2k) へ点をつなげば勝ち。
(function (root) {
  const cache = {};
  function tables(k) {
    if (cache[k]) return cache[k];
    const L = 2 * k + 1, spots = [];
    for (let y = 1; y < L - 1; y++) for (let x = 1; x < L - 1; x++) if ((x + y) % 2 === 0) spots.push(y * L + x);
    // 棒の両端の点。ends[p][s] = [a, b]
    const ends = [0, 1].map(p => spots.map(c => {
      const x = c % L, y = c / L | 0, odd = x % 2 === 1, vert = p === 0 ? odd : !odd;
      return vert ? [c - L, c + L] : [c - 1, c + 1];
    }));
    const at = new Map(); // 点 → その点につながる [棒の番号, 反対側の点]
    for (let p = 0; p < 2; p++) ends[p].forEach(([a, b], s) => {
      for (const [u, v] of [[a, b], [b, a]]) { const key = p * L * L + u; if (!at.has(key)) at.set(key, []); at.get(key).push([s, v]); }
    });
    const starts = [[], []];
    for (let x = 1; x < L; x += 2) starts[0].push(x);               // 赤：上の辺
    for (let y = 1; y < L; y += 2) starts[1].push(y * L);           // 青：左の辺
    const end = [c => (c / L | 0) === L - 1, c => c % L === L - 1];
    return cache[k] = { L, spots, ends, link: (p, c) => at.get(p * L * L + c) || [], starts, end };
  }

  class Bridge {
    constructor(k, own) {
      this.k = k; this.t = tables(k);
      this.own = own ? Int8Array.from(own) : new Int8Array(this.t.spots.length).fill(-1);
      this.d = new Int16Array(this.t.L * this.t.L); this.from = new Int32Array(this.t.L * this.t.L);
    }
    free() { const l = []; this.own.forEach((v, s) => { if (v < 0) l.push(s); }); return l; }
    // 自分の棒は0歩、空きは1歩、相手の棒は通れない。ゴールまでの最小の本数（道がなければ 99）
    // path を付けると、その道に必要な空きの場所も返す
    need(p, path = false) {
      const { t, d, from, own } = this, N = d.length, dq = new Int32Array(N * 4); d.fill(99);
      let h = N * 2, e = N * 2; // 両端から出し入れできる並び（0歩は前へ、1歩は後ろへ）
      for (const c of t.starts[p]) { d[c] = 0; from[c] = -1; dq[e++] = c; }
      while (h < e) {
        const c = dq[h++];
        if (t.end[p](c)) {
          if (!path) return d[c];
          const out = []; for (let k = c; from[k] >= 0; k = from[k] >> 12) { const st = from[k] & 4095; if (own[st] < 0) out.push(st); }
          return { n: d[c], sticks: out };
        }
        for (const [st, v] of t.link(p, c)) {
          if (own[st] === 1 - p) continue;
          const w = own[st] === p ? 0 : 1;
          if (d[c] + w < d[v]) { d[v] = d[c] + w; from[v] = c << 12 | st; if (w) dq[e++] = v; else dq[--h] = v; }
        }
      }
      return path ? { n: 99, sticks: [] } : 99;
    }
    won(p) { return this.need(p) === 0; }
    winningSticks(p) { // 勝った道の棒
      const { t, own } = this, seen = new Map(), q = [];
      for (const c of t.starts[p]) { seen.set(c, -1); q.push(c); }
      for (let h = 0; h < q.length; h++) {
        const c = q[h];
        if (t.end[p](c)) { const out = []; for (let k = c; seen.get(k) >= 0;) { const [s, u] = seen.get(k + .5); out.push(s); k = u; } return out; }
        for (const [s, v] of t.link(p, c)) if (own[s] === p && !seen.has(v)) { seen.set(v, 0); seen.set(v + .5, [s, c]); q.push(v); }
      }
      return [];
    }
    place(s, p) { this.own[s] = p; return this.won(p); }
  }

  // 電気抵抗で道の通りやすさを測る：自分の棒は電線、空きは抵抗、相手の棒は切れている。
  // 道が多く太いほど抵抗が小さい。両方の抵抗の比が評価になる
  function resist(b, p) {
    const { t, own } = b, L = t.L, nodes = [], idx = new Int16Array(L * L).fill(-1), fixed = new Map();
    for (const [s, [a, c]] of t.ends[p].entries()) for (const v of [a, c]) if (idx[v] < 0 && !fixed.has(v)) {
      const top = p ? v % L === 0 : (v / L | 0) === 0, bot = t.end[p](v);
      if (top) fixed.set(v, 1); else if (bot) fixed.set(v, 0); else { idx[v] = nodes.length; nodes.push(v); }
    }
    const n = nodes.length, A = Array.from({ length: n }, () => new Float64Array(n + 1));
    let flow = 0;
    t.ends[p].forEach(([a, c], s) => {
      if (own[s] === 1 - p) return;
      const g = own[s] === p ? 50 : 1;
      for (const [u, v] of [[a, c], [c, a]]) {
        if (idx[u] < 0) continue;
        A[idx[u]][idx[u]] += g;
        if (idx[v] >= 0) A[idx[u]][idx[v]] -= g; else A[idx[u]][n] += g * fixed.get(v);
      }
    });
    for (let c = 0; c < n; c++) { // ガウスの消去法
      let r = c; for (let k = c + 1; k < n; k++) if (Math.abs(A[k][c]) > Math.abs(A[r][c])) r = k;
      [A[c], A[r]] = [A[r], A[c]];
      const m = A[c][c] || 1e-12;
      for (let k = c + 1; k < n; k++) { const f = A[k][c] / m; if (f) for (let j = c; j <= n; j++) A[k][j] -= f * A[c][j]; }
    }
    const V = new Float64Array(n);
    for (let c = n - 1; c >= 0; c--) { let x = A[c][n]; for (let j = c + 1; j < n; j++) x -= A[c][j] * V[j]; V[c] = A[c][c] ? x / A[c][c] : 0; }
    t.ends[p].forEach(([a, c], s) => { // 上の辺から流れ出る電流
      if (own[s] === 1 - p) return;
      const g = own[s] === p ? 50 : 1, va = fixed.has(a) ? fixed.get(a) : V[idx[a]], vc = fixed.has(c) ? fixed.get(c) : V[idx[c]];
      if (fixed.get(a) === 1) flow += g * (1 - vc); if (fixed.get(c) === 1) flow += g * (1 - va);
    });
    return flow > 1e-9 ? 1 / flow : 1e9;
  }
  const value = (b, p) => Math.log(resist(b, 1 - p) / resist(b, p));
  function best(b, me, rnd, noise) {
    let pick = -1, top = -Infinity;
    for (const s of b.free()) {
      b.own[s] = me;
      const v = (b.won(me) ? 1e9 : value(b, me)) + rnd() * noise;
      b.own[s] = -1;
      if (v > top) { top = v; pick = s; }
    }
    return pick;
  }
  // level: 0 よわい / 1 ふつう / 2 つよい
  function think(b, me, level, rnd = Math.random) {
    if (level === 2) return best(b, me, rnd, .01);
    if (level === 1) return best(b, me, rnd, .9);
    const l = rnd() < .6 ? b.need(me, true).sticks.filter(s => b.own[s] < 0) : b.free();
    const f = l.length ? l : b.free();
    return f[rnd() * f.length | 0];
  }

  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope)
    root.onmessage = ({ data: { id, k, own, side, level } }) => root.postMessage({ id, s: think(new Bridge(k, own), side, level) });
  root.BridgeEngine = { Bridge, think, tables };
  if (typeof module !== 'undefined') module.exports = root.BridgeEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
