// 「はしわたし」の画面。点と枠は最初に1回だけ描き、棒は置いたときに1本足すだけ。
{
  const { Bridge, think, tables } = BridgeEngine, { beep, hush } = Sound;
  const U = 20, M = 14, COL = ['#d92f1c', '#1761b8'], WHERE = ['上から下へ', '左から右へ'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const xy = (c, L) => [M + c % L * U, M + (c / L | 0) * U];
  const W = L => (L - 1) * U + M * 2;
  const pct = (v, L) => `${v / W(L) * 100}%`;
  function stick(t, p, s) { // 棒の両端の座標
    const [a, b] = t.ends[p][s], [x1, y1] = xy(a, t.L), [x2, y2] = xy(b, t.L);
    return [x1, y1, x2, y2];
  }

  // シンプルな盤：無地の盤面、両岸の色の帯、点。棒とピンは1種類ずつ絵を作って使い回す
  const pegDefs = [0, 1].map(p => `<circle id="peg${p}" r="4.6" fill="${COL[p]}"/>`).join('');
  const stickDefs = [0, 1].map(p => [0, 1].map(v => `<line id="st${p}${v}" ${v ? `y1="${-U}" y2="${U}"` : `x1="${-U}" x2="${U}"`} stroke="${COL[p]}" stroke-width="6" stroke-linecap="round"/>`).join('')).join('');
  function board(k, extra = '') {
    const t = tables(k), L = t.L, w = W(L), pegs = [], a = M + U, z = w - M - U;
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const p = x % 2 === 1 && y % 2 === 0 ? 0 : x % 2 === 0 && y % 2 === 1 ? 1 : -1;
      if (p >= 0) pegs.push(`<use href="#peg${p}" x="${M + x * U}" y="${M + y * U}"/>`);
    }
    return `<svg viewBox="0 0 ${w} ${w}" aria-hidden="true"><defs>${pegDefs}</defs><rect width="${w}" height="${w}" rx="14" fill="#fffaf0"/>
      <path d="M${a} 5H${z}M${a} ${w - 5}H${z}" stroke="${COL[0]}" stroke-width="6" stroke-linecap="round"/><path d="M5 ${a}V${z}M${w - 5} ${a}V${z}" stroke="${COL[1]}" stroke-width="6" stroke-linecap="round"/>
      ${extra}${pegs.join('')}</svg>`;
  }
  const line = (t, p, s) => {
    const [a, b, c, d] = stick(t, p, s);
    return `<use href="#st${p}${a === c ? 1 : 0}" x="${(a + c) / 2}" y="${(b + d) / 2}"/>`;
  };
  const demo = () => { const t = tables(4); return board(4, `<defs>${stickDefs}</defs>` + [[0, 4], [0, 13], [0, 17], [1, 8], [1, 10], [1, 14], [1, 7]].map(([p, s]) => line(t, p, s)).join('')); };
  const pegsAbove = k => { const b = board(k); return b.slice(b.indexOf('<use'), b.lastIndexOf('</svg>')); }; // ピンだけ

  let worker, asked = null, ids = 0;
  const local = q => think(new Bridge(q.k, q.own), q.side, q.level);
  function ask(q, done) { // CPUは別スレッドで考える。使えない環境ではここで計算する
    asked = { q, done };
    if (worker === undefined) {
      try {
        worker = new Worker('js/bridge.js');
        worker.onmessage = e => { if (asked && asked.q.id === e.data.id) asked.done(e.data.s); };
        worker.onerror = e => { e.preventDefault(); worker = null; if (asked) asked.done(local(asked.q)); };
      } catch { worker = null; }
    }
    if (worker) worker.postMessage(q); else done(local(q));
  }

  function start(root, { k, humans, level, onSetup }) {
    const t = tables(k), L = t.L, w = W(L), who = humans === 1 ? ['あなた', 'CPU'] : ['P1', 'P2'], wins = [0, 0];
    let b, turn, first = 0, over, busy, job = 0, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; job = ++ids; hush(); };
    const cpu = p => humans === 1 && p === 1;

    root.innerHTML = `<div class="seats">${who.map((n, p) => `<div class="seat"><span class="pawn" style="background:${COL[p]}"></span><span><b>${n}</b><span class="cnt"></span></span></div>`).join('')}</div>
      <p class="status" role="status"></p>
      <div class="br">${board(k)}<svg class="sticks" viewBox="0 0 ${w} ${w}" aria-hidden="true"><defs>${stickDefs}</defs><g class="put"></g><line class="mark" visibility="hidden"/></svg><svg class="pins" viewBox="0 0 ${w} ${w}" aria-hidden="true"><defs>${pegDefs}</defs>${pegsAbove(k)}</svg>
        <div class="spots">${t.spots.map((c, s) => { const [x, y] = xy(c, L), x0 = c % L; return `<button type="button" data-s="${s}" class="${x0 % 2 ? 'o' : 'e'}" style="left:${pct(x - U, L)};top:${pct(y - U, L)};width:${pct(2 * U, L)};height:${pct(2 * U, L)}" aria-label="${(c / L | 0)}段目の${c % L}番目"></button>`; }).join('')}</div></div>
      <div class="tools"><button type="button" class="btn main" data-a="again"></button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), put = root.querySelector('.put'), mark = root.querySelector('.mark'), seats = [...root.querySelectorAll('.seat')], spots = [...root.querySelectorAll('.spots button')], layer = $('.sticks'), br = $('.br');
    const status = text => set($('.status'), text);

    function refresh() {
      seats.forEach((el, p) => { el.classList.toggle('on', !over && p === turn); set(el.querySelector('.cnt'), `${WHERE[p]}・${wins[p]}勝`); });
      set($('[data-a=again]'), over ? 'もう一度' : '最初から');
      $('.status').classList.toggle('end', over);
      br.style.setProperty('--c', COL[turn]); br.classList.toggle('wait', over || busy);
      br.dataset.p = turn; // 置く人によって、ヒントの棒の向きが変わる
    }
    function newGame() {
      clear(); b = new Bridge(k); turn = first; over = false; put.replaceChildren(); mark.setAttribute('visibility', 'hidden'); layer.querySelectorAll('.win').forEach(x => x.remove());
      spots.forEach(el => { el.disabled = false; });
      next();
    }
    function next() {
      busy = cpu(turn); refresh();
      if (!cpu(turn)) return status(`${who[turn]}の番（${WHERE[turn]}つなぐ）`);
      status('CPUが考え中…');
      const id = job = ++ids, due = Date.now() + 450;
      ask({ id, k, own: [...b.own], side: turn, level }, s => { if (id === job) after(Math.max(0, due - Date.now()), () => play(s)); });
    }
    function play(s) {
      const p = turn, won = b.place(s, p);
      put.insertAdjacentHTML('beforeend', line(t, p, s)); // 棒は1本足すだけ
      const el = put.lastChild, [x1, y1, x2, y2] = stick(t, p, s);
      if (!calm.matches) el.animate([{ transform: 'translateY(-6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
      for (const [n, v] of [['x1', x1], ['y1', y1], ['x2', x2], ['y2', y2], ['visibility', 'visible']]) mark.setAttribute(n, v); // 目印は1本を動かして使い回す
      spots[s].disabled = true; beep(p ? 600 : 480, .07);
      if (won) {
        over = true; wins[p]++; first = 1 - first;
        const path = new Set(b.winningSticks(p));
        layer.insertAdjacentHTML('beforeend', [...path].map(x => { const [a, b, c, d] = stick(t, p, x); return `<line class="win" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`; }).join(''));
        refresh(); status(`${who[p]}の勝ち！`);
        [523, 659, 784].forEach((f, i) => beep(f, .25, .2 + i * .12));
        return;
      }
      turn = 1 - turn; next();
    }
    root.onclick = e => {
      const el = e.target.closest('button'); if (!el) return;
      if (el.dataset.a === 'setup') return onSetup();
      if (el.dataset.a === 'again') return newGame();
      if (el.dataset.s && !over && !busy && !cpu(turn) && b.own[+el.dataset.s] < 0) play(+el.dataset.s);
    };
    newGame();
    return () => { clear(); asked = null; };
  }
  globalThis.BridgeGame = { start, demo };
}
