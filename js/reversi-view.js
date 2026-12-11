// 「くるくるリバーシ」の画面。石は置いたときに1つ足すだけで、裏返しと回転は今ある石を動かして表す。
{
  const { Reversi, think, ALT, NONE } = ReversiEngine, { beep, hush } = Sound;
  const NAMES = ['黒', '白'], TURN = ['右回り', '左回り'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const ringOf = (c, n) => Math.min(c % n, c / n | 0, n - 1 - c % n, n - 1 - (c / n | 0));
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.6-5.7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M18.6 1.6v6.2h-6.2Z" fill="currentColor"/></svg>';

  // 盤は1枚の絵。輪ごとに色を変えて、どこが一緒に回るか分かるようにする
  const U = 40, P = 12; // 1マスの大きさ / 枠の太さ（CSSの .sqs, .stones と合わせる）
  function board(n, stones = '') {
    const u = U, p = P, W = n * u + p * 2, m = n / 2;
    const cells = Array.from({ length: m }, (_, k) => `<rect x="${p + k * u}" y="${p + k * u}" width="${(n - 2 * k) * u}" height="${(n - 2 * k) * u}" fill="${k % 2 ? '#2a8a5c' : '#36a06d'}"/>`).join('');
    const lines = Array.from({ length: n + 1 }, (_, i) => `M${p + i * u} ${p}V${W - p}M${p} ${p + i * u}H${W - p}`).join('');
    return `<svg viewBox="0 0 ${W} ${W + 6}" aria-hidden="true"><rect width="${W}" height="${W + 6}" rx="16" fill="#0d3b28"/><rect width="${W}" height="${W}" rx="16" fill="#17583c"/>${cells}<path d="${lines}" stroke="#0f4a31" stroke-width="1.6"/>${stones}</svg>`;
  }
  // 回る向きの表示。輪ごとに、マスの中心を通る点線の四角を1本描き、点線を流して向きを見せる。
  // 各辺の真ん中には「＞」の印。全部で輪の数×5個の部品だけなので軽い。左回りは左右を反転するだけ
  function arrows(n) {
    const q = 4.4, h = 5.2;
    let rings = '', marks = '';
    for (let k = 0; k < n / 2; k++) {
      const a = P + (k + .5) * U, w = (n - 2 * k - 1) * U, b = a + w, c = P + n * U / 2;
      rings += `<rect x="${a}" y="${a}" width="${w}" height="${w}"/>`;
      marks += `M${c - q} ${a - h}L${c + q} ${a}L${c - q} ${a + h}M${c + q} ${b - h}L${c - q} ${b}L${c + q} ${b + h}`
        + `M${b - h} ${c - q}L${b} ${c + q}L${b + h} ${c - q}M${a - h} ${c + q}L${a} ${c - q}L${a + h} ${c + q}`;
    }
    return `<g class="flow">${rings}</g><path class="mark" d="${marks}"/>`;
  }
  const demo = () => board(6, arrows(6) + [...'000000', ...'001200', ...'012120', ...'022110', ...'001200', ...'000000'].map((v, c) => +v ?
    `<g transform="translate(${P + 20 + c % 6 * U} ${P + 20 + (c / 6 | 0) * U})"><circle r="16" cy="1.8" fill="#0005"/><circle r="16" fill="${v === '1' ? '#1c1c22' : '#fffdf6'}"/></g>` : '').join('')
);

  let worker, asked = null;
  const local = q => think(new Reversi(q.n, q.turn, q.cells), q.side, q.level);
  function ask(q, done) { // CPUは別スレッドで考える。使えない環境ではここで計算する
    asked = { q, done };
    if (worker === undefined) {
      try {
        worker = new Worker('js/reversi.js');
        worker.onmessage = e => { if (asked && asked.q.id === e.data.id) asked.done(e.data.c); };
        worker.onerror = e => { e.preventDefault(); worker = null; if (asked) asked.done(local(asked.q)); };
      } catch { worker = null; }
    }
    if (worker) worker.postMessage(q); else done(local(q));
  }
  let ids = 0;

  function start(root, { n, turn, humans, level, onSetup }) {
    let g, side, black = 0, over, busy, at, job, timers = [], cursor = 0;
    const wins = [0, 0], who = humans === 1 ? ['あなた', 'CPU'] : ['P1', 'P2'];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; job = ++ids; hush(); };
    const seat = s => s === 0 ? black : 1 - black; // 黒が必ず先手。黒を持つ人は1戦ごとに交代
    const isCpu = () => humans === 1 && seat(side) === 1;

    root.innerHTML = `<div class="seats">${who.map(w => `<div class="seat"><span class="disc2"></span><span><b>${w}</b><span class="cnt"></span></span></div>`).join('')}</div>
      <p class="status" role="status"></p>
      <div class="rv" style="--n:${n}">${board(n)}${turn === NONE ? '' : `<svg class="arrows" viewBox="0 0 ${n * U + P * 2} ${n * U + P * 2 + 6}" aria-hidden="true">${arrows(n)}</svg>`}<div class="sqs">${Array.from({ length: n * n }, (_, c) => `<button type="button" tabindex="-1" data-c="${c}" aria-label="${(c / n | 0) + 1}段目の${c % n + 1}列目"></button>`).join('')}</div><div class="stones"></div></div>
      <p class="spin"${turn === NONE ? ' hidden' : ''}>${arrow}<span></span></p>
      <div class="tools"><button type="button" class="btn main" data-a="again"></button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), seats = [...root.querySelectorAll('.seat')], sqs = [...root.querySelectorAll('.sqs button')], layer = $('.stones');
    const status = t => set($('.status'), t);

    const move = (el, c) => { el.style.transform = `translate(${c % n * 100}%,${(c / n | 0) * 100}%)`; };
    function stone(c, s) {
      const el = document.createElement('div');
      el.innerHTML = `<i class="${s ? 'w' : 'b'}"></i>`;
      move(el, c); layer.append(el); at[c] = el;
      return el;
    }
    function refresh() {
      seats.forEach((el, i) => {
        const s = black === i ? 0 : 1;
        el.classList.toggle('on', !over && s === side);
        el.firstChild.className = `disc2 ${s ? 'w' : 'b'}`;
        set(el.querySelector(".cnt"), `${g.count(s)}個・${wins[i]}勝`);
      });
      set($('[data-a=again]'), over ? 'もう一度' : '最初から');
      $('.status').classList.toggle('end', over);
      if (turn !== NONE) {
        const d = g.spin(g.placed());
        $('.spin').classList.toggle('left', d === 1); $('.spin').style.visibility = over ? 'hidden' : '';
        const ar = $('.arrows'); ar.classList.toggle('left', d === 1); ar.style.visibility = over ? 'hidden' : '';
        set($('.spin span'), `${turn === ALT ? '次は' : ''}${TURN[d]}`);
      }
    }
    function hints(list) { const ok = new Set(list); sqs.forEach((el, c) => { if (el.classList.contains('ok') !== ok.has(c)) { el.classList.toggle('ok', ok.has(c)); el.tabIndex = ok.has(c) ? 0 : -1; } }); }

    function newGame() {
      clear(); g = new Reversi(n, turn); side = 0; over = false; at = []; layer.replaceChildren();
      g.cells.forEach((v, c) => { if (v >= 0) stone(c, v); });
      go();
    }
    function go(passed = false) {
      const list = g.moves(side);
      busy = false;
      if (!list.length) {
        hints([]);
        if (passed || !g.moves(1 - side).length) return end();
        refresh(); busy = true;
        status(`${who[seat(side)]}は置ける場所がないのでパス`); beep(220, .2);
        return after(1500, () => { side = 1 - side; go(true); });
      }
      refresh();
      if (isCpu()) {
        hints([]); busy = true; status('CPUが考え中…');
        const id = job = ++ids, due = Date.now() + 450;
        ask({ id, n, turn, cells: [...g.cells], side, level }, c => { if (id === job) after(Math.max(0, due - Date.now()), () => play(c)); });
      } else { hints(list); status(`${who[seat(side)]}の番（${NAMES[side]}）`); }
    }
    function play(c) {
      busy = true; hints([]);
      const { flips, dir } = g.place(c, side), me = side, wait = calm.matches ? 0 : 1;
      layer.querySelector('.last')?.classList.remove('last');
      const el = stone(c, me); el.classList.add('last');
      if (wait) el.firstChild.animate([{ transform: 'scale(1.3)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 150, easing: 'ease-out' });
      beep(520, .07);
      let far = 0;
      for (const f of flips) { // 置いた石に近い順に裏返す
        const d = Math.max(Math.abs(f % n - c % n), Math.abs((f / n | 0) - (c / n | 0))), t = wait * (60 + d * 55), i = at[f].firstChild;
        far = Math.max(far, t);
        if (wait) i.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: .5 }, { transform: 'scaleX(1)' }], { duration: 220, delay: t });
        after(t + wait * 110, () => { i.className = me ? 'w' : 'b'; });
      }
      const flipped = far + wait * 260;
      after(flipped, () => {
        if (dir < 0) return finish();
        const to = dir ? g.t.left : g.t.right, now = []; // 今ある石を、輪にそって隣のマスへ動かす
        at.forEach((s, from) => { if (s) { now[to[from]] = s; move(s, to[from]); } });
        at = now; beep(300, .12);
        after(wait * 400, finish);
      });
    }
    function finish() { side = 1 - side; go(); }
    function end() {
      over = true; busy = true;
      const b = g.count(0), w = g.count(1), s = b === w ? -1 : b > w ? 0 : 1;
      if (s >= 0) { wins[seat(s)]++; [523, 659, 784].forEach((f, i) => beep(f, .25, i * .12)); }
      refresh(); status(s < 0 ? `引き分け（${b}対${w}）` : `${who[seat(s)]}の勝ち（${Math.max(b, w)}対${Math.min(b, w)}）`);
      black = 1 - black;
    }
    root.onclick = e => {
      const q = e.target.closest('.sqs button'), a = e.target.closest('[data-a]')?.dataset.a;
      if (q) { if (!busy && !over && q.classList.contains('ok')) play(+q.dataset.c); } else if (a === 'setup') onSetup(); else if (a === 'again') newGame();
    };
    newGame();
    return () => { clear(); asked = null; };
  }
  globalThis.ReversiGame = { start, demo };
}
