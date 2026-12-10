// 「かさねてサンモク」の盤と手持ちの表示・操作。進行（手番・勝敗・CPU）は app.js が受け持つ。
{
  const COLORS = [['#d92f1c', '#8e1609', '#ff8a72', '赤'], ['#1761b8', '#0b3a78', '#6fb0f5', '青']];
  const NAMES = ['小', '中', '大'];

  // 色のグラデーションは1か所にまとめて全部のコップで使い回す（コップごとに作ると重い）
  const stops = (...l) => l.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${COLORS.map(([f, d, l], i) =>
    `<linearGradient id="cupB${i}">${stops([0, d], [.2, f], [.36, l], [.52, f], [.8, f], [1, d])}</linearGradient>
     <linearGradient id="cupT${i}" x2="0" y2="1">${stops([0, l], [1, f])}</linearGradient>
     <linearGradient id="cupI${i}" x2="0" y2="1">${stops([0, f], [1, l])}</linearGradient>`).join('')}</defs></svg>`);

  // 伏せたコップ。100×100 の枠の下端にそろえて描く。溝の数も大きさを表す（小1・中2・大3）
  function cup(side, size) {
    const deep = COLORS[side][1], w = [23, 34, 45][size], h = [42, 62, 82][size], t = w * .72, e = w * .17, te = t * .2;
    const by = 90 - e * .6, ty = by - h + te, lip = 5 + size * 1.5, bw = w * .93;
    const X = k => bw + (t - bw) * k, Y = k => by - lip + (ty - by + lip) * k; // k: 0=ふちの上 1=天面
    const groove = k => { const x = X(k), y = Y(k), c = e * (1 - k * .2) * 2; return `M${50 - x} ${y}Q50 ${y + c} ${50 + x} ${y}`; };
    const lines = Array.from({ length: size + 1 }, (_, i) => .2 + i * .13);
    return `<ellipse cx="50" cy="${by + e * .75}" rx="${w * 1.06}" ry="${e * 1.1}" fill="#1b2350" opacity=".2"/>
      <path d="M${50 - bw} ${by - lip}L${50 - t} ${ty}Q50 ${ty - te * 2} ${50 + t} ${ty}L${50 + bw} ${by - lip}Q50 ${by - lip + e * 2} ${50 - bw} ${by - lip}Z" fill="url(#cupB${side})"/>
      <path d="${lines.map(groove).join('')}" fill="none" stroke="${deep}" stroke-opacity=".5" stroke-width="1.6"/>
      <path d="${lines.map(k => groove(k - .025)).join('')}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>
      <path d="M${50 - w} ${by - lip + 2}Q${50 - w} ${by - lip - 1} ${50 - bw} ${by - lip - 1}Q50 ${by - lip - 1 + e * 2} ${50 + bw} ${by - lip - 1}Q${50 + w} ${by - lip - 1} ${50 + w} ${by - lip + 2}V${by - 1}Q50 ${by - 1 + e * 2.1} ${50 - w} ${by - 1}Z" fill="url(#cupB${side})"/>
      <path d="M${50 - bw} ${by - lip - .6}Q50 ${by - lip - .6 + e * 2} ${50 + bw} ${by - lip - .6}" fill="none" stroke="${deep}" stroke-opacity=".55" stroke-width="1.4"/>
      <ellipse cx="50" cy="${ty}" rx="${t}" ry="${te}" fill="url(#cupT${side})"/>
      <ellipse cx="50" cy="${ty + te * .06}" rx="${t * .74}" ry="${te * .68}" fill="url(#cupI${side})" stroke="${deep}" stroke-opacity=".35" stroke-width="1"/>
      <path d="M${50 - t * .66} ${ty + te * 1.5}L${50 - X(.62) * .7} ${Y(.62) + e * .9}" stroke="#fff" stroke-opacity=".55" stroke-width="${w * .1}" stroke-linecap="round"/>`;
  }
  // 6種類のコップは最初に1回だけ描き、盤や手持ちではそれを参照する
  document.querySelector('#cupB0').parentNode.insertAdjacentHTML('beforeend', [0, 1].map(p => [0, 1, 2].map(s => `<g id="cup${p}${s}">${cup(p, s)}</g>`).join('')).join(''));
  const use = (side, size) => `<use href="#cup${side}${size}"/>`;
  const pic = art => `<svg viewBox="0 0 100 100" aria-hidden="true">${art}</svg>`;

  const demo = () => {
    const cups = { 0: [1, 1], 1: [0, 2], 3: [1, 0], 4: [0, 1], 5: [1, 2], 6: [0, 0] };
    return `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="#0e4f4c"/><rect width="340" height="339" rx="24" fill="#1c7d78"/>${Array.from({ length: 9 }, (_, c) =>
      `<g transform="translate(${14 + c % 3 * 106} ${14 + (c / 3 | 0) * 106})"><rect width="100" height="100" rx="14" fill="#fffaf0"/>${cups[c] ? `<g transform="translate(5 3) scale(.9)">${use(...cups[c])}</g>` : ''}</g>`).join('')}</svg>`;
  };

  // ctx: { board, seats, game(), myTurn(), play(手) }
  function create(ctx) {
    let cells = [], sel = -1; // sel: 選んでいるコップ（手の from と同じ番号）

    function build() {
      const { board } = ctx;
      board.innerHTML = `<div class="nine">${Array.from({ length: 9 }, (_, c) => `<button type="button" class="cell" data-c="${c}"></button>`).join('')}</div>`;
      board.style.width = 'min(100%, 520px, max(270px, calc(100vh - 350px)))';
      cells = [...board.querySelectorAll('.cell')];
      cells.forEach((_, c) => show(c));
      sel = -1;
    }
    function show(c) {
      const t = ctx.game().b.top(c), row = `${(c / 3 | 0) + 1}段目の${c % 3 + 1}列目`;
      cells[c].innerHTML = t ? pic(use(...t)) : '';
      cells[c].setAttribute('aria-label', `${row}、${t ? COLORS[t[0]][3] + 'の' + NAMES[t[1]] : '空き'}`);
    }
    function stock(side, seat) { // 手持ちのボタン（席の欄に入れる）
      return `<span class="stock">${[2, 1, 0].map(s => `<button type="button" data-seat="${seat}" data-s="${s}" aria-pressed="false">${pic(use(side, s))}<i></i></button>`).join('')}</span>`;
    }
    function refresh() {
      const G = ctx.game();
      ctx.seats.querySelectorAll('.stock button').forEach(el => {
        const side = G.seats[el.dataset.seat].side, s = +el.dataset.s, n = G.b.stock(side, s);
        const off = !n || !ctx.myTurn() || G.seats[G.turn].side !== side;
        if (el.disabled !== off) el.disabled = off;
        if (el.dataset.n === String(n)) return; // 個数が変わったボタンだけ書き換える
        el.dataset.n = n;
        el.querySelector('i').textContent = `×${n}`;
        el.setAttribute('aria-label', `${COLORS[side][3]}の${NAMES[s]}、残り${n}個`);
        el.classList.toggle('none', !n);
      });
    }
    function select(from) {
      const G = ctx.game(), ok = from < 0 ? [] : G.b.targets(from);
      sel = from;
      cells.forEach((el, c) => { el.classList.toggle('ok', ok.includes(c)); el.classList.toggle('up', from - 3 === c); });
      ctx.seats.querySelectorAll('.stock button').forEach(el => el.setAttribute('aria-pressed', +el.dataset.seat === G.turn && +el.dataset.s === from));
    }
    function move(m, ms) { // 着手後に呼ばれる。変わったマスだけ描き直す
      const from = m / 9 | 0, to = m % 9;
      select(-1);
      cells.forEach(el => el.classList.remove('last', 'from'));
      if (from > 2) { show(from - 3); cells[from - 3].classList.add('from'); }
      show(to);
      if (!ms) return;
      const el = cells[to], art = el.firstChild;
      const a = from > 2 ? cells[from - 3].getBoundingClientRect() : null, b = el.getBoundingClientRect();
      art.style.cssText = `--x:${a ? a.left - b.left : 0}px;--y:${a ? a.top - b.top : -b.height * .55}px;--o:${a ? 1 : 0};--t:${ms}ms`;
      art.classList.add('slide'); el.classList.add('busy');
      art.addEventListener('animationend', () => { art.classList.remove('slide'); el.classList.remove('busy'); }, { once: true });
    }
    function rings() {
      const G = ctx.game(), last = G.hist[G.hist.length - 1];
      cells.forEach((el, c) => {
        el.classList.toggle('win', !!G.win && G.win.includes(c));
        el.classList.toggle('last', !G.win && !!last && last.c % 9 === c);
      });
    }

    ctx.seats.addEventListener('click', e => {
      const el = e.target.closest('.stock button');
      if (!el || el.disabled || !ctx.myTurn()) return;
      select(sel === +el.dataset.s ? -1 : +el.dataset.s);
    });
    ctx.board.addEventListener('click', e => {
      const el = e.target.closest('.cell');
      if (!el || !ctx.myTurn()) return;
      const G = ctx.game(), c = +el.dataset.c, t = G.b.top(c);
      if (sel >= 0 && G.b.targets(sel).includes(c)) return ctx.play(sel * 9 + c);
      select(t && t[0] === G.seats[G.turn].side && sel !== c + 3 ? c + 3 : -1); // 選び直し・取り消し
    });
    return { build, stock, refresh, move, rings };
  }
  globalThis.CupsView = { create, demo, icon: side => `<g transform="translate(-20 -20) scale(.4)">${use(side, 2)}</g>` };
}
