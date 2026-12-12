// 「おちばめくり」：散らばった落ち葉の下に、1人ずついもむしを隠す。順番にめくって、いもむしが出たらアウト。
// 葉っぱは1回戦ごとに1回だけ作り、めくった1枚だけ書き換える（動きはCSSに任せる）。
{
  const { beep, hush } = Sound;
  const SIZE = 400, COLORS = ['#e5402a', '#1761b8', '#2f9a4a', '#e8a317'];
  const LEAF = ['#d9822b', '#b5502a', '#e3b23c', '#8a9a34']; // 葉っぱの色（マークはつけない）
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };

  // 絵の部品。id がぶつからないよう、ホームの見本とゲームで頭文字を変える
  const defs = p => `<defs>
    ${LEAF.map((c, i) => `<g id="${p}l${i}"><path d="M-36 0Q-12-27 31-5L39 0 31 5Q-12 27-36 0Z" fill="${c}" stroke="#0003" stroke-width="1.5"/>
      <path d="M-40 0H31M-8 0-18-10M-8 0-18 10M10 0 2-11M10 0 2 11" stroke="#0003" stroke-width="1.6" fill="none"/></g>`).join('')}
    <g id="${p}bug"><circle cx="-12" r="6" fill="#7cc242"/><circle cx="-4" r="6.5" fill="#8fd14f"/><circle cx="4" r="7" fill="#7cc242"/>
      <circle cx="13" r="7.5" fill="#9ade5a"/><circle cx="15" cy="-2.5" r="1.4" fill="#1b2350"/><circle cx="17.5" cy="1" r="1.4" fill="#1b2350"/></g></defs>`;

  // 重ならないように、でも並ばないように、ばらばらに置く
  function scatter(n) {
    for (let gap = 76; ; gap -= 4) {
      const pts = [];
      for (let t = 0; t < 3000 && pts.length < n; t++) {
        const x = 44 + Math.random() * (SIZE - 88), y = 44 + Math.random() * (SIZE - 88);
        if (pts.every(p => (p.x - x) ** 2 + (p.y - y) ** 2 > gap * gap)) pts.push({ x, y, a: Math.random() * 360, s: .9 + Math.random() * .25, c: Math.random() * LEAF.length | 0 });
      }
      if (pts.length === n) return pts;
    }
  }
  const bugs = (p, k) => Array.from({ length: k }, (_, j) => `<use href="#${p}bug" transform="translate(${(j % 2) * 6 - 3} ${(j - (k - 1) / 2) * 12}) rotate(${j * 37})"/>`).join('');

  function start(root, { n, humans, onSetup }) {
    const names = humans === 1 ? ['あなた', 'CPU'] : Array.from({ length: humans }, (_, i) => `P${i + 1}`);
    const total = names.length, cpu = humans === 1 ? 1 : -1;
    let leaves, els, cnt, opened, hid, alive, queue, turn, phase, pick, first = 0, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const clear = () => { timers.forEach(clearTimeout); timers = []; hush(); };

    root.innerHTML = `<div class="hd-seats">${names.map((t, i) => `<span style="--c:${COLORS[i]}">${t}</span>`).join('')}</div>
      <p class="status" role="status"></p>
      <div class="hd"><svg viewBox="0 0 ${SIZE} ${SIZE}" aria-label="落ち葉">${defs('h')}<g class="ground"></g></svg>
        <div class="cover" hidden><p></p><button type="button" class="btn main" data-a="cover"></button></div></div>
      <div class="tools"><button type="button" class="btn main" data-a="ok" hidden>ここに隠す</button>
        <button type="button" class="btn main" data-a="again" hidden>もう一回</button><button type="button" class="btn" data-a="setup">設定を変える</button></div>`;
    const $ = s => root.querySelector(s), ground = $('.ground'), cover = $('.cover'), ok = $('[data-a=ok]'), again = $('[data-a=again]');
    const chips = [...$('.hd-seats').children], status = t => set($('.status'), t);
    const who = p => names[p];
    const seats = () => chips.forEach((c, i) => { c.classList.toggle('now', i === turn && phase !== 'end'); c.classList.toggle('out', !alive.includes(i)); });
    const veil = (text, btn) => { set(cover.querySelector('p'), text); set(cover.querySelector('button'), btn); cover.hidden = false; };

    // 1回戦：葉っぱを作るのはここだけ
    function round(players) {
      clear(); alive = players; leaves = scatter(n);
      cnt = Array(n).fill(0); opened = Array(n).fill(false); hid = Array(total).fill(-1);
      ground.innerHTML = leaves.map((l, i) => `<g class="lf" data-i="${i}" tabindex="0" role="button" aria-label="葉っぱ${i + 1}" transform="translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.a | 0}) scale(${l.s.toFixed(2)})">
        <ellipse rx="22" ry="15" fill="#5e4026"/><g class="bugs"></g><g class="leaf"><use href="#hl${l.c}"/></g></g>`).join('');
      els = [...ground.children];
      const s = alive.indexOf(first) < 0 ? 0 : alive.indexOf(first);
      queue = [...alive.slice(s), ...alive.slice(0, s)];
      turn = queue[0]; ok.hidden = true; again.hidden = true;
      nextHide();
    }

    // ---- 隠す ----
    function nextHide() {
      phase = 'wait'; pick = -1; ok.hidden = true;
      if (!queue.length) {
        if (humans > 1) { phase = 'ready'; status('全員隠しました'); return veil('全員隠しました！\n順番にめくっていきます', 'めくりはじめる'); }
        return startOpen();
      }
      turn = queue.shift(); seats();
      if (turn === cpu) {
        status('CPUが隠しています…');
        return after(700, () => { const i = Math.random() * n | 0; hid[cpu] = i; cnt[i]++; beep(440, .1); nextHide(); });
      }
      if (humans > 1) { status(`${who(turn)}が隠す番`); return veil(`${who(turn)}の番です\nほかの人は見ないでね`, `${who(turn)}が隠す`); }
      beginPick();
    }
    function beginPick() {
      cover.hidden = true; phase = 'pick';
      status(`${who(turn)}：いもむしを隠す葉っぱをタップ`);
    }
    function peek(i) { // 選んだ葉っぱを少しずらして、自分のいもむしだけ見せる（ほかの人のは見せない）
      if (pick >= 0) { els[pick].classList.remove('peek'); els[pick].querySelector('.bugs').innerHTML = ''; }
      pick = i; els[i].classList.add('peek'); els[i].querySelector('.bugs').innerHTML = bugs('h', 1);
      ok.hidden = false; beep(520, .06);
    }
    function decide() {
      if (phase !== 'pick' || pick < 0) return;
      els[pick].classList.remove('peek'); els[pick].querySelector('.bugs').innerHTML = '';
      hid[turn] = pick; cnt[pick]++; beep(880, .08);
      if (humans > 1) veil('隠しました！', '次へ'); // すぐ隠す。次の人の画面は覆いの後に出す
      phase = 'passed'; ok.hidden = true;
      if (humans === 1) nextHide();
    }

    // ---- めくる ----
    function startOpen() {
      cover.hidden = true; phase = 'open';
      turn = alive.includes(first) ? first : alive[0];
      ask();
    }
    function ask() {
      seats(); status(`${who(turn)}の番：葉っぱを1枚めくって`);
      if (turn === cpu) after(900, () => {
        const free = leaves.map((_, i) => i).filter(i => !opened[i]), safe = free.filter(i => i !== hid[cpu]);
        const pool = safe.length ? safe : free;
        flip(pool[Math.random() * pool.length | 0]);
      });
    }
    function flip(i) {
      if (phase !== 'open' || opened[i]) return;
      opened[i] = true; els[i].classList.add('gone'); els[i].removeAttribute('tabindex');
      const p = turn;
      if (!cnt[i]) {
        beep(660, .08); turn = nextAlive(p); return ask();
      }
      els[i].querySelector('.bugs').innerHTML = bugs('h', cnt[i]);
      phase = 'hit'; alive = alive.filter(x => x !== p); beep(160, .35);
      status(`${who(p)} アウト！${cnt[i] > 1 ? `（${cnt[i]}匹いた）` : ''}`); seats();
      after(1300, () => {
        if (alive.length === 1) return finish();
        if (cnt.every((k, j) => !k || opened[j])) { // もういもむしがいない：残った人で隠し直す
          status('もういもむしはいません。残った人で隠し直します');
          first = nextAlive(p); return after(1500, () => round(alive));
        }
        phase = 'open'; turn = nextAlive(p); ask();
      });
    }
    function nextAlive(p) {
      for (let k = 1; k <= total; k++) { const q = (p + k) % total; if (alive.includes(q)) return q; }
      return p;
    }
    function finish() {
      phase = 'end'; turn = alive[0]; seats();
      status(`${who(turn)}の勝ち！`);
      [523, 659, 784].forEach((f, k) => beep(f, .2, k * .1));
      cnt.forEach((k, j) => { if (k && !opened[j]) { els[j].classList.add('peek'); els[j].querySelector('.bugs').innerHTML = bugs('h', k); } }); // 答え合わせ
      again.hidden = false;
    }

    root.onclick = e => {
      const b = e.target.closest('button'), lf = e.target.closest('.lf');
      if (b) {
        const a = b.dataset.a;
        if (a === 'setup') return onSetup();
        if (a === 'ok') return decide();
        if (a === 'again') { first = (first + 1) % total; return round([...Array(total).keys()]); }
        if (a === 'cover') {
          if (phase === 'passed') return nextHide();
          if (phase === 'ready') return startOpen();
          if (phase === 'wait') return beginPick();
        }
        return;
      }
      if (!lf) return;
      const i = +lf.dataset.i;
      if (phase === 'pick') peek(i); else if (phase === 'open' && turn !== cpu) flip(i);
    };
    root.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('lf')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } };

    round([...Array(total).keys()]);
    return () => clear();
  }

  const demo = () => {
    const pts = [[70, 80, 20, 0], [180, 60, -40, 2], [280, 95, 75, 1], [95, 190, 140, 3], [250, 200, -10, 0], [160, 280, 60, 1], [60, 290, -70, 2], [285, 290, 30, 3], [175, 170, 100, 2]];
    return `<svg viewBox="0 0 340 346" aria-hidden="true">${defs('d')}<rect width="340" height="346" rx="24" fill="#7a5634"/>
      ${pts.map(([x, y, a, c], i) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(1.25)">${i === 4 ? `<ellipse rx="22" ry="15" fill="#5e4026"/><use href="#dbug"/><g transform="translate(0 -34) rotate(-20)">` : '<g>'}<use href="#dl${c}"/></g></g>`).join('')}</svg>`;
  };
  globalThis.HideGame = { start, demo };
}
