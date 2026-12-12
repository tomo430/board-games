// 「チンチロ」：どんぶりにサイコロ3つを振って、役を見る。何人でも（順番に1台を回して振る）。
// どんぶりは最初に1回だけ描く。振るたびに動かすのはサイコロ3つの位置と目だけ（転がる動きはCSSに任せる）。
{
  const { beep, hush } = Sound;
  const PIPS = { 1: [[30, 30]], 2: [[17, 17], [43, 43]], 3: [[16, 16], [30, 30], [44, 44]], 4: [[17, 17], [43, 17], [17, 43], [43, 43]],
    5: [[16, 16], [44, 16], [30, 30], [16, 44], [44, 44]], 6: [[17, 15], [43, 15], [17, 30], [43, 30], [17, 45], [43, 45]] };
  const face = v => `<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="2" width="56" height="56" rx="12" fill="#fffdf8" stroke="#cfc7b6" stroke-width="2"/>${
    PIPS[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${v === 1 ? 10 : 5.6}" fill="${v === 1 ? '#d62a1e' : '#1b2350'}"/>`).join('')}</svg>`;
  const bowl = id => `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="${id}" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fbf8f1"/><stop offset=".75" stop-color="#e6dfd0"/><stop offset="1" stop-color="#cfc5b1"/></radialGradient></defs>
    <circle cx="50" cy="51.5" r="47" fill="#0002"/><circle cx="50" cy="50" r="47" fill="#2c3d78"/><circle cx="50" cy="50" r="43.5" fill="#f6f2ea"/>
    <circle cx="50" cy="50" r="40" fill="url(#${id})"/></svg>`;

  // 役。rank が大きいほど強い
  function role(d, out) {
    if (out) return { name: 'ションベン', note: 'サイコロがどんぶりから出ました。負け', kind: 'lose', rank: -2 };
    const [a, b, c] = [...d].sort((x, y) => x - y);
    if (a === c) return a === 1 ? { name: 'ピンゾロ', note: '1・1・1　いちばん強い役（5倍づけ）', kind: 'top', rank: 100 }
      : { name: `${a}のアラシ`, note: `${a}のゾロ目（3倍づけ）`, kind: 'top', rank: 90 + a };
    if (a === 4 && b === 5 && c === 6) return { name: 'シゴロ', note: '4・5・6（2倍づけ）', kind: 'top', rank: 80 };
    if (a === 1 && b === 2 && c === 3) return { name: 'ヒフミ', note: '1・2・3　負け（2倍払い）', kind: 'lose', rank: -1 };
    if (a === b || b === c) { const m = a === b ? c : a; return { name: `${m}の目`, note: '', kind: 'eye', rank: m }; }
    return { name: '目なし', note: '', kind: 'none', rank: 0 };
  }

  function start(root, { piss, onSetup }) {
    let tries = 0, busy = false, final = true, timers = [];
    const after = (ms, f) => { timers.push(setTimeout(f, ms)); };
    root.innerHTML = `<div class="cc"><div class="cc-bowl">${bowl('ccg')}</div>${'<div class="dc"></div>'.repeat(3)}</div>
      <div class="cc-res" role="status"><b>どんぶりをタップして振ろう</b><span></span></div>
      <div class="tools"><button type="button" class="btn main" data-a="roll">振る</button><button type="button" class="btn" data-a="setup">設定を変える</button></div>
      <details class="cc-help"><summary>役の強さ</summary><ol>
        <li><b>ピンゾロ</b> 1・1・1（5倍づけ）</li><li><b>アラシ</b> 2〜6のゾロ目（3倍づけ）</li><li><b>シゴロ</b> 4・5・6（2倍づけ）</li>
        <li><b>目</b> 2つそろって、残り1つの数が「目」。6の目が強く、1の目が弱い</li><li><b>目なし</b> 役なし。3回まで振り直せて、3回とも目なしなら負け</li>
        <li><b>ヒフミ</b> 1・2・3　負け（2倍払い）</li>${piss ? '<li><b>ションベン</b> サイコロがどんぶりから出たら負け</li>' : ''}</ol></details>`;
    const $ = s => root.querySelector(s), dice = [...root.querySelectorAll('.dc')], res = $('.cc-res'), btn = $('[data-a=roll]');
    const show = (title, note, kind) => { res.className = `cc-res ${kind || ''}`; res.firstChild.textContent = title; res.lastChild.textContent = note; };

    // 重ならない場所を3つ（中心からの距離と角度で、どんぶりの内側に）
    function spots() {
      for (;;) {
        const p = Array.from({ length: 3 }, () => { const r = Math.sqrt(Math.random()) * 24, a = Math.random() * 6.283; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
        if (p.every((q, i) => p.every((s, j) => i >= j || (q[0] - s[0]) ** 2 + (q[1] - s[1]) ** 2 > 21 * 21))) return p;
      }
    }
    function put(el, x, y, v) {
      el.style.cssText = `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--r:${Math.random() * 90 - 45 | 0}deg`;
      el.innerHTML = face(v);
    }
    // なめらかに転がす：どんぶりの中の数か所を曲線でつなぎ、だんだん遅くなって止まる。
    // 動きはブラウザに任せる（位置と回転だけ。1回作って渡すだけなので軽い）
    function tumble(el, x, y, delay) {
      const r = parseFloat(el.style.getPropertyValue('--r')), spin = (720 + Math.random() * 540) * (Math.random() < .5 ? -1 : 1);
      const pt = () => { const d = Math.sqrt(Math.random()) * 27, a = Math.random() * 6.283; return [50 + d * Math.cos(a), 50 + d * Math.sin(a)]; };
      const a0 = Math.random() * 6.283, P = [[50 + 70 * Math.cos(a0), 50 + 70 * Math.sin(a0)], pt(), pt(), pt(), [x, y], [x, y]];
      const cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); };
      const at = u => { // u: 0〜1 の道のり
        const seg = Math.min(3, u * 4 | 0), t = u * 4 - seg, q = [P[Math.max(0, seg - 1)], P[seg], P[seg + 1], P[seg + 2]];
        return [0, 1].map(k => cr(q[0][k], q[1][k], q[2][k], q[3][k], t));
      };
      const frames = [];
      for (let i = 0; i <= 48; i++) {
        const t = i / 48, u = 1 - (1 - t) ** 2.6, [px, py] = at(u); // 最初は速く、最後はゆっくり
        const hop = Math.abs(Math.sin(u * Math.PI * 4)) * (1 - u) * .09; // 跳ねるたびに少しだけ浮く
        frames.push({ transform: `translate(${((px - x) / 17 * 100).toFixed(1)}%,${((py - y) / 17 * 100).toFixed(1)}%) rotate(${(r - spin * (1 - u)).toFixed(1)}deg) scale(${(1 + (1 - t) ** 3 * .45 + hop).toFixed(3)})`, opacity: t < .06 ? t / .06 : 1 });
      }
      el.getAnimations().forEach(a => a.cancel());
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      el.animate(frames, { duration: 1700, delay, easing: 'linear', fill: 'backwards' });
    }

    function roll() {
      if (busy) return;
      busy = true; btn.disabled = true;
      if (final) tries = 0; // 前の人の結果が出ていたら、次の人の1回目
      tries++;
      const vals = dice.map(() => 1 + Math.random() * 6 | 0), out = piss && Math.random() < .04 ? Math.random() * 3 | 0 : -1;
      const pos = spots();
      if (out >= 0) { const a = Math.random() * 6.283; pos[out] = [50 + 49 * Math.cos(a), 50 + 49 * Math.sin(a)]; }
      const cup = $('.cc-bowl'); cup.classList.remove('shake'); void cup.offsetWidth; cup.classList.add('shake');
      dice.forEach((el, i) => { el.classList.remove('out'); put(el, pos[i][0], pos[i][1], 1 + Math.random() * 6 | 0); tumble(el, pos[i][0], pos[i][1], i * 70); });
      show(`${tries}回目…`, '', 'wait');
      [0, 110, 230, 370, 540].forEach(t => after(t, () => dice.forEach(el => { el.innerHTML = face(1 + Math.random() * 6 | 0); }))); // 速く転がっている間だけ目が変わる
      after(760, () => dice.forEach((el, i) => { el.innerHTML = face(vals[i]); })); // まだ転がっているうちに最後の目にして、止まる時には変えない
      [300, 620, 930, 1210, 1460].forEach((t, k) => after(t, () => beep(1400 - k * 90, .035 - k * .004))); // カラン、カラン…と当たる音
      after(1800, () => {
        dice.forEach((el, i) => el.classList.toggle('out', i === out));
        const r = role(vals, out >= 0);
        let title = r.name, note = r.note, kind = r.kind;
        if (r.kind === 'none') {
          note = tries < 3 ? `もう一度振れます（あと${3 - tries}回）` : '3回とも目なし。負け';
          if (tries >= 3) kind = 'lose';
        }
        show(title, note, kind);
        final = r.kind !== 'none' || tries >= 3;
        if (kind === 'top') [523, 659, 784, 1047].forEach((f, k) => beep(f, .16, k * .09));
        else if (kind === 'lose') beep(180, .35);
        else if (kind === 'eye') beep(660, .12);
        else beep(330, .1);
        set(btn, final ? '次の人が振る' : `もう一回（${tries + 1}回目）`);
        busy = false; btn.disabled = false;
      });
    }
    const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };

    // 最初は3つ並べて置いておく
    [[35, 50, 6], [50, 42, 5], [65, 50, 4]].forEach(([x, y, v], i) => put(dice[i], x, y, v));
    root.onclick = e => {
      const b = e.target.closest('button');
      if (b?.dataset.a === 'setup') return onSetup();
      if (b?.dataset.a === 'roll' || e.target.closest('.cc')) roll();
    };
    return () => { timers.forEach(clearTimeout); hush(); };
  }

  const demo = () => `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="#7b2b25"/>
    <g transform="translate(20 23) scale(3)">${bowl('ccd').replace(/<\/?svg[^>]*>/g, '')}</g>
    ${[[112, 160, -18, 4], [178, 128, 12, 5], [212, 205, -8, 6]].map(([x, y, a, v]) => `<g transform="translate(${x} ${y}) rotate(${a}) translate(-30 -30)">${face(v).replace(/<\/?svg[^>]*>/g, '')}</g>`).join('')}</svg>`;

  globalThis.ChinchiroGame = { start, demo, role };
}
