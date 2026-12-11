// トランプの画面。カードの絵は共通の部品を参照し、対戦中は動いたカードと変わった文字だけを書き換える。
{
  const { rank, suit, deck } = Cards;
  const { beep, hush } = Sound;
  const SUITS = [
    'M12 2C21 9 22.5 13 20 16c-2 2.4-5.2 1.8-6.8-.2.2 2.6 1 4.6 2.6 6.2H8.2c1.6-1.6 2.4-3.6 2.6-6.2-1.6 2-4.8 2.6-6.8.2C1.5 13 3 9 12 2Z',
    'M12 21.5C3 14 1.5 9.5 4 6c2.4-3.2 6.4-2.3 8 1 1.6-3.3 5.6-4.2 8-1 2.5 3.5 1 8-8 15.5Z',
    'M12 1.5 20.5 12 12 22.5 3.5 12Z',
    'M12 2a4.8 4.8 0 0 1 4.2 7.1 4.8 4.8 0 1 1-3 8.4c.2 2 .9 3.4 2.3 4.5h-7c1.4-1.1 2.1-2.5 2.3-4.5a4.8 4.8 0 1 1-3-8.4A4.8 4.8 0 0 1 12 2Z'
  ];
  const MARK = ['スペード', 'ハート', 'ダイヤ', 'クラブ'], FACE = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  const face = c => FACE[rank(c)] || String(rank(c));
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${SUITS.map((d, i) => `<path id="suit${i}" d="${d}"/>`).join('')}</defs></svg>`);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const anim = (el, frames, o) => { if (!calm.matches) el.animate(frames, { easing: 'ease-out', ...o }); };
  const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };

  // カード1枚。c が負なら裏向き
  function card(c = -1) {
    const el = document.createElement('div');
    el.innerHTML = '<b></b><svg viewBox="0 0 24 24" aria-hidden="true"><use/></svg>';
    el.setAttribute('role', 'img');
    show(el, c);
    return el;
  }
  function show(el, c) {
    el.className = `card ${c < 0 ? 'back' : suit(c) === 1 || suit(c) === 2 ? 'red' : ''}`;
    el.setAttribute('aria-label', c < 0 ? '裏向きのカード' : `${MARK[suit(c)]}の${face(c)}`);
    set(el.firstChild, c < 0 ? '' : face(c));
    if (c >= 0) el.querySelector('use').setAttribute('href', `#suit${suit(c)}`);
  }
  function flip(el, c, after) { // 横に縮めて、表にして、戻す
    anim(el, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: 110, easing: 'ease-in' });
    after(calm.matches ? 0 : 110, () => { show(el, c); anim(el, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 130 }); });
  }
  function clock() { // 途中でやめたときに、予約した動きをまとめて取り消せるタイマー
    let list = [];
    return { after: (ms, f) => { list.push(setTimeout(f, ms)); }, clear: () => { list.forEach(clearTimeout); list = []; hush(); } };
  }
  const tools = '<div class="tools"><button type="button" class="btn" data-a="again">最初から</button><button type="button" class="btn" data-a="setup">設定を変える</button></div>';

  // ---------------- ハイ＆ロー：予想は口で言い、タップした場所に次のカードを出すだけ ----------------
  const LAYOUT = [['横に<br>3枚', [3]], ['ピラミッド<br>3枚', [1, 2]], ['ピラミッド<br>6枚', [1, 2, 3]]]; // 段ごとの枚数
  const plan = rows => `<svg class="plan" viewBox="0 0 66 72" aria-hidden="true">${rows.map((k, y) => Array.from({ length: k }, (_, x) =>
    `<rect x="${33 - k * 11 + x * 22 + 2.5}" y="${36 - rows.length * 12 + y * 24 + 1.5}" width="17" height="21" rx="3"/>`).join('')).join('')}</svg>`;
  const layouts = LAYOUT.map(([name, rows], i) => [i, `${plan(rows)}${name}`]);

  function hilo(root, { layout, onSetup }) {
    const { after, clear } = clock(), rows = LAYOUT[layout][1];
    root.innerHTML = `<p class="status" role="status"></p><div class="piles rows${rows.length}">${rows.map(k => `<div>${'<button type="button" class="pile"><i></i></button>'.repeat(k)}</div>`).join('')}</div>${tools}`;
    const status = root.querySelector('.status'), again = root.querySelector('[data-a=again]');
    // 1か所につきカード2枚を使い回す（a が今のカード、b が次に上から来るカード）
    const piles = [...root.querySelectorAll('.pile')].map(el => { const a = card(), b = card(); el.prepend(a, b); return { el, a, b, was: el.querySelector('i') }; });
    let d;
    const count = () => {
      set(status, d.length ? `残り${d.length}枚` : 'カードがなくなりました');
      status.classList.toggle('end', !d.length); set(again, d.length ? '最初から' : 'もう一度配る');
    };
    function start() {
      clear(); d = deck();
      piles.forEach((p, i) => {
        p.now = d.pop(); p.busy = false; p.el.classList.remove('last'); p.b.style.visibility = 'hidden';
        show(p.a, p.now); set(p.was, '');
        anim(p.a, [{ transform: 'translateY(-50px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: i * 70, fill: 'backwards' });
      });
      beep(520, .06); count();
    }
    function draw(p) {
      if (p.busy || !d.length) return;
      p.busy = true;
      const next = d.pop(), old = p.now;
      p.now = next; show(p.b, -1); p.b.style.visibility = '';
      anim(p.b, [{ transform: 'translateY(-70%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180 }); // 裏向きで重ねてから、めくる
      beep(520, .06);
      after(260, () => flip(p.b, next, (ms, f) => after(ms, () => {
        f(); beep(700, .07);
        piles.forEach(x => x.el.classList.toggle('last', x === p));
        set(p.was, `前は ${face(old)}`); count();
        [p.a, p.b] = [p.b, p.a]; p.el.insertBefore(p.b, p.a); p.b.style.visibility = 'hidden'; // 役割を入れ替える
        p.busy = false;
      })));
    }
    root.onclick = e => {
      const pile = e.target.closest('.pile'), a = e.target.closest('[data-a]')?.dataset.a;
      if (pile) draw(piles.find(p => p.el === pile)); else if (a === 'setup') onSetup(); else if (a === 'again') start();
    };
    start();
    return clear;
  }

  // ---- ホームの見本 ----
  const mini = (c, x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-46" y="-66" width="92" height="132" rx="12" fill="#fffaf0" stroke="#1b2350" stroke-opacity=".25" stroke-width="2"/>${c < 0
    ? '<rect x="-37" y="-57" width="74" height="114" rx="7" fill="#2f3c86"/><path d="M0-38 24 0 0 38-24 0Z" fill="none" stroke="#ffcb3d" stroke-width="5"/>'
    : `<text x="-36" y="-34" font-size="30" font-weight="800" font-family="M PLUS Rounded 1c,sans-serif" fill="${suit(c) % 3 ? '#d92f1c' : '#1b2350'}">${face(c)}</text><use href="#suit${suit(c)}" transform="translate(-30 -18) scale(2.5)" fill="${suit(c) % 3 ? '#d92f1c' : '#1b2350'}"/>`}</g>`;
  const mat = (fill, edge, art) => `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="${edge}"/><rect width="340" height="339" rx="24" fill="${fill}"/>${art}</svg>`;
  const demo = {
    hilo: () => mat('#c8452f', '#8f2a1a', mini(13 + 6, 170, 92, 0) + mini(39 + 11, 112, 244, 0) + mini(2, 228, 244, 0))
  };
  globalThis.CardGames = { hilo, demo, layouts };
}
