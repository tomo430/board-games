// 「トランプ間違い探し」：散らばったカードを覚え、カーテンが開いたら1枚だけ変わったカードを当てる。
// カードの絵は配るときに1回だけ作り、変わる1枚だけ描き直す。カーテンは動かすだけ。
{
  const { rank, suit, deck } = Cards, { beep, hush } = Sound;
  const LEVELS = [
    { name: 'かんたん', n: 6, sec: 10, grid: [3, 2] },
    { name: 'ふつう', n: 10, sec: 15, grid: [4, 3] },
    { name: 'むずかしい', n: 15, sec: 20, grid: [5, 4] }
  ];
  const FACE = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }, MARK = ['スペード', 'ハート', 'ダイヤ', 'クラブ'];
  const name = c => `${MARK[suit(c)]}の${FACE[rank(c)] || rank(c)}`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };

  // 本物と同じ、数字ごとのマークの並べ方（カードは 100×140）。下半分のマークは逆さにする
  const X = [30, 50, 70], Y = { a: 28, b: 49, c: 56, d: 70, e: 84, f: 91, g: 112, h: 42, i: 98 };
  const PIPS = {
    2: ['1a', '1g'], 3: ['1a', '1d', '1g'], 4: ['0a', '2a', '0g', '2g'], 5: ['0a', '2a', '1d', '0g', '2g'],
    6: ['0a', '2a', '0d', '2d', '0g', '2g'], 7: ['0a', '2a', '1b', '0d', '2d', '0g', '2g'], 8: ['0a', '2a', '1b', '0d', '2d', '1f', '0g', '2g'],
    9: ['0a', '2a', '0c', '2c', '1d', '0e', '2e', '0g', '2g'], 10: ['0a', '2a', '1h', '0c', '2c', '0e', '2e', '1i', '0g', '2g']
  };
  const use = (s, x, y, size, flip) => `<use href="#suit${s}" transform="translate(${x} ${y})${flip ? ' rotate(180)' : ''} scale(${size / 24}) translate(-12 -12)"/>`;
  // 絵札：斜めの線で上下に分かれた、上下対称の人物（K は冠と剣、Q はティアラと花、J は帽子と杖）
  const court = (r, s) => {
    const red = s === 1 || s === 2, ink = '#1b1b22', robe = red ? '#d92f1c' : '#1761b8', trim = red ? '#1761b8' : '#d92f1c', gold = '#e8b020', skin = '#f6d9b5';
    const hat = {
      13: `<path d="M41.5 35.5V27l4 4.2L50 25l4.5 6.2 4-4.2v8.5Z" fill="${gold}"/><circle cx="50" cy="31.5" r="1.6" fill="${trim}" stroke="none"/>`,
      12: `<path d="M43 35.5q1-5.5 3.5-6.5l3.5 3 3.5-3q2.5 1 3.5 6.5Z" fill="${gold}"/><circle cx="50" cy="29" r="1.5" fill="${robe}" stroke="none"/>`,
      11: `<path d="M41.5 36.5q8.5-12 17 0Z" fill="${trim}"/><path d="M57 31q6-6 8-1.5-4 .5-7 3" fill="${gold}"/>`
    }[r];
    const hair = r === 12 ? `<path d="M43 37q-3 9 1 14h12q4-5 1-14" fill="#6b3f1d"/>` : r === 13 ? `<path d="M44.5 44q5.5 9 11 0" fill="#e9e2d0"/>` : `<path d="M43.5 37q-1 5 1 7M56.5 37q1 5-1 7" fill="none" stroke="#6b3f1d" stroke-width="2"/>`;
    const item = {
      13: `<path d="M64 33v24" stroke="#c9ced6" stroke-width="2.4"/><path d="M60.5 52h7M64 52v5" stroke="${gold}" stroke-width="2"/>`,
      12: `<path d="M36 60V46" stroke="#2f8a4a" stroke-width="1.4"/><circle cx="36" cy="44" r="3.2" fill="${trim}"/><circle cx="36" cy="44" r="1.2" fill="${gold}" stroke="none"/>`,
      11: `<path d="M64 31v29" stroke="#8a5a2f" stroke-width="1.8"/><path d="M61 34l3-4 3 4-3 2Z" fill="#c9ced6"/>`
    }[r];
    const half = `${item}<path d="M33 64q1.5-11 11-14h12q9.5 3 11 14Z" fill="${robe}"/>
      <path d="M44 50l6 7 6-7M39.5 64l3.5-10M60.5 64l-3.5-10" fill="none" stroke="${gold}" stroke-width="2"/>
      ${r === 12 ? hair : ''}<circle cx="50" cy="42" r="6.6" fill="${skin}"/>${r === 12 ? '' : hair}
      <path d="M47.6 41.6h.01M52.4 41.6h.01" stroke-width="1.8" stroke-linecap="round"/><path d="M48.6 45.2q1.4 .9 2.8 0" fill="none" stroke-width=".8"/>${hat}
      ${use(s, 25, 31, 7)}`;
    return `<rect x="18" y="24" width="64" height="92" rx="2.5" fill="#fff7e0" stroke-width="1.2"/><rect x="20.5" y="26.5" width="59" height="87" rx="1.5" fill="none" stroke="${gold}" stroke-width=".9"/>
      <g stroke="${ink}" stroke-width=".9" stroke-linejoin="round"><g id="ct${r}${s}">${half}</g><use href="#ct${r}${s}" transform="rotate(180 50 70)"/></g><path d="M18 76 82 64" stroke="${ink}" stroke-width="1"/>`;
  };
  function cardSVG(c) {
    const r = rank(c), s = suit(c), ink = s === 1 || s === 2 ? '#d92f1c' : '#1b1b22', label = FACE[r] || String(r);
    const body = r === 1 ? use(s, 50, 70, s === 0 ? 46 : 30) : r > 10 ? court(r, s) : PIPS[r].map(p => use(s, X[p[0]], Y[p[1]], 17, Y[p[1]] > 70)).join('');
    const corner = `<text x="10" y="19" font-size="${label.length > 1 ? 14 : 16}">${label}</text>${use(s, 10, 30, 10)}`;
    return `<svg viewBox="0 0 100 140" role="img" aria-label="${name(c)}"><rect x="1" y="1" width="98" height="138" rx="9" fill="#fffdf8" stroke="#1b235033" stroke-width="2"/>
      <g fill="${ink}" stroke="${ink}" stroke-width="0" font-family="Georgia,'Times New Roman',serif" font-weight="700" text-anchor="middle">${corner}<g transform="rotate(180 50 70)">${corner}</g>${body}</g></svg>`;
  }

  // 1枚だけ変える。難しいほど、元のカードに似たものにする
  function swapFor(c, used, lv, rnd) {
    const pool = deck().filter(x => !used.has(x)), r = rank(c), s = suit(c), red = x => suit(x) === 1 || suit(x) === 2;
    const like = [
      x => red(x) !== red(c) && Math.abs(rank(x) - r) > 3,                       // 色も数字も大きく違う
      x => rank(x) !== r && suit(x) !== s,                                          // 何でも
      x => (suit(x) === s && Math.abs(rank(x) - r) <= 2) || (rank(x) === r && red(x) === red(c)) // そっくり
    ][lv];
    const l = pool.filter(like);
    return (l.length ? l : pool)[rnd() * (l.length || pool.length) | 0];
  }
  function scatter(n, [cols, rows], rnd) { // 格子をばらして少しずらし、傾けて置く（重ならない）
    const cells = Array.from({ length: cols * rows }, (_, i) => i).sort(() => rnd() - .5).slice(0, n);
    return cells.map(i => ({ x: (i % cols + .5 + (rnd() - .5) * .3) / cols, y: ((i / cols | 0) + .5 + (rnd() - .5) * .15) / rows, a: (rnd() - .5) * 32 }));
  }

  function start(root, { level, onSetup }) {
    const L = LEVELS[level];
    let cards, els, place, changed, before, phase, streak = 0, best = 0, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; hush(); };
    root.innerHTML = `<p class="status" role="status"></p>
      <div class="sp" style="--cols:${L.grid[0]};--rows:${L.grid[1]}"><div class="table"></div>
        <div class="curtain"><i></i><i></i></div><div class="bar"><i></i></div></div>
      <p class="note"></p>
      <div class="tools"><button type="button" class="btn main" data-a="go"></button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), table = $('.table'), sp = $('.sp'), go = $('[data-a=go]'), bar = $('.bar i');
    const status = t => set($('.status'), t), note = t => set($('.note'), t);

    function deal() { // 配る：カードを作るのはここだけ
      clear(); phase = 'look';
      cards = deck().slice(0, L.n); place = scatter(L.n, L.grid, Math.random);
      table.replaceChildren(...cards.map((c, i) => {
        const el = document.createElement('button');
        el.type = 'button'; el.className = 'pc'; el.dataset.i = i; el.innerHTML = cardSVG(c);
        const { x, y, a } = place[i];
        el.style.cssText = `left:${x * 100}%;top:${y * 100}%;--a:${a}deg`;
        if (!calm.matches) el.animate([{ opacity: 0, transform: `translate(-50%,-50%) rotate(${a - 20}deg) scale(.6)` }, { opacity: 1 }], { duration: 260, delay: i * 40, fill: 'backwards', easing: 'ease-out' });
        return el;
      }));
      els = [...table.children];
      sp.classList.remove('shut'); sp.classList.add('timing'); beep(520, .06);
      status(`覚えて！ ${L.n}枚`); note('');
      set(go, '覚えた！');
      // 残り時間の帯は、ブラウザに縮める動きを任せる（プログラムは時間切れの1回だけ動く）
      bar.style.animation = 'none'; void bar.offsetWidth;
      bar.style.animation = `shrink ${L.sec}s linear ${L.n * 40}ms both`;
      after(L.sec * 1000 + L.n * 40, hide);
    }
    function hide() { // カーテンを閉め、裏で1枚だけ変えて、また開ける
      if (phase !== 'look') return;
      phase = 'shut'; bar.style.animation = 'none';
      sp.classList.remove('timing'); sp.classList.add('shut'); go.disabled = true;
      status('カーテンの向こうで、1枚だけ変わります…'); beep(300, .2);
      after(1400, () => {
        changed = Math.random() * L.n | 0; before = cards[changed];
        cards[changed] = swapFor(before, new Set(cards), level, Math.random);
        els[changed].innerHTML = cardSVG(cards[changed]); // 描き直すのは1枚だけ
      });
      after(2300, () => { sp.classList.remove('shut'); phase = 'guess'; status('変わったカードはどれ？'); beep(660, .1); });
    }
    function guess(i) {
      if (phase !== 'guess') return;
      phase = 'done'; go.disabled = false;
      const ok = i === changed;
      els[changed].classList.add('right');
      if (!ok) els[i].classList.add('wrong');
      streak = ok ? streak + 1 : 0; best = Math.max(best, streak);
      status(ok ? '正解！' : 'ざんねん…');
      note(`変わったのは ${name(cards[changed])}。前は ${name(before)} でした。　連続正解 ${streak}（最高 ${best}）`);
      if (ok) [523, 659, 784].forEach((f, k) => beep(f, .2, k * .1)); else beep(160, .35);
      set(go, '次の問題');
    }
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'setup') return onSetup();
      if (b.dataset.a === 'go') return phase === 'look' ? hide() : deal();
      if (b.classList.contains('pc')) guess(+b.dataset.i);
    };
    phase = 'ready'; status(`${L.name}：${L.n}枚を${L.sec}秒で覚えます`); set(go, 'スタート'); note('');
    return () => clear();
  }

  const demo = () => `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="#0e5c46"/>
    ${[[1, 80, 100, -12], [13 + 6, 200, 90, 10], [26 + 12, 120, 240, 6], [39 + 9, 250, 235, -8]].map(([c, x, y, a]) => `<g transform="translate(${x - 45} ${y - 63}) rotate(${a} 45 63) scale(.9)">${cardSVG(c).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>`).join('')}
    <rect x="152" y="132" width="36" height="36" rx="18" fill="#ffcb3d"/><text x="170" y="159" font-size="26" font-weight="800" text-anchor="middle" fill="#1b2350">?</text></svg>`;
  globalThis.SpotGame = { start, demo, LEVELS, cardSVG };
}
