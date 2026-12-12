// 「ぐるぐる神経衰弱」：全員が1回ずつめくった後、カードが輪ごとにくるくる回る。回る間隔はだんだん短くなり、残り4枚で完全シャッフル。
// カードの表の絵は初めてめくった時に1回だけ作る。動かすのは位置の変わったカードの --x / --y だけ（移動はCSSに任せる）。
{
  const { rank, suit } = Cards, { beep, hush } = Sound;
  const COLORS = ['#e5402a', '#1761b8', '#2f9a4a', '#e8a317'];
  const SIZES = [[4, 4], [5, 5], [6, 6]]; // 正方形だけ。5×5は真ん中を空ける
  const LV = [{ keep: .35, lose: .6 }, { keep: .65, lose: .35 }, { keep: .92, lose: .12 }]; // CPUの覚える確率 / 回った時に忘れる確率
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // 外側から内側へ、長方形の輪（マスの番号を時計回りに並べたもの）
  function rings(w, h) {
    const out = [];
    for (let d = 0; w - 2 * d > 0 && h - 2 * d > 0; d++) {
      const x0 = d, y0 = d, x1 = w - 1 - d, y1 = h - 1 - d, r = [];
      for (let x = x0; x <= x1; x++) r.push(y0 * w + x);
      for (let y = y0 + 1; y <= y1; y++) r.push(y * w + x1);
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) r.push(y1 * w + x);
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) r.push(y * w + x0);
      out.push(r);
    }
    return out;
  }
  // ペアは同じ数字。13組を超えたら、残りの2つのマークで同じ数字をもう1組
  function dealCards(pairs) {
    const ranks = shuffle([...Array(13).keys()]), cards = [];
    for (let k = 0; k < pairs; k++) {
      const r = ranks[k % 13], s = k < 13 ? shuffle([0, 1, 2, 3]) : [2, 3].map(i => (k - 13 + i) % 4);
      cards.push(s[0] * 13 + r, s[1] * 13 + r);
    }
    return shuffle(cards);
  }

  function start(root, { size, humans, level, onSetup }) {
    const [W, H] = SIZES[size] || SIZES[1], N = W * H - (W * H) % 2, RINGS = rings(W, H);
    const cells = [...Array(W * H).keys()].filter(c => N === W * H || c !== (W * H - 1) / 2);
    const names = humans === 1 ? ['あなた', 'CPU'] : Array.from({ length: humans }, (_, i) => `P${i + 1}`);
    const total = names.length, cpu = humans === 1 ? 1 : -1, lv = LV[level] || LV[1];
    let cards, pos, slot, els, faces, score, turn, phase, open, moves, gap, until, played, left, mixed, mem, spins, stay, first = 0, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; hush(); };

    root.innerHTML = `<div class="mm-seats">${names.map((t, i) => `<span style="--c:${COLORS[i]}">${t}<b>0</b></span>`).join('')}</div>
      <p class="status" role="status"></p><p class="mm-next"></p>
      <div class="mm-wrap"><div class="mm" style="--w:${W};--h:${H}"></div><p class="mm-call" aria-hidden="true"></p></div>
      <div class="tools"><button type="button" class="btn main" data-a="again" hidden>もう一回</button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), board = $('.mm'), again = $('[data-a=again]');
    const chips = [...$('.mm-seats').children], status = t => set($('.status'), t), next = t => set($('.mm-next'), t);
    const seats = () => chips.forEach((c, i) => { c.classList.toggle('now', i === turn && phase !== 'end'); set(c.lastChild, String(score[i])); });
    const call = t => { const c = $('.mm-call'); set(c, t); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); }; // 盤の上に大きく出す
    const place = i => { const p = pos[i]; els[i].style.setProperty('--x', p % W); els[i].style.setProperty('--y', p / W | 0); };

    function deal() { // カードを作るのはここだけ（表の絵は後で）
      clear(); cards = dealCards(N / 2); faces = Array(N).fill(false);
      pos = cards.map((_, i) => cells[i]); slot = Array(W * H).fill(-1); pos.forEach((c, i) => { slot[c] = i; });
      board.replaceChildren(...cards.map((_, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cd'; b.dataset.i = i; b.setAttribute('aria-label', `カード${i + 1}`);
        b.innerHTML = '<span class="in"><i class="bk"></i></span>';
        return b;
      }));
      els = [...board.children]; els.forEach((_, i) => place(i));
      score = Array(total).fill(0); open = []; moves = 0; gap = Math.max(2, total); until = -1; played = new Set(); left = N; mixed = false; mem = new Map(); spins = 0; stay = 0;
      turn = first; again.hidden = true; phase = 'pick';
      tell(); ask();
    }
    function tell() {
      next(until < 0 ? '' : until === 1 ? '⚠ 次の手のあと、回ります！' : `あと${until}手で回る`);
      $('.mm-next').classList.toggle('soon', until === 1);
    }
    function ask() {
      seats(); status(`${names[turn]}の番：2枚めくって`);
      if (turn === cpu) after(700, cpuMove);
    }

    function flip(i) {
      if (phase !== 'pick' || open.includes(i) || els[i].classList.contains('gone')) return;
      if (!faces[i]) { faces[i] = true; els[i].firstChild.insertAdjacentHTML('beforeend', `<span class="fc">${SpotGame.cardSVG(cards[i])}</span>`); }
      els[i].classList.add('up'); open.push(i); beep(620, .05);
      see(i);
      if (open.length < 2) return;
      phase = 'wait';
      const [a, b] = open, hit = rank(cards[a]) === rank(cards[b]);
      after(hit ? 650 : 1100, () => {
        open = [];
        if (hit) {
          [a, b].forEach(k => { els[k].classList.add('gone'); slot[pos[k]] = -1; mem.delete(k); });
          score[turn]++; left -= 2; [659, 880].forEach((f, k) => beep(f, .12, k * .08));
        } else {
          [a, b].forEach(k => els[k].classList.remove('up')); beep(240, .12);
        }
        if (!left) return finish();
        if (!hit) { played.add(turn); turn = (turn + 1) % total; }
        // 回るか決める：全員が1回めくり終わってから。間隔は少しずつ短く（2人：2手×4回。3人：3手×2回→2手×3回。4人：4手×2→3手×3→2手×4。その後は毎手）
        moves++;
        if (until < 0 && played.size === total) { until = gap; }
        else if (until > 0 && --until === 0) { return spin(() => { spins++; if (gap > 1 && ++stay >= (total === 2 ? 4 : total - gap + 2)) { gap--; stay = 0; } until = gap; afterMove(hit); }); }
        afterMove(hit);
      });
    }
    function afterMove(hit) {
      if (left === 4 && !mixed) return mix(() => { tell(); phase = 'pick'; ask(); });
      tell(); phase = 'pick'; ask();
    }

    function spin(done) { // まず「回ります」と出し、少し待ってから回す
      phase = 'move'; const msg = spins === 0 ? '外側が回ります！' : '回ります！';
      status(msg); next(''); $('.mm-next').classList.remove('soon'); call(msg); beep(440, .08); beep(330, .08, .1);
      after(900, () => turnRings(done));
    }
    function turnRings(done) { // 輪ごとに1マスずつ回す。外側は右回り、内側は左回り…と交互。1回目は一番外側だけ
      status('くるっ！');
      const old = [...slot];
      RINGS.forEach((r, d) => (spins === 0 && d > 0) || r.forEach((c, k) => { const to = r[(k + (d % 2 ? r.length - 1 : 1)) % r.length]; slot[to] = old[c]; }));
      slot.forEach((i, c) => { if (i >= 0 && pos[i] !== c) { pos[i] = c; place(i); } });
      forget(lv.lose);
      after(650, done);
    }
    function mix(done) { // 残り4枚：真ん中に集めてから、4つの場所に配り直す
      phase = 'move'; mixed = true; status('残り4枚！ 完全シャッフル'); next(''); call('シャッフルします！');
      const live = els.map((_, i) => i).filter(i => !els[i].classList.contains('gone')), spots = shuffle(live.map(i => pos[i]));
      after(900, () => gather(live, spots, done));
    }
    function gather(live, spots, done) {
      live.forEach(i => { els[i].style.setProperty('--x', (W - 1) / 2); els[i].style.setProperty('--y', (H - 1) / 2); });
      beep(300, .2);
      after(700, () => {
        live.forEach((i, k) => { pos[i] = spots[k]; slot[spots[k]] = i; place(i); });
        forget(.85); beep(520, .1);
        after(650, done);
      });
    }
    function finish() {
      phase = 'end'; seats();
      const best = Math.max(...score), win = names.filter((_, i) => score[i] === best);
      status(win.length > 1 ? `引き分け！（${win.join('・')}）` : `${win[0]}の勝ち！`); next('');
      chips.forEach((c, i) => c.classList.toggle('win', score[i] === best));
      [523, 659, 784].forEach((f, k) => beep(f, .2, k * .1));
      again.hidden = false;
    }

    // ---- CPU：見たカードを覚える（強さで覚える確率が違う）。回ると少し忘れる ----
    function see(i) { if (cpu >= 0 && Math.random() < lv.keep) mem.set(i, rank(cards[i])); }
    function forget(p) { for (const k of [...mem.keys()]) if (Math.random() < p) mem.delete(k); }
    function cpuMove() {
      if (phase !== 'pick' || turn !== cpu) return;
      const live = els.map((_, i) => i).filter(i => !els[i].classList.contains('gone') && !open.includes(i));
      const known = live.filter(i => mem.has(i)), unknown = live.filter(i => !mem.has(i));
      const rnd = a => a[Math.random() * a.length | 0];
      let pick;
      if (open.length === 1) {
        const r = rank(cards[open[0]]), m = known.find(i => mem.get(i) === r);
        pick = m ?? rnd(unknown.length ? unknown : live);
      } else {
        const pair = known.find(i => known.some(j => j !== i && mem.get(j) === mem.get(i)));
        pick = pair ?? rnd(unknown.length ? unknown : live);
      }
      flip(pick);
      if (open.length === 1) after(650, cpuMove);
    }

    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'setup') return onSetup();
      if (b.dataset.a === 'again') { first = (first + 1) % total; return deal(); }
      if (b.classList.contains('cd') && turn !== cpu) flip(+b.dataset.i);
    };
    deal();
    return () => clear();
  }

  const demo = () => {
    const back = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-30" y="-42" width="60" height="84" rx="7" fill="#fffdf8"/><rect x="-25" y="-37" width="50" height="74" rx="4" fill="#1b2350"/><path d="M-25-12 0-37 25-12M-25 12 0 37 25 12M-25-37 25 37M25-37-25 37" stroke="#ffcb3d" stroke-width="2" fill="none" opacity=".5"/></g>`;
    const face = (c, x, y) => `<g transform="translate(${x - 30} ${y - 42}) scale(.6)">${SpotGame.cardSVG(c).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>`;
    const xs = [70, 136, 204, 270], ys = [80, 173, 266];
    return `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="#0e5c46"/>
      <circle cx="170" cy="173" r="118" fill="none" stroke="#ffcb3d" stroke-width="5" stroke-dasharray="20 14" opacity=".55"/>
      ${ys.flatMap((y, r) => xs.map((x, k) => (r === 1 && k === 1) ? face(6, x, y) : (r === 0 && k === 3) ? face(19, x, y) : back(x, y, 0))).join('')}
      <path d="M287 140l14 14 14-14" fill="none" stroke="#ffcb3d" stroke-width="5" stroke-linecap="round"/></svg>`;
  };
  globalThis.MemoryGame = { start, demo, SIZES, rings };
}
