// 「四方早押し」：画面の四面（辺の中央）を1人ずつ担当する早押しゲーム。2〜4人、個人戦。
// 画面の部品は対戦の開始時に1回だけ作り、あとは文字とクラスの切り替えだけで動かす。
{
  const SIDES = { 2: ['bottom', 'top'], 3: ['bottom', 'left', 'right'], 4: ['bottom', 'left', 'top', 'right'] };
  const KEYS = { s: 'bottom', w: 'top', a: 'left', d: 'right' };
  const COLORS = ['#d92f1c', '#1761b8', '#7a3aa8', '#0b6f69'];
  const DOTS = [[60, 52], [100, 40], [140, 56], [46, 92], [82, 84], [120, 88], [156, 96], [66, 130], [104, 126], [140, 138], [84, 162], [120, 164]];
  const STAR = 'M12 1.8 15.1 8.4 22.3 9.3 17 14.3 18.4 21.5 12 18 5.6 21.5 7 14.3 1.7 9.3 8.9 8.4Z';
  const rand = (a, b) => a + Math.random() * (b - a);
  const int = (a, b) => Math.floor(rand(a, b + 1));
  const shuffle = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

  // 体内時計を邪魔するリズム。p はお題までの進み具合（0〜1）、返すのは次の音までの時間（ミリ秒）
  const later = p => Math.max(0, (p - .25) / .75); // 最初の1/4は正しい1秒
  const TEMPO = [
    p => 1000 + rand(-1, 1) * 380 * later(p), // 合っている → だんだんばらつく
    p => 1000 - 400 * later(p),               // 合っている → 速くなる
    p => 1000 + 500 * later(p),               // 合っている → 遅くなる
    p => 650 + 750 * p,                       // 速い → 遅い
    p => 1400 - 780 * p                       // 遅い → 速い
  ];

  const RULES = [
    { id: 'count', name: '数かぞえ', how: '丸の数が指定の個数になったら押します。全員が1回ずつ押し、なった後に押した人の速い順で順位が決まります。1位が得点で、なる前に押した人はアウト。', text: g => `${g.goal}個になったらタップ！` },
    { id: 'time', name: '体内時計', how: 'お題の時間がたったと思ったら押します。一番近い人の得点。途中でずれていくリズムが邪魔をします。', text: g => `${g.goal}秒たったと思ったらタップ` },
    { id: 'mash', name: '連打', how: '5秒間に一番多く押した人の得点。', text: () => '5秒間、連打！' },
    { id: 'reflex', name: '反射神経', how: '真ん中に赤い星が出たら押します。いつ出るかは毎回変わります。全員が1回ずつ押し、出た後に押した人の速い順で順位が決まります。1位が得点で、出る前に押した人はアウト。', text: () => '赤い星が出たらタップ！' }
  ];

  // ctx: { root, sound, onSetup }
  function create({ root, sound: { beep, hush }, onSetup }) {
    let n, goalScore, only, pads = [], stage, big, score, alive, rule, g, phase = 'off', t0 = 0, guard = 0, trick = 0, bag = [], seen, timers = [], raf = 0;
    const after = (ms, f) => timers.push(setTimeout(f, ms));
    const clear = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); hush(); };
    const set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
    const tell = (i, t) => set(pads[i].tx, t);
    const all = f => pads.forEach((_, i) => f(i));
    const mark = (i, cls) => { pads[i].el.className = `pad ${pads[i].side} ${cls}`; };

    function points(i) { // 星は取った点の数だけ塗る
      pads[i].stars.forEach((el, k) => el.classList.toggle('on', k < score[i]));
      pads[i].bar.setAttribute('aria-label', `${score[i]}点`);
      set(pads[i].num, String(score[i]));
    }
    const pop = el => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: 'scale(2.2)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); };
    // 対戦中に初めて出る文字で待たされないよう、文字の形を先に読み込む
    const fonts = () => document.fonts?.load('20px "Dela Gothic One"', '0123456789P点秒個の勝ち！優勝同着時間切れ全員アウト位なしタップでスート数かぞえ体内時計連打反射神経').catch(() => {});
    function start(o) {
      fonts();
      ({ n, goal: goalScore, only } = o);
      score = Array(n).fill(0); bag = []; seen = new Set();
      root.innerHTML = SIDES[n].map((s, i) =>
        `<button type="button" tabindex="-1" class="pad ${s}" data-i="${i}" style="--c:${COLORS[i]}"><span class="in"><span class="sc"><i>P${i + 1}</i><svg class="stars" viewBox="0 0 ${goalScore * 25} 24" style="--k:${goalScore}" role="img">${Array.from({ length: goalScore }, (_, k) => `<g transform="translate(${k * 25 + .5} 0)"><path d="${STAR}"/></g>`).join('')}</svg></span><span class="tx"></span></span></button>`).join('')
        + `<div class="stage"><div class="disc"></div>
            <svg class="l count" viewBox="0 0 200 200" aria-hidden="true">${DOTS.map(([x, y]) => `<circle class="dot" cx="${x}" cy="${y}" r="13"/>`).join('')}</svg>
            <svg class="l time" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="52"/><path d="M100 66V100L122 114"/></svg>
            <svg class="l reflex" viewBox="0 0 200 200" aria-hidden="true"><path d="${STAR}" transform="translate(100 102) scale(6.2) translate(-12 -12)"/></svg>
            <div class="l mash"><div class="pie"><span class="r"><i></i></span><span class="l2"><i></i></span><b></b></div></div><div class="big"><span></span><span></span></div><div class="pts">${SIDES[n].map((s, i) => `<span class="${s}" style="color:${COLORS[i]}"><i>P${i + 1}</i><b>0</b>点</span>`).join('')}</div><div class="over"><b></b><button type="button" class="btn main" data-do="again">もう一度</button><button type="button" class="btn" data-do="setup">設定を変える</button></div></div>
          <button type="button" class="btn quit">やめる</button>`;
      pads = [...root.querySelectorAll('.pad')].map((el, i) => ({ el, side: SIDES[n][i], stars: [...el.querySelectorAll('.stars path')], bar: el.querySelector('.stars'), tx: el.querySelector('.tx') }));
      [...root.querySelectorAll('.pts b')].forEach((el, i) => { pads[i].num = el; });
      all(points);
      stage = root.querySelector('.stage'); big = [...root.querySelectorAll('.big span')];
      g = { dots: [...root.querySelectorAll('.dot')] };
      root.hidden = false; document.body.classList.add('lock');
      lobby();
    }
    function stop() { clear(); phase = 'off'; root.hidden = true; document.body.classList.remove('lock'); }

    const look = mode => { stage.dataset.m = mode; };
    // 中央の文字。向かいの席からも読めるように、上下両向きに出す。who は勝った人
    function say(t, who = -1) {
      look('text'); big.forEach(el => set(el, t));
      stage.classList.toggle('won', who >= 0);
      stage.classList.toggle('num', t.length === 1); // カウントダウンの数字は大きく
      if (who >= 0) stage.style.setProperty('--w', COLORS[who]);
    }

    function lobby() { // 全員が自分の面をタップしたら始まる
      clear(); phase = 'lobby'; alive = Array(n).fill(false);
      say('全員タップで\nスタート');
      all(i => { mark(i, ''); tell(i, 'ここをタップ'); });
    }
    function next() {
      clear(); phase = 'intro'; alive = Array(n).fill(true);
      if (!bag.length) bag = only >= 0 ? [only] : shuffle([...RULES.keys()]);
      rule = RULES[bag.pop()];
      g.goal = rule.id === 'count' ? int(5, 9) : rule.id === 'time' ? int(7, 13) : 0;
      g.at = Array(n).fill(0); g.shown = false; say(rule.id === 'count' ? `${g.goal}個` : rule.id === 'time' ? `${g.goal}秒` : rule.name);
      all(i => { mark(i, ''); tell(i, rule.text(g)); });
      beep(440, .1);
      const first = !seen.has(rule.id); seen.add(rule.id);
      after(first ? 2800 : 1700, run);
    }
    function run() {
      [3, 2, 1].forEach((k, j) => { beep(440, .1, j); after(j * 1000, () => say(String(k))); }); // 音は先に予約する // この間のタップは無視する
      beep(880, .3, 3);
      after(3000, () => {
        phase = 'run'; t0 = performance.now(); guard = t0 + 350;
        RUN[rule.id]();
      });
    }
    function live() { // 正解の瞬間。実際に画面へ出た時刻から計る
      g.shown = true; t0 = performance.now();
      raf = requestAnimationFrame(t => { t0 = Math.max(t0, t); });
      after(3000, endRank);
    }
    // 変わっていく画面を何回か見せてから、正解を出す
    function flow(fakes, gap, fake, real) {
      if (!fakes) { real(); live(); return; }
      fake(); after(gap(), () => flow(fakes - 1, gap, fake, real));
    }
    const RUN = {
      count() {
        let last = -1;
        look('count');
        const dots = k => { const on = new Set(shuffle([...DOTS.keys()]).slice(0, k)); g.dots.forEach((d, i) => d.classList.toggle('show', on.has(i))); };
        const fake = () => { let k; do k = g.goal + int(-3, 3); while (k === g.goal || k === last); last = k; dots(k); };
        flow(int(2, 6), () => rand(1400, 1900), fake, () => dots(g.goal));
      },
      time() {
        look('time');
        all(i => tell(i, `スタート！ ${g.goal}秒でタップ`));
        after(g.goal * 1000 + 4000, endTime);
        let k; do k = int(0, TEMPO.length - 1); while (k === trick); trick = k; // 前回と違う変わり方にする
        rhythm(TEMPO[k]);
      },
      reflex() { // 何もない画面で待たせて、突然マークを出す
        look('wait');
        after(rand(3000, 10000), () => { look('reflex'); live(); });
      },
      mash() {
        look('mash'); g.hits = Array(n).fill(0); g.draw = false; guard = 0;
        all(i => tell(i, '連打！'));
        after(5000, endMash);
      }
    };

    function rhythm(tempo) { // 音と時計の動きで刻む（音を切っていても見える）
      const icon = root.querySelector('.time');
      let due = t0;
      const wait = () => {
        due += tempo(Math.min(1, (due - t0) / (g.goal * 1000)));
        const ms = Math.max(0, due - performance.now());
        beep(1250, .05, ms / 1000);
        after(ms, () => {
          icon.animate([{ transform: 'scale(1.14)', opacity: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
          wait();
        });
      };
      wait();
    }
    function tap(i, t) {
      if (phase === 'lobby') {
        if (alive[i]) return;
        alive[i] = true; mark(i, 'win'); tell(i, 'OK！'); beep(520 + i * 70, .08);
        if (alive.every(Boolean)) after(600, next);
        return;
      }
      if (phase !== 'run' || !alive[i]) return;
      if (rule.id === 'mash') { // 数字の書き換えは0.08秒に1回まとめる
        g.hits[i]++;
        if (!g.draw) { g.draw = true; after(80, () => { g.draw = false; all(k => { if (g.hits[k]) tell(k, String(g.hits[k])); }); }); }
        return;
      }
      if (t < guard) return;
      // 1人1回だけ。正解の前か後かは、ここでは知らせず最後に判定する
      const clock = rule.id === 'time';
      g.at[i] = clock ? t - t0 : t; alive[i] = false;
      mark(i, 'wait'); tell(i, clock ? 'とめた！' : '押した！'); beep(520, .06);
      if (!alive.some(Boolean)) { clear(); after(500, clock ? endTime : endRank); }
    }
    function endRank() { // 正解が出てからの時間。マイナスはアウト、プラスは速い順に順位
      const ms = g.at.map(t => t ? (g.shown ? t - t0 : -1) : NaN), ok = ms.filter(v => v >= 0);
      const sec = v => `${v < 0 ? '−' : '＋'}${(Math.abs(v) / 1000).toFixed(3)}秒`;
      all(i => {
        const v = ms[i];
        if (v >= 0) tell(i, `${ok.filter(x => x < v).length + 1}位　${sec(v)}`);
        else tell(i, v < 0 ? `アウト${g.shown ? `　${sec(v)}` : ''}` : '押さなかった');
        mark(i, v >= 0 ? 'rank' : 'out rank');
      });
      if (!ok.length) return draw(ms.every(v => v < 0) ? '全員アウト' : '1位なし');
      const best = Math.min(...ok), who = [...ms.keys()].filter(i => ms[i] === best);
      if (who.length > 1) draw('同着！'); else win(who[0], false);
    }
    function endTime() {
      const diff = g.at.map(t => t ? Math.abs(t / 1000 - g.goal) : Infinity), best = Math.min(...diff);
      all(i => tell(i, g.at[i] ? `${(g.at[i] / 1000).toFixed(2)}秒` : '押さなかった'));
      if (best === Infinity) draw('時間切れ');
      else if (diff.filter(d => d === best).length > 1) draw('同着！');
      else win(diff.indexOf(best));
    }
    function endMash() {
      const best = Math.max(...g.hits), who = [...g.hits.keys()].filter(i => g.hits[i] === best);
      all(i => tell(i, `${g.hits[i]}回`));
      if (!best || who.length > 1) draw('同点'); else win(who[0]);
    }
    function win(i, plus = true) {
      clear(); phase = 'result';
      score[i]++; points(i); pop(pads[i].stars[score[i] - 1]); mark(i, plus ? 'win' : 'win rank');
      if (plus) tell(i, `${pads[i].tx.textContent}　+1点`);
      say(`P${i + 1}の勝ち！`, i);
      [523, 784].forEach((f, k) => beep(f, .18, k * .1));
      after(1500, () => { stage.classList.remove('won'); look('pts'); pop(pads[i].num); }); // 勝者の次に、全員の持ち点
      after(3500, () => score[i] >= goalScore ? finish(i) : next());
    }
    function draw(why) {
      clear(); phase = 'result';
      say(why);
      after(2600, next);
    }
    function finish(i) {
      phase = 'over'; look('over');
      set(root.querySelector('.over b'), `P${i + 1}の優勝`);
      all(k => { mark(k, k === i ? 'win' : 'wait'); tell(k, k === i ? '優勝！' : `${score[k]}点`); });
      [523, 659, 784, 1047].forEach((f, k) => beep(f, .25, k * .12));
    }

    root.addEventListener('pointerdown', e => {
      const el = e.target.closest('.pad');
      if (!el) return;
      e.preventDefault();
      hit(+el.dataset.i, e.timeStamp);
    });
    function hit(i, t) {
      const p = pads[i]; // 押した反応。動きは1つ作って使い回す
      if (p.flash) { p.flash.currentTime = 0; p.flash.play(); } else p.flash = p.el.firstChild.animate([{ opacity: .45 }, { opacity: 1 }], 160);
      tap(i, t);
    }
    addEventListener('keydown', e => {
      if (phase === 'off' || e.repeat) return;
      const i = pads.findIndex(p => p.side === KEYS[e.key.toLowerCase()]);
      if (i >= 0) { e.preventDefault(); hit(i, e.timeStamp); }
    });
    root.addEventListener('contextmenu', e => e.preventDefault());
    let sure = 0;
    root.addEventListener('click', e => {
      const what = e.target.dataset.do;
      if (what === 'setup') return onSetup();
      if (what === 'again') { score.fill(0); all(points); return lobby(); }
      if (!e.target.classList.contains('quit')) return;
      if (Date.now() < sure || phase === 'over' || phase === 'lobby') return onSetup();
      sure = Date.now() + 2500; e.target.textContent = 'もう一度で終了'; // 対戦中の押し間違いを防ぐ
      setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'やめる'; }, 2500);
    });
    document.addEventListener('visibilitychange', () => { // 画面を離れたら、得点はそのままで待機に戻す
      if (document.hidden && ['intro', 'run'].includes(phase)) lobby();
    });
    return { start, stop };
  }

  const demo = () => `<svg viewBox="0 0 340 346" aria-hidden="true"><rect width="340" height="346" rx="24" fill="#b5a47c"/><rect width="340" height="339" rx="24" fill="#f3e6c2"/>
    <path d="M85 339v-34a30 30 0 0 1 30-30h110a30 30 0 0 1 30 30v34Z" fill="${COLORS[0]}"/><path d="M85 0v34a30 30 0 0 0 30 30h110a30 30 0 0 0 30-30V0Z" fill="${COLORS[2]}"/>
    <path d="M0 85h34a30 30 0 0 1 30 30v110a30 30 0 0 1-30 30H0Z" fill="${COLORS[1]}"/><path d="M340 85h-34a30 30 0 0 0-30 30v110a30 30 0 0 0 30 30h34Z" fill="${COLORS[3]}"/>
    <circle cx="170" cy="170" r="84" fill="#fffaf0"/>${DOTS.slice(0, 7).map(([x, y]) => `<circle cx="${70 + x * .96}" cy="${80 + y * .96}" r="12" fill="#1b2350"/>`).join('')}</svg>`;
  globalThis.QuickGame = { create, demo, RULES };
}
