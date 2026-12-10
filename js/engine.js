// 「N個並べたら勝ち」系ゲームの盤とCPU。画面には依存しない（Nodeでもテスト可能）。
(function (root) {
  const WIN = 1e6;

  class Board {
    // w,h: 盤の大きさ  k: 並べる数  n: プレイヤー数  gravity: 下に落ちるか
    constructor({ w, h, k, n, gravity }) {
      Object.assign(this, { w, h, k, n, gravity });
      this.size = w * h;
      this.cells = new Int8Array(this.size).fill(-1);
      this.lines = [];
      this.through = Array.from({ length: this.size }, () => []);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
          const ex = x + dx * (k - 1), ey = y + dy * (k - 1);
          if (ex >= w || ey >= h || ey < 0) continue;
          const line = Array.from({ length: k }, (_, i) => (y + dy * i) * w + x + dx * i);
          line.forEach(c => this.through[c].push(this.lines.length));
          this.lines.push(line);
        }
      this.cnt = new Uint8Array(this.lines.length * n); // 各ラインの各プレイヤーの石数
      this.tot = new Uint8Array(this.lines.length);
      this.score = new Float64Array(n);
      this.weight = { 4: [0, 1, 8, 50, 0], 5: [0, 1, 8, 50, 400, 0] }[k];
      this.count = 0;
    }

    get full() { return this.count === this.size; }

    // 落下ありの盤で、その列の置けるマス。満杯なら -1
    drop(col) {
      for (let y = this.h - 1; y >= 0; y--) if (this.cells[y * this.w + col] < 0) return y * this.w + col;
      return -1;
    }

    _shift(cell, p, sign) { // 石を置く前の状態を基準に評価値を差分更新
      const { n, cnt, tot, score, weight } = this;
      for (const l of this.through[cell]) {
        const t = tot[l], b = l * n;
        if (cnt[b + p] === t) score[p] += sign * (weight[t + 1] - weight[t]);
        else for (let q = 0; q < n; q++) if (cnt[b + q] === t) { score[q] -= sign * weight[t]; break; }
      }
    }

    place(cell, p) { // 勝ちなら true
      this._shift(cell, p, 1);
      let won = false;
      for (const l of this.through[cell]) {
        this.tot[l]++;
        if (++this.cnt[l * this.n + p] === this.k) won = true;
      }
      this.cells[cell] = p; this.count++;
      return won;
    }

    remove(cell) {
      const p = this.cells[cell];
      for (const l of this.through[cell]) { this.tot[l]--; this.cnt[l * this.n + p]--; }
      this.cells[cell] = -1; this.count--;
      this._shift(cell, p, -1);
    }

    winningCells(p) {
      const s = new Set();
      this.lines.forEach((line, l) => { if (this.cnt[l * this.n + p] === this.k) line.forEach(c => s.add(c)); });
      return [...s];
    }

    // そのマスの価値。自分の完成 > 相手の完成を阻止 > 形の良さ
    value(cell, p) {
      const { n, k, cnt, tot } = this;
      let v = 0;
      for (const l of this.through[cell]) {
        const t = tot[l], b = l * n;
        if (t === 0) { v += 1; continue; }
        if (cnt[b + p] === t) { v += t === k - 1 ? 1e7 : this.weight[t + 1] * 1.2; continue; }
        for (let q = 0; q < n; q++) if (cnt[b + q] === t) { v += t === k - 1 ? 1e5 : this.weight[t + 1]; break; }
      }
      return v;
    }

    moves(p, limit) {
      const list = [];
      if (this.gravity) {
        for (let x = 0; x < this.w; x++) { const c = this.drop(x); if (c >= 0) list.push(c); }
      } else {
        for (let c = 0; c < this.size; c++) if (this.cells[c] < 0) list.push(c);
      }
      const mid = (this.w - 1) / 2, midY = (this.h - 1) / 2;
      const scored = list.map(c => ({
        c, v: this.value(c, p) - 0.1 * (Math.abs(c % this.w - mid) + (this.gravity ? 0 : Math.abs((c / this.w | 0) - midY)))
      })).sort((a, b) => b.v - a.v);
      if (!scored.length) return scored;
      if (scored[0].v >= 1e7) return scored.slice(0, 1);             // 勝てる手
      if (scored[0].v >= 1e5) return scored.filter(m => m.v >= 1e5); // 止めないと負ける手
      return scored.slice(0, limit);
    }
  }

  // 自分 対 残り全員 とみなす αβ 探索（2人なら通常のミニマックス）
  function search(board, me, { maxDepth, ms }) {
    const end = Date.now() + ms, n = board.n, limit = board.gravity ? 99 : 9;
    let nodes = 0, stop = false;

    const leaf = () => {
      let v = board.score[me];
      for (let q = 0; q < n; q++) if (q !== me) v -= board.score[q] * (n === 2 ? 1.1 : 0.8);
      return v;
    };
    const go = (depth, p, ply, a, b) => {
      if ((++nodes & 255) === 0 && Date.now() > end) stop = true;
      if (stop) return 0;
      if (board.full) return 0;
      if (depth === 0) return leaf();
      const mine = p === me;
      let best = mine ? -Infinity : Infinity;
      for (const { c } of board.moves(p, limit)) {
        const won = board.place(c, p);
        const v = won ? (mine ? WIN - ply : ply - WIN) : go(depth - 1, (p + 1) % n, ply + 1, a, b);
        board.remove(c);
        if (stop) return 0;
        if (mine) { if (v > best) best = v; if (v > a) a = v; } else { if (v < best) best = v; if (v < b) b = v; }
        if (a >= b) break;
      }
      return best;
    };

    let order = board.moves(me, limit + 3).map(m => m.c), best = order[0];
    if (order.length < 2) return best;
    for (let d = 1; d <= maxDepth && !stop; d++) {
      let a = -Infinity, pick = -1;
      for (const c of order) {
        const won = board.place(c, me);
        const v = won ? WIN : go(d - 1, (me + 1) % n, 1, a, Infinity);
        board.remove(c);
        if (stop) break;
        if (v > a) { a = v; pick = c; }
      }
      if (stop) break;
      best = pick;
      order = [pick, ...order.filter(c => c !== pick)];
      if (Math.abs(a) > WIN / 2) break; // 勝敗が読み切れた
    }
    return best;
  }

  // level: 0 よわい / 1 ふつう / 2 つよい
  function think(board, me, level, rnd = Math.random) {
    if (level === 2) return search(board, me, { maxDepth: 20, ms: 350 });
    const list = board.moves(me, 8);
    if (level === 1) {
      if (list.length > 2 && list[0].v < 1e5 && rnd() < 0.12) return list[rnd() * 3 | 0].c;
      return search(board, me, { maxDepth: 3, ms: 300 });
    }
    // よわい：目の前の勝ち・負けもときどき見落とす
    if (list[0].v >= 1e5 && rnd() < 0.65) return list[0].c;
    const free = [];
    if (board.gravity) { for (let x = 0; x < board.w; x++) { const c = board.drop(x); if (c >= 0) free.push(c); } return free[rnd() * free.length | 0]; }
    return list[rnd() * list.length | 0].c;
  }

  root.BoardEngine = { Board, think };
  // 別スレッド（Web Worker）として読み込まれたときは、盤面を受け取って次の手を返す
  if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
    root.onmessage = ({ data: { id, conf, hist, side, level } }) => {
      const b = new Board(conf);
      hist.forEach(m => b.place(m.c, m.side));
      root.postMessage({ id, c: think(b, side, level) });
    };
  }
  if (typeof module !== 'undefined') module.exports = root.BoardEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
