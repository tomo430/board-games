// 「通せんぼ」の画面。盤は最初に1回だけ描き、コマは位置を動かすだけ、壁は置いたときに1本足すだけ。
{
  const { Maze, think } = MazeEngine, { beep, hush } = Sound;
  const C = 40, G = 12, P = 14, K = C * .76; // マス / 溝 / 枠 / コマ（SVGの単位）
  const COL = ['#d92f1c', '#1761b8'], WHERE = ['下の辺へ', '右の辺へ'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const size = n => n * C + (n - 1) * G + P * 2;
  const pct = (v, n) => `${v / size(n) * 100}%`;
  const box = (el, [x, y, w, h], n) => { el.style.cssText = `left:${pct(x, n)};top:${pct(y, n)};width:${pct(w, n)};height:${pct(h, n)}`; };
  const cellXY = (c, n) => [P + c % n * (C + G), P + (c / n | 0) * (C + G)];
  const wallBox = (v, i, n) => { // 壁の四角 [x, y, w, h]
    const m = n - 1, x = P + i % m * (C + G), y = P + (i / m | 0) * (C + G);
    return v ? [x + C, y, G, 2 * C + G] : [x, y + C, 2 * C + G, G];
  };
  function board(n, extra = '') { // シンプルな盤：マスと、ゴールの辺の色
    const W = size(n), cells = Array.from({ length: n * n }, (_, c) => {
      const [x, y] = cellXY(c, n), row = (c / n | 0) === n - 1, col = c % n === n - 1;
      return `<rect x="${x}" y="${y}" width="${C}" height="${C}" rx="5" fill="${row && col ? '#eadcea' : row ? '#f8d4cc' : col ? '#cfe0f5' : '#fffaf0'}"/>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${W}" aria-hidden="true"><rect width="${W}" height="${W}" rx="16" fill="#3c3452"/>
      <path d="M${P} ${W - 5}H${W - P}" stroke="${COL[0]}" stroke-width="6" stroke-linecap="round"/><path d="M${W - 5} ${P}V${W - P}" stroke="${COL[1]}" stroke-width="6" stroke-linecap="round"/>${cells}${extra}</svg>`;
  }
  const demo = () => {
    const n = 5, pawn = (c, p) => { const [x, y] = cellXY(c, n); return `<circle cx="${x + C / 2}" cy="${y + C / 2}" r="14" fill="${COL[p]}"/>`; };
    const wall = (v, i) => { const [x, y, w, h] = wallBox(v, i, n); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#ffcb3d"/>`; };
    return board(n, wall(0, 5) + wall(1, 6) + wall(0, 10) + wall(1, 3) + pawn(7, 0) + pawn(11, 1));
  };

  let worker, asked = null, ids = 0;
  const local = q => think(new Maze(q.n, q.s), q.side, q.level);
  function ask(q, done) { // CPUは別スレッドで考える。使えない環境ではここで計算する
    asked = { q, done };
    if (worker === undefined) {
      try {
        worker = new Worker('js/maze.js');
        worker.onmessage = e => { if (asked && asked.q.id === e.data.id) asked.done(e.data.a); };
        worker.onerror = e => { e.preventDefault(); worker = null; if (asked) asked.done(local(asked.q)); };
      } catch { worker = null; }
    }
    if (worker) worker.postMessage(q); else done(local(q));
  }

  function start(root, { n, humans, level, onSetup }) {
    const who = humans === 1 ? ['あなた', 'CPU'] : ['P1', 'P2'], wins = [0, 0], m = n - 1;
    let g, turn, first = 0, over, busy, mode = 'step', aim = -1, job = 0, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; job = ++ids; hush(); };
    const cpu = p => humans === 1 && p === 1;

    root.innerHTML = `<div class="seats">${who.map((w, p) => `<div class="seat"><span class="pawn" style="background:${COL[p]}"></span><span><b>${w}</b><span class="cnt"></span></span></div>`).join('')}</div>
      <p class="status" role="status"></p>
      <div class="mz">${board(n)}
        <div class="layer walls"></div>
        <div class="layer cells">${Array.from({ length: n * n }, (_, c) => `<button type="button" data-c="${c}" aria-label="${(c / n | 0) + 1}段目の${c % n + 1}列目"></button>`).join('')}</div>
        <div class="layer pawns"><i></i><i></i></div>
        <div class="layer cross">${Array.from({ length: m * m }, (_, i) => `<button type="button" data-i="${i}" aria-label="交点${i + 1}"></button>`).join('')}</div>
        <div class="ghost" hidden></div>
      </div>
      <div class="modes"><button type="button" class="btn" data-m="step">コマを動かす</button><button type="button" class="btn" data-m="h"><i class="wh"></i>横の壁</button><button type="button" class="btn" data-m="v"><i class="wv"></i>縦の壁</button></div>
      <div class="tools"><button type="button" class="btn main" data-a="again"></button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), seats = [...root.querySelectorAll('.seat')], cells = [...root.querySelectorAll('.cells button')], cross = [...root.querySelectorAll('.cross button')];
    const pawns = [...root.querySelectorAll('.pawns i')], ghost = $('.ghost'), wallsEl = $('.walls'), mz = $('.mz'), modes = [...root.querySelectorAll('.modes button')];
    cells.forEach((el, c) => box(el, [...cellXY(c, n), C, C], n));
    cross.forEach((el, i) => box(el, [P + (i % m + 1) * (C + G) - G / 2 - (C + G) / 2, P + ((i / m | 0) + 1) * (C + G) - G / 2 - (C + G) / 2, C + G, C + G], n));
    pawns.forEach((el, p) => { el.style.cssText = `width:${pct(K, n)};height:${pct(K, n)};background:${COL[p]}`; });
    const status = t => set($('.status'), t);
    const put = p => { const [x, y] = cellXY(g.pos[p], n); pawns[p].style.transform = `translate(${(x + (C - K) / 2) / K * 100}%,${(y + (C - K) / 2) / K * 100}%)`; };

    function refresh() {
      seats.forEach((el, p) => { el.classList.toggle('on', !over && p === turn); set(el.querySelector('.cnt'), `${WHERE[p]}・壁${g.left[p]}・${wins[p]}勝`); });
      const mine = !over && !busy && !cpu(turn);
      modes.forEach(b => { b.setAttribute('aria-pressed', b.dataset.m === mode); b.disabled = !mine || b.dataset.m !== 'step' && !g.left[turn]; });
      root.style.setProperty('--c', COL[turn]);
      set($('[data-a=again]'), over ? 'もう一度' : '最初から');
      $('.status').classList.toggle('end', over);
      // 置ける場所の印。変わったところだけ書き換える
      const steps = new Set(mine && mode === 'step' ? g.steps(turn) : []), v = mode === 'v' ? 1 : 0, wall = mine && mode !== 'step';
      cells.forEach((el, c) => { const ok = steps.has(c); if (el.classList.contains('ok') !== ok) el.classList.toggle('ok', ok); });
      mz.classList.toggle('wallmode', wall);
      if (wall) cross.forEach((el, i) => { const ok = g.canWall(turn, v, i); if (el.classList.contains('ok') !== ok) el.classList.toggle('ok', ok); });
      ghost.hidden = aim < 0;
    }
    function newGame() {
      clear(); g = new Maze(n); turn = first; over = false; mode = 'step'; aim = -1;
      wallsEl.replaceChildren(); put(0); put(1);
      next();
    }
    function next(passed = false) {
      aim = -1; busy = cpu(turn);
      if (!g.steps(turn).length && !g.walls(turn).length) { // 進めず壁もないときはパス
        busy = true; refresh(); status(`${who[turn]}は動けないのでパス`); beep(220, .2);
        if (passed) return after(1500, () => { over = true; refresh(); status('どちらも動けないので引き分け'); });
        return after(1500, () => { turn = 1 - turn; next(true); });
      }
      refresh();
      if (!cpu(turn)) return status(`${who[turn]}の番（${WHERE[turn]}）`);
      status('CPUが考え中…');
      const id = job = ++ids, due = Date.now() + 500;
      ask({ id, n, s: g.save(), side: turn, level }, a => { if (id === job) after(Math.max(0, due - Date.now()), () => a < 0 ? (turn = 1 - turn, next(true)) : act(a)); });
    }
    function act(a) {
      const p = turn, d = g.decode(a), { won } = g.play(a, p);
      if ('step' in d) { put(p); beep(520, .07); }
      else {
        const el = document.createElement('i'); box(el, wallBox(d.v, d.i, n), n); wallsEl.append(el); beep(300, .1);
        if (!calm.matches) el.animate([{ transform: 'scale(1.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
      mode = 'step'; aim = -1;
      if (won) {
        over = true; busy = true; wins[p]++; first = 1 - first;
        refresh(); status(`${who[p]}の勝ち！`);
        [523, 659, 784].forEach((f, i) => beep(f, .25, .25 + i * .12));
        return;
      }
      turn = 1 - turn; next();
    }
    function aimAt(i) { // 1回目で壁の場所を見せ、同じ場所をもう一度押すと置く
      const v = mode === 'v' ? 1 : 0;
      if (aim === i) return act(n * n + v * m * m + i);
      aim = i; box(ghost, wallBox(v, i, n), n); ghost.hidden = false;
      status('もう一度タップで壁を置く');
    }
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'setup') return onSetup();
      if (b.dataset.a === 'again') return newGame();
      if (over || busy || cpu(turn)) return;
      if (b.dataset.m) { mode = b.dataset.m; aim = -1; refresh(); return status(mode === 'step' ? `${who[turn]}の番（${WHERE[turn]}）` : '壁を置く場所をタップ'); }
      if (b.dataset.c && b.classList.contains('ok')) return act(+b.dataset.c);
      if (b.dataset.i && b.classList.contains('ok')) aimAt(+b.dataset.i);
    };
    newGame();
    return () => { clear(); asked = null; };
  }
  globalThis.MazeGame = { start, demo };
}
