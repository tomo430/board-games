// 「かさねてサンモク」のルールとCPU。画面には依存しない（Nodeでもテスト可能）。
// 手は 1つの数 = from * 9 + to。from 0〜2 は手持ち（小・中・大）、3〜11 は盤のマス 0〜8
(function (root) {
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const MASK = LINES.map(l => l.reduce((m, c) => m | 1 << c, 0));
  const HAS = new Uint8Array(512), BITS = new Uint8Array(512), T3 = new Int32Array(512); // 3つ並びか / 個数 / 3進表現
  for (let m = 0; m < 512; m++) {
    HAS[m] = MASK.some(l => (m & l) === l) ? 1 : 0;
    for (let c = 0; c < 9; c++) if (m >> c & 1) { BITS[m]++; T3[m] += 3 ** c; }
  }
  const CELLS = [4, 0, 2, 6, 8, 1, 3, 5, 7]; // 中央・角から調べる

  class Cups {
    constructor() {
      this.o = new Int32Array(6); // o[プレイヤー*3 + 大きさ] = 置かれているマスのビット
      this.seen = new Map(); this.repeat = 0;
    }
    stock(p, s) { return 2 - BITS[this.o[p * 3 + s]]; }
    top(c) { // 一番上のコップ [持ち主, 大きさ]。空なら null
      for (let s = 2; s >= 0; s--) for (let p = 0; p < 2; p++) if (this.o[p * 3 + s] >> c & 1) return [p, s];
      return null;
    }
    visible(p) { // 上から見えているマス
      const o = this.o, a = p * 3, L = o[2] | o[5], M = L | o[1] | o[4];
      return o[a + 2] | o[a + 1] & ~L | o[a] & ~M;
    }
    free(s) { // 大きさ s を置けるマス
      const o = this.o; let m = 0;
      for (let t = s; t < 3; t++) m |= o[t] | o[t + 3];
      return ~m & 511;
    }
    size(from) { return from < 3 ? from : this.top(from - 3)[1]; }
    targets(from) { // from のコップを置けるマスの一覧
      const m = this.free(this.size(from));
      return CELLS.filter(c => m >> c & 1 && c !== from - 3);
    }
    moves(p) {
      const list = [], o = this.o;
      for (let s = 2; s >= 0; s--) {
        const to = this.free(s), on = o[p * 3 + s] & this.free(s + 1); // 上に何も載っていないものだけ動かせる
        if (this.stock(p, s)) for (const c of CELLS) if (to >> c & 1) list.push(s * 9 + c);
        for (const f of CELLS) if (on >> f & 1) for (const c of CELLS) if (to >> c & 1) list.push((f + 3) * 9 + c);
      }
      return list;
    }
    _flip(m, p, s) { // 置く・戻すの両方に使える
      const from = m / 9 | 0;
      this.o[p * 3 + s] ^= 1 << m % 9 | (from > 2 ? 1 << from - 3 : 0);
    }
    // 打ったあとの勝者。持ち上げて相手の3つ並びが現れたら、自分が並んでいても相手の勝ち
    winner(p) { return HAS[this.visible(1 - p)] ? 1 - p : HAS[this.visible(p)] ? p : -1; }
    key(p) {
      const o = this.o, t = s => T3[o[s]] + 2 * T3[o[s + 3]];
      return (t(0) + 19683 * (t(1) + 19683 * t(2))) * 2 + p;
    }
    place(m, p) { // 勝者の番号。決まらなければ -1
      this._flip(m, p, this.size(m / 9 | 0));
      const k = this.key(1 - p), n = (this.seen.get(k) || 0) + 1;
      this.seen.set(k, n); this.repeat = n;
      return this.winner(p);
    }
    get full() { return this.repeat >= 3; } // 同じ局面が3回で引き分け
    winningCells(p) {
      const v = this.visible(p);
      return [...new Set(LINES.filter((_, i) => (v & MASK[i]) === MASK[i]).flat())];
    }
  }

  const WIN = 10000, SLOTS = 1 << 19;
  let tk, tv, td, tf, tm; // 置換表（調べた局面の記録）
  function search(b, me, { maxDepth, ms, rnd }) {
    if (!tk) { tk = new Float64Array(SLOTS); tv = new Int16Array(SLOTS); td = new Int8Array(SLOTS); tf = new Int8Array(SLOTS); tm = new Int16Array(SLOTS); }
    tk.fill(-1);
    const end = Date.now() + ms; let nodes = 0, stop = false;
    const size = (m, p) => { const f = m / 9 | 0; if (f < 3) return f; const o = b.o, a = p * 3; return o[a + 2] >> f - 3 & 1 ? 2 : o[a + 1] >> f - 3 & 1 ? 1 : 0; };
    const worth = (me, op) => {
      let v = 0;
      for (const l of MASK) {
        const x = BITS[me & l], y = BITS[op & l];
        if (!y) v += x === 2 ? 7 : x; else if (!x) v -= y === 2 ? 7 : y;
      }
      return v;
    };
    const leaf = p => {
      const x = b.visible(p), y = b.visible(1 - p), o = b.o, a = p * 3, z = 3 - a;
      const hid = (v, i) => BITS[(o[i] | o[i + 1]) & ~v]; // 隠されたコップは不利
      return worth(x, y) + 3 * (hid(y, z) - hid(x, a)) + (x >> 4 & 1) * 2 - (y >> 4 & 1) * 2;
    };
    const go = (p, depth, ply, a, z) => {
      if ((++nodes & 1023) === 0 && Date.now() > end) stop = true;
      if (stop) return 0;
      if (!depth) return leaf(p);
      const k = b.key(p), h = k % SLOTS; let first = -1; const a0 = a;
      if (tk[h] === k) {
        first = tm[h];
        if (td[h] >= depth) {
          let v = tv[h]; if (v > WIN / 2) v -= ply; else if (v < -WIN / 2) v += ply;
          if (tf[h] === 0 || tf[h] === 1 && v >= z || tf[h] === -1 && v <= a) return v;
        }
      }
      const list = b.moves(p);
      if (first >= 0) { const i = list.indexOf(first); if (i > 0) { list.splice(i, 1); list.unshift(first); } }
      let best = -Infinity, pick = -1;
      for (const m of list) {
        const s = size(m, p);
        b._flip(m, p, s);
        const w = b.winner(p), v = w === p ? WIN - ply : w >= 0 ? ply - WIN : -go(1 - p, depth - 1, ply + 1, -z, -a);
        b._flip(m, p, s);
        if (stop) return 0;
        if (v > best) { best = v; pick = m; }
        if (v > a) a = v;
        if (a >= z) break;
      }
      tk[h] = k; td[h] = depth; tm[h] = pick; tf[h] = best >= z ? 1 : best <= a0 ? -1 : 0;
      tv[h] = best > WIN / 2 ? best + ply : best < -WIN / 2 ? best - ply : best;
      return best;
    };
    let order = b.moves(me).map(m => [rnd(), m]).sort((x, y) => x[0] - y[0]).map(x => x[1]), best = order[0];
    for (let d = 1; d <= maxDepth && !stop; d++) {
      let a = -Infinity, pick = -1;
      for (const m of order) {
        const s = size(m, me);
        b._flip(m, me, s);
        const w = b.winner(me), v = w === me ? WIN : w >= 0 ? -WIN : -go(1 - me, d - 1, 1, -Infinity, -a);
        b._flip(m, me, s);
        if (stop) break;
        if (v > a) { a = v; pick = m; }
      }
      if (stop) break;
      if (a < -WIN / 2 && d > 1) break; // 負けが読めたら、一番長く粘れる手（前回の手）のまま
      best = pick;
      order = [pick, ...order.filter(m => m !== pick)];
      if (a > WIN / 2) break;
    }
    return best;
  }

  // level: 0 よわい / 1 ふつう / 2 つよい
  function think(b, me, level, rnd = Math.random) {
    if (level === 2) return search(b, me, { maxDepth: 40, ms: 350, rnd });
    const after = m => { const s = b.size(m / 9 | 0); b._flip(m, me, s); const w = b.winner(me); b._flip(m, me, s); return w; };
    const list = b.moves(me), win = list.filter(m => after(m) === me), safe = list.filter(m => after(m) !== 1 - me);
    const any = l => l[rnd() * l.length | 0];
    if (level === 1) return !win.length && safe.length && rnd() < .12 ? any(safe) : search(b, me, { maxDepth: 2, ms: 200, rnd });
    if (win.length && rnd() < .65) return any(win);
    return any(safe.length ? safe : list);
  }

  // 別スレッド（Web Worker）として読み込まれたときは、棋譜を受け取って次の手を返す
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = ({ data: { id, hist, side, level } }) => {
      const b = new Cups();
      hist.forEach(m => b.place(m.c, m.side));
      root.postMessage({ id, c: think(b, side, level) });
    };
  }
  root.CupsEngine = { Cups, think };
  if (typeof module !== 'undefined') module.exports = root.CupsEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
