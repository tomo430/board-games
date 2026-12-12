// 画面と進行。ゲームを増やすときは GAMES に項目を足す。
{
  const { beep } = Sound;
  const $ = id => document.getElementById(id);
  const U = 40, PAD = 14; // 1マスの大きさ / 盤の縁（SVG単位）

  // Four in a Row 用：同系色で彫り込んだ模様（星・月）
  const CARVE = [
    ['#8e1609', 'M0-9.5 2.8-3.2 9.5-2.6 4.4 1.9 5.9 8.5 0 5 -5.9 8.5 -4.4 1.9 -9.5-2.6 -2.8-3.2Z'],
    ['#0b3a78', 'M3.2-8.6A9 9 0 1 0 8.6 4.2 7.4 7.4 0 0 1 3.2-8.6Z']
  ];

  const GAMES = {
    four: {
      name: 'Four in a Row', lead: '列を選んでコマを落とす、重力つきの四目並べ。', gravity: true, carved: true,
      colors: [['#d92f1c', '#fff', '赤'], ['#1761b8', '#fff', '青']],
      grids: [[6, 5], [7, 6], [8, 7], [9, 7], [10, 8]],
      opts: [['fsp', '特殊ルール', [[0, 'なし'], [1, '重力反転']]], ['fev', '反転の間隔', [[4, '4手ごと'], [5, '5手ごと'], [7, '7手ごと']], o => o.fsp === 1]],
      board: s => { const [w, h] = s.grid; return { w, h, k: 4, flip: s.fsp === 1 ? s.fev : 0 }; },
      demo: [7, 6, '35r36b37r38b28b29r30b31r21r22r23b24b15r17r39b']
    },
    gomoku: {
      name: '五目並べ', lead: '好きな場所に石を置いて、先に5つ並べる。四目並べも選べる。', gravity: false,
      opts: [['gk', 'ルール', [[5, '五目並べ'], [4, '四目並べ']]], ['gsp', '特殊ルール', [[0, 'なし'], [1, '3つ並べたら負け']]]],
      colors: [['#1c1c22', '#000', '黒'], ['#fffdf6', '#a89a7c', '白']], sizes: [13, 15],
      board: s => ({ w: s.size, h: s.size, k: s.gk === 4 ? 4 : 5, three: s.gsp === 1 }),
      demo: [9, 9, '40r30b31r39b41r42b50r49b22r32b48r58b59r51b']
    },
    cups: { // ルールは cups.js、盤の表示と操作は cups-view.js
      name: 'かさねてサンモク', lead: 'コップをかぶせて奪い合う三目並べ。', cups: true, max: 2,
      colors: [['', '', '赤'], ['', '', '青']],
      rule: 'コップを3つ、縦・横・斜めのどれかに並べたら勝ち。手持ちを置くか、盤の自分のコップを動かします。大きいコップは、小さいコップの上にかぶせられます。動かしたあとに相手の3つ並びが現れたら、相手の勝ち。同じ局面が3回出たら引き分けです。'
    },
    quick: { // ルールも画面も quick.js
      name: '四方早押し', lead: '画面の四面に分かれて座る、早押し対決。', quick: true, min: 2,
      rule: '端末を机に置き、四面に1人ずつ座って、自分の色の面をタップします。どのルールも3・2・1のあとにスタートします。パソコンでは W・A・S・D キーでも遊べます。'
    },
    reversi: { // ルールとCPUは reversi.js、画面は reversi-view.js
      name: 'くるくるリバーシ', lead: '1手ごとに盤が回る、予想外のリバーシ。', max: 2, art: ReversiGame.demo,
      opts: [['rvsize', '盤の大きさ', [[6, '6×6'], [8, '8×8'], [10, '10×10']]], ['rvturn', '回る向き', [[0, '右'], [1, '左'], [2, '交互'], [3, 'なし']]]],
      rule: o => '相手の石をはさむと、自分の色に裏返ります。置ける場所がないときはパス。どちらも置けなくなったとき、石の多い人の勝ちです。黒が先手で、黒を持つ人は1戦ごとに入れ替わります。'
        + (o.rvturn === 3 ? '盤は回りません。' : `裏返した後、同じ色のマスでつながった四角い輪ごとに、石が1マスずつ${['右回りに', '左回りに', '右回り・左回りの順で交互に'][o.rvturn]}動きます。`),
      own: (root, o) => ReversiGame.start(root, { n: o.rvsize, turn: o.rvturn, humans: people(), level: o.level, onSetup: o.onSetup })
    },
    bridge: { // ルールとCPUは bridge.js、画面は bridge-view.js
      name: 'はしわたし', lead: '棒をつないで、先に向こう岸まで渡ろう。', max: 2, art: BridgeGame.demo,
      opts: [['brsize', '盤の大きさ', [[4, '小'], [5, '中'], [7, '大']]]],
      rule: () => '赤は赤い点どうしをつないで上から下へ、青は青い点どうしをつないで左から右へ渡ります。自分の番に、点と点の間（1辺の長さ）に棒を1本置きます。空いていればどこでも置けます。棒は交差できないので、置いた棒で相手の道をふさげます。先に向こう岸までつながった方の勝ち。引き分けはありません。先手は1戦ごとに入れ替わります。',
      own: (root, o) => BridgeGame.start(root, { k: o.brsize, humans: people(), level: o.level, onSetup: o.onSetup })
    },
    maze: { // ルールとCPUは maze.js、画面は maze-view.js
      name: '通せんぼ', lead: '進むか、壁で邪魔するか。先に向こう側へ。', max: 2, art: MazeGame.demo,
      opts: [['mzsize', '盤の大きさ', [[5, '5×5'], [7, '7×7'], [9, '9×9']]]],
      rule: o => `赤は上から下の辺へ、青は左から右の辺へ進みます。先に着いた方の勝ち。自分の番には「1マス進む」か「壁を1枚置く」のどちらかをします。壁は2マス分の長さで、1人${MazeEngine.WALLS[o.mzsize]}枚まで。相手の道を完全にふさぐ置き方はできません。コマは上下左右に1マスずつ進み、相手のコマがいるマスには入れません。進めず壁もないときはパスです。先手は1戦ごとに入れ替わります。`,
      own: (root, o) => MazeGame.start(root, { n: o.mzsize, humans: people(), level: o.level, onSetup: o.onSetup })
    },
    chinchiro: { // 遊び方も画面も chinchiro.js
      name: 'チンチロ', lead: 'どんぶりにサイコロ3つ。出た役で勝負。', anyone: true, art: ChinchiroGame.demo,
      opts: [['ccsb', 'ションベン（サイコロが外に出たら負け）', [[1, 'あり'], [0, 'なし']]]],
      rule: o => `順番に1台を回して、どんぶりをタップ（または「振る」）でサイコロ3つを振ります。振り終わると役が出ます。目なしのときは3回まで振り直せます。強い順に、ピンゾロ（1・1・1）、アラシ（ゾロ目）、シゴロ（4・5・6）、目（2つそろって残り1つの数。6が強い）、目なし、ヒフミ（1・2・3）${o.ccsb ? '・ションベン' : ''}です。出た役で、みんなで勝ち負けを決めてください。`,
      own: (root, o) => ChinchiroGame.start(root, { piss: o.ccsb === 1, onSetup: o.onSetup })
    },
    spot: { // 遊び方も画面も spot.js
      name: 'トランプ間違い探し', lead: '覚えて、隠して、1枚だけ変わったのはどれ？', anyone: true, art: SpotGame.demo,
      opts: [['splv', '難しさ', SpotGame.LEVELS.map((l, i) => [i, `${l.name}<br>${l.n}枚`]), null, 'pics']],
      rule: o => { const l = SpotGame.LEVELS[o.splv]; return `散らばった${l.n}枚のトランプを${l.sec}秒で覚えます。「覚えた！」で早めに進めることもできます。カーテンが閉まって開くと、1枚だけ別のカードに変わっています。変わったカードをタップしてください。難しいほど、元のカードに似たカードに変わります。`; },
      own: (root, o) => SpotGame.start(root, { level: o.splv, onSetup: o.onSetup })
    },
    hide: { // 遊び方も画面も hide.js
      name: 'おちばめくり', lead: '落ち葉の下にいもむしを隠して、順番にめくる。', max: 4, nolevel: true, art: HideGame.demo,
      opts: [['hdn', '葉っぱの数', [[10, '10枚'], [15, '15枚'], [20, '20枚']]]],
      rule: o => `${o.hdn}枚の落ち葉が散らばっています。まず1人ずつ、好きな葉っぱの下にいもむしを1匹隠します。隠している間、ほかの人は見ないでください。同じ葉っぱに何人隠してもかまいません。全員隠したら、順番に葉っぱを1枚ずつめくります。いもむしが出たら、めくった人はアウト（自分のいもむしでもアウト）。最後まで残った人の勝ちです。いもむしが全部出ても2人以上残っていたら、残った人で隠し直します。1人のときはCPUと対戦します。`,
      own: (root, o) => HideGame.start(root, { n: o.hdn, humans: people(), onSetup: o.onSetup })
    },
    memory: { // 遊び方も画面も memory.js（カードの絵は spot.js と共通）
      name: 'ぐるぐる神経衰弱', lead: 'カードがぐるぐる回る、覚えきれない神経衰弱。', max: 4, art: MemoryGame.demo,
      opts: [['mmsize', 'カードの枚数', MemoryGame.SIZES.map(([w, h], i) => [i, `${w}×${h}<br>${w * h - (w * h) % 2}枚`])]],
      rule: () => '裏向きのカードを2枚めくり、同じ数字ならもらえて、もう一度めくれます。違ったら裏に戻して次の人へ。しばらくすると、カードが回りはじめます。1回目は一番外側の輪だけ、2回目からはすべての輪が1マスずつ回ります（外側から右回り・左回りと交互）。回る間隔はだんだん短くなり、最後は1手ごとに回ります。残り4枚になると、4枚が完全にシャッフルされます。多く取った人の勝ち。1人のときはCPUと対戦します。',
      own: (root, o) => MemoryGame.start(root, { size: o.mmsize, humans: people(), level: o.level, onSetup: o.onSetup })
    },
    hilo: { // トランプの共通部品は cards.js、画面は cards-view.js
      name: 'ハイ＆ロー', lead: '次のカードは上か下か。予想してタップ。', anyone: true, art: CardGames.demo.hilo,
      own: (root, o) => CardGames.hilo(root, { layout: o.hllay, onSetup: o.onSetup }),
      opts: [['hllay', 'カードの並べ方', CardGames.layouts, null, 'pics']],
      rule: () => '出ているカードより次が高いか低いかを、声に出して予想します。選んだカードをタップすると、その上に次のカードが出ます。'
    }
  };

  // ---- 盤の描画 ----
  const at = (c, w) => [PAD + (c % w + .5) * U, PAD + ((c / w | 0) + .5) * U];
  const piece = (game, i) => {
    const g = GAMES[game], [fill, ink] = g.colors[i];
    if (g.cups) return CupsView.icon(i);
    if (g.carved) {
      const [deep, d] = CARVE[i];
      return `<circle r="18" fill="${deep}"/><circle r="16.4" cy="-.8" fill="${fill}"/><circle r="12.6" fill="${deep}" fill-opacity=".28"/><path d="${d}" fill="#fff" fill-opacity=".45" transform="translate(0 1.1)"/><path d="${d}" fill="${deep}"/>`;
    }
    return `<circle r="17" cy="1.6" fill="#0004"/><circle r="16.6" fill="${fill}" stroke="${ink}" stroke-width=".8"/>`;
  };

  // 盤は「奥 → コマ → 手前の枠」の重ね。枠は穴を抜いた1本のパスなので描画が軽い
  const dims = ({ w, h }) => [w * U + PAD * 2, h * U + PAD * 2];
  function backArt(game, conf) {
    const { w, h } = conf, [W, H] = dims(conf);
    if (GAMES[game].gravity) return `<rect x="4" y="4" width="${W - 8}" height="${H - 10}" rx="18" fill="#d9ceb4"/>`;
    const a = PAD + U / 2, stars = w === 9 ? [2, 4, 6] : [3, (w - 1) / 2, w - 4];
    return `<rect width="${W}" height="${H}" rx="14" fill="#9a5f26"/><rect width="${W}" height="${H - 6}" rx="14" fill="#e6b066"/>
      <path d="${Array.from({ length: w }, (_, i) => `M${a + i * U} ${a}V${H - a}`).join('')}${Array.from({ length: h }, (_, i) => `M${a} ${a + i * U}H${W - a}`).join('')}" stroke="#4a2c10" stroke-width="1.4" stroke-linecap="square"/>
      ${stars.flatMap(y => stars.map(x => `<circle cx="${a + x * U}" cy="${a + y * U}" r="3.6" fill="#4a2c10"/>`)).join('')}`;
  }
  function frontArt(game, conf) {
    if (!GAMES[game].gravity) return '';
    const { w, h } = conf, [W, H] = dims(conf), r = 16.5;
    const round = (H, R = 22) => `M${R} 0H${W - R}A${R} ${R} 0 0 1 ${W} ${R}V${H - R}A${R} ${R} 0 0 1 ${W - R} ${H}H${R}A${R} ${R} 0 0 1 0 ${H - R}V${R}A${R} ${R} 0 0 1 ${R} 0Z`;
    const holes = Array.from({ length: w * h }, (_, c) => { const [x, y] = at(c, w); return `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`; }).join('');
    return `<path d="${round(H)}${holes}" fill="#b5a47c" fill-rule="evenodd"/><path d="${round(H - 6)}${holes}" fill="#fffaf0" stroke="#b5a47c" stroke-width="1.2" fill-rule="evenodd"/>`;
  }
  const svg = (conf, art, cls = '') => `<svg ${cls && `class="${cls}"`} viewBox="0 0 ${dims(conf).join(' ')}" aria-hidden="true">${art}</svg>`;
  const still = (game, conf, stones) => svg(conf, backArt(game, conf) + stones.map(([c, p]) => `<g transform="translate(${at(c, conf.w).join(' ')})">${piece(game, p)}</g>`).join('') + frontArt(game, conf));

  // ---- 設定 ----
  let opt = { humans: 1, level: 1, size: 13, grid: 807, qmode: -1, goal: 5, hllay: 0, rvsize: 8, rvturn: 0, brsize: 5, mzsize: 7, splv: 0, hdn: 15, mmsize: 1, gk: 5, gsp: 0, fsp: 0, fev: 5, ccsb: 1 }; // grid 807 = 8×7
  try { opt = { ...opt, ...JSON.parse(localStorage.getItem('banasobi') || '{}') }; if (opt.v !== 2) Object.assign(opt, { v: 2, grid: 807 }); if (opt.goal !== 3) opt.goal = 5; if (!(opt.mmsize >= 0 && opt.mmsize <= 2)) opt.mmsize = 1; } catch { /* 初期値で続行 */ }

  const seg = (key, title, items, now = opt[key], cls = '') => `<fieldset><legend>${title}</legend><div class="seg ${cls}">${items.map(([v, t]) =>
    `<label><input type="radio" name="${key}" value="${v}" ${now === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;

  const gridId = ([w, h]) => w * 100 + h;
  const people = () => Math.max(GAMES[cur].min || 1, Math.min(opt.humans, GAMES[cur].max || 4));
  const boardFor = n => GAMES[cur].board({ n, gk: opt.gk, gsp: opt.gsp, fsp: opt.fsp, fev: opt.fev, size: opt.size, grid: [opt.grid / 100 | 0, opt.grid % 100] });
  // 席と手番。order は席の番号を打つ順に並べたもの。
  // 3人以上は必ず2チーム（2対1 / 2対2）で交互に打ち、2対1では1人側が毎回打つ。CPUは1人のときだけ
  function lineup() {
    const total = Math.max(2, people());
    return { total, n: 2, order: total === 3 ? [0, 1, 2, 1] : [...Array(total).keys()] };
  }

  function drawSetup() {
    const g = GAMES[cur];
    const { total, n } = lineup(), [c1, c2] = (g.colors || []).map(c => c[2]);
    let h = g.anyone ? '' : seg('humans', '遊ぶ人', Array.from({ length: (g.max || 4) - (g.min || 1) + 1 }, (_, i) => i + (g.min || 1)).map(n => [n, `${n}人`]), people());
    if (total > people() && !g.anyone && !g.nolevel) h += seg('level', 'CPUの強さ', [[0, 'よわい'], [1, 'ふつう'], [2, 'つよい']]);
    if (g.quick) h += seg('qmode', 'ルール', [[-1, 'ミックス'], ...QuickGame.RULES.map((r, i) => [i, r.name])], opt.qmode, 'wrap') + seg('goal', '先に何点取ったら優勝？', [3, 5].map(v => [v, `${v}点`]));
    for (const [key, title, items, when, cls] of g.opts || []) if (!when || when(opt)) h += seg(key, title, items, opt[key], cls);
    if (g.sizes) h += seg('size', '盤の大きさ', g.sizes.map(s => [s, `${s}×${s}`]));
    if (g.grids) h += seg('grid', '盤の大きさ（横×縦）', g.grids.map(s => [gridId(s), s.join('×')]));
    $('opts').innerHTML = h;
    if (cur === 'gomoku') $('gname').textContent = opt.gk === 4 ? '四目並べ' : '五目並べ';
    if (g.own) { $('rule').textContent = g.rule(opt); return; }
    if (g.rule) { $('rule').textContent = (!g.quick ? '' : opt.qmode < 0 ? '4つのルールが順不同で出ます。' : QuickGame.RULES[opt.qmode].how) + g.rule; return; }
    const { k, three, flip } = boardFor(n);
    $('rule').textContent = `縦・横・斜めのどれかに、先に${k}つ並べたら勝ち。${k === 5 ? '6つ以上並んでも勝ちで、禁じ手はありません。' : cur === 'gomoku' ? '5つ以上並んでも勝ちです。' : ''}`
      + (flip ? `【特殊ルール】${flip}手ごとに盤が上下ひっくり返り、全部のコマが反対側へ落ち直します。反転で4つそろったらその人の勝ち、両方そろったら引き分けです。` : '')
      + (three ? `【特殊ルール】自分の石が縦・横・斜めに3つ以上つながったら、その場で負け（${k}つ並べて勝つときは除く）。${k === 4 ? '●●・●' : '●●・●●'} のようにすき間をあけておき、最後に埋めて${k}つにしましょう。` : '')
      + (total === 4 ? 'P1・P3 対 P2・P4 のチーム戦です。' : total === 3 ? `P1・P3 対 P2 のチーム戦です。${c1}の手番はP1とP3が交代で、${c2}の手番は毎回P2が打ちます。` : '');
  }
  $('opts').addEventListener('change', e => {
    const { name, value } = e.target;
    opt[name] = +value;
    drawSetup();
    $('opts').querySelector(`input[name=${name}]:checked`)?.focus();
  });

  // ---- 対局 ----
  let cur = null, G = null, timer = 0, settle = 0, job = 0;
  let flips = []; // 重力反転の演出の予約
  const cancel = () => { clearTimeout(timer); clearTimeout(settle); flips.forEach(clearTimeout); flips = []; $('board').classList.remove('tv'); job++; };

  let leaveCards = null; // 専用の画面を持つゲームを途中でやめるときに、動きと音の予約を取り消す
  const stopCards = () => { if (leaveCards) leaveCards(); leaveCards = null; $('cards').hidden = true; };
  function newMatch() {
    if (GAMES[cur].own) {
      $('setup').hidden = true; $('cards').hidden = false;
      leaveCards = GAMES[cur].own($('cards'), { ...opt, onSetup: () => openSetup() });
      return;
    }
    if (GAMES[cur].quick) return quick.start({ n: people(), goal: opt.goal, only: opt.qmode });
    const { total, n, order } = lineup();
    let humans = 0;
    const g = GAMES[cur], ppl = people();
    const seats = Array.from({ length: total }, (_, i) => ({
      side: i % n, cpu: i >= ppl, name: i < ppl ? (ppl === 1 ? 'あなた' : `P${++humans}`) : 'CPU'
    }));
    G = { n, seats, order, wins: Array(n).fill(0), first: 0, cups: !!g.cups, conf: g.cups ? null : { ...boardFor(n), n, gravity: g.gravity } };
    $('play').classList.toggle('cups', G.cups);
    $('setup').hidden = true; $('play').hidden = false;
    buildSeats();
    newRound();
  }

  function newRound() {
    cancel();
    Object.assign(G, { b: G.cups ? new CupsEngine.Cups() : new BoardEngine.Board(G.conf), hist: [], turn: G.order[G.first], over: false, win: null, aim: -1, lastAt: -1, busy: false });
    if (!G.cups) G.cursor = G.conf.gravity ? G.conf.w >> 1 : G.b.size >> 1;
    build(); refresh(); next();
  }

  const label = side => {
    const s = G.seats.filter(x => x.side === side);
    return G.seats.length > G.n ? `${GAMES[cur].colors[side][2]}チーム` : s[0].name;
  };

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const fallMs = c => calm.matches ? 0 : G.cups ? 340 : !G.conf.gravity ? 0 : 420 + (c / G.conf.w | 0) * 95;

  // 盤全体を作るのは対局の開始時だけ。着手ではコマを1つ足すだけ
  function build() {
    if (G.cups) return cupsView.build();
    const { conf, hist } = G, [W, H] = dims(conf);
    $('board').innerHTML = svg(conf, backArt(cur, conf)) + '<div class="pieces"></div>' + (conf.gravity ? svg(conf, frontArt(cur, conf), 'layer') : '') + svg(conf, '<g class="rings"></g><g class="ghost-layer"></g>', 'layer');
    $('board').style.width = `min(100%, max(280px, calc((100vh - 270px) * ${W / H})))`;
    G.pcs = new Map(); G.b.cells.forEach((q, c) => { if (q >= 0) addPiece(c, q); }); // 反転があるので、手順ではなく今の盤から並べる
    rings();
  }
  function addPiece(c, side, ms = -1) {
    const [W, H] = dims(G.conf), [x, y] = at(c, G.conf.w), el = document.createElement('div');
    el.className = 'pc' + (ms > 0 ? ' fall' : ms === 0 ? ' pop' : '');
    el.style.cssText = `left:${(x - U / 2) / W * 100}%;top:${(y - U / 2) / H * 100}%;width:${U / W * 100}%;--d:${-((c / G.conf.w | 0) + 1.4) * 100}%;--t:${ms}ms`;
    el.innerHTML = `<svg viewBox="-20 -20 40 40" aria-hidden="true">${piece(cur, side)}</svg>`;
    el.addEventListener('animationend', () => el.classList.remove('fall', 'pop'), { once: true });
    $('board').querySelector('.pieces').append(el); G.pcs.set(c, el);
  }
  function rings() {
    if (G.cups) return cupsView.rings();
    const ring = (c, art) => `<g transform="translate(${at(c, G.conf.w).join(' ')})" fill="none">${art}</g>`;
    const last = G.hist.length ? { c: G.lastAt } : null, light = G.conf.gravity; // 白い盤では濃い輪にする
    $('board').querySelector('.rings').innerHTML = G.win ? G.win.map(c => ring(c, light ? '<circle r="18" stroke="#1b2350" stroke-width="7"/><circle r="18" stroke="#ffcb3d" stroke-width="3.5"/>' : '<circle r="17.5" stroke="#ffcb3d" stroke-width="5"/><circle r="20" stroke="#1b2350" stroke-width="1.5"/>')).join('')
      : last ? ring(last.c, `<circle r="17.5" stroke="${light ? '#1b2350' : '#e5402a'}" stroke-width="2.5"/>`) : '';
  }
  function buildSeats() { // 席は対戦の開始時に1回だけ作る
    $('seats').innerHTML = G.seats.map((s, i) =>
      `<div class="seat"><svg viewBox="-20 -20 40 40" aria-hidden="true">${piece(cur, s.side)}</svg><span><b>${s.name}</b><span class="w"></span></span>${G.cups ? cupsView.stock(s.side, i) : ''}</div>`).join('');
  }
  function refresh() { // 変わったところだけ書き換える
    [...$('seats').children].forEach((el, i) => {
      el.classList.toggle('on', !G.over && i === G.turn);
      const w = el.querySelector('.w'), t = `${G.wins[G.seats[i].side]}勝`;
      if (w.textContent !== t) w.textContent = t;
    });
    const label = G.over ? 'もう一度' : '最初から';
    if ($('again').textContent !== label) $('again').textContent = label;
    $('status').classList.toggle('end', G.over);
    if (G.cups) cupsView.refresh();
  }

  // CPUは別スレッドで考える。使えない環境（ファイルを直接開いた場合など）では同じ計算をここで行う
  const workers = {}; // ゲームごとの思考ファイルを、必要になったときに1度だけ読み込む
  let asked = null;
  const answer = (id, c) => { if (asked && id === asked.q.id) asked.done(c); };
  function local(q) {
    const b = q.conf ? new BoardEngine.Board(q.conf) : new CupsEngine.Cups();
    q.hist.forEach(m => b.place(m.c, m.side));
    return (q.conf ? BoardEngine : CupsEngine).think(b, q.side, q.level);
  }
  function workerFor(file) {
    if (file in workers) return workers[file];
    try {
      const w = workers[file] = new Worker(file);
      w.onmessage = e => answer(e.data.id, e.data.c);
      w.onerror = e => { e.preventDefault(); workers[file] = null; if (asked && asked.q.id === job) asked.done(local(asked.q)); };
    } catch { workers[file] = null; }
    return workers[file];
  }
  function ask(side, wait) {
    const id = ++job, at = Date.now() + wait, q = { id, conf: G.conf, hist: G.hist.map(m => ({ c: m.c, side: m.side })), side, level: opt.level };
    const done = c => { if (id === job) timer = setTimeout(() => play(c), Math.max(0, at - Date.now())); };
    asked = { q, done };
    const w = workerFor(G.cups ? 'js/cups.js' : 'js/engine.js');
    if (w) w.postMessage(q); else timer = setTimeout(() => done(local(q)), wait);
  }

  function next(ms = 0) {
    const s = G.seats[G.turn];
    $('board').classList.toggle('wait', s.cpu);
    $('status').textContent = s.cpu ? `${s.name}が考え中…` : `${s.name}の番（${GAMES[cur].colors[s.side][2]}${G.seats.length > G.n ? 'チーム' : ''}）`;
    if (!G.cups && G.conf.flip) { const r = G.conf.flip - G.b.count % G.conf.flip; $('status').insertAdjacentHTML('beforeend', `<small class="${r === 1 ? 'soon' : ''}">${r === 1 ? '⚠ この手のあと、重力反転！' : `重力反転まであと${r}手`}</small>`); }
    if (s.cpu) ask(s.side, ms + 250);
  }

  function play(c) {
    const seat = G.turn, side = G.seats[seat].side;
    const res = G.b.place(c, side), ms = fallMs(c), land = ms * .0007;
    const lost = !G.cups && res === 2 && G.conf.three; // 特殊ルール：3つ並べて負け
    const flipped = !G.cups && G.b.flipped, both = !G.cups && res === 3; // 特殊ルール：重力反転
    const champ = G.cups ? res : res === 1 ? side : res === 2 ? 1 - side : -1; // 勝者。決まらなければ -1
    const wait = ms + (flipped ? FLIP_MS : 0);
    G.hist.push({ c, side, seat }); G.aim = -1; if (!G.cups) G.lastAt = c;
    if (flipped) turnOver(ms);
    if (G.cups) cupsView.move(c, ms); else { showGhost(-1); addPiece(c, side, ms); }
    beep(G.cups ? 300 : G.conf.gravity ? 220 : 520, .09, land);
    clearTimeout(settle);
    if (champ >= 0 || G.b.full) {
      G.over = true;
      G.win = lost ? G.b.runCells(c) : both ? [...G.b.winningCells(0), ...G.b.winningCells(1)] : champ >= 0 ? G.b.winningCells(champ) : null;
      if (champ >= 0) G.wins[champ]++;
      G.first = (G.first + 1) % G.order.length; // 先手は毎回交代
      $('board').classList.add('wait');
      $('status').textContent = '';
      settle = setTimeout(() => { // コマが落ちきってから結果を出す
        rings(); refresh();
        if (champ >= 0) [523, 659, 784].forEach((f, i) => beep(f, .25, i * .12));
        $('status').textContent = champ < 0 ? '引き分け' : `${label(champ)}の勝ち`;
        if (flipped && (champ >= 0 || both)) $('status').insertAdjacentHTML('beforeend', `<small>${both ? '重力反転で両方そろいました' : '重力反転で4つそろいました'}</small>`);
        else if (lost) $('status').insertAdjacentHTML('beforeend', `<small>${label(side)}が3つ並べてしまいました</small>`);
        else if (champ >= 0 && champ !== side) $('status').insertAdjacentHTML('beforeend', '<small>コップの下から3つ並びが現れました</small>');
      }, wait);
      return;
    }
    G.turn = G.order[(G.first + G.hist.length) % G.order.length];
    settle = setTimeout(rings, wait);
    refresh();
    if (flipped) { G.busy = true; $('board').classList.add('wait'); timer2(wait, () => { G.busy = false; next(); }); } // 反転が終わってから次の番へ
    else next(ms);
  }

  // 重力反転の見せ方：コマの層を上下にひっくり返す → 同じ見た目のまま位置を入れ替える → 下へ落とす。動かすのはコマだけ
  const FLIP_MS = 1350;
  function turnOver(ms) {
    const moved = G.b.moved, { w, h } = G.conf, H = dims(G.conf)[1], layer = $('board').querySelector('.pieces');
    const top = (x, y) => `${(PAD + (y + .5) * U - U / 2) / H * 100}%`;
    timer2(ms, () => {
      $('board').querySelector('.rings').innerHTML = '';
      $('status').textContent = '重力反転！'; beep(330, .12); beep(220, .2, .12);
      $('board').classList.add('tv'); // 盤ごと上下にひっくり返す
    });
    timer2(ms + 720, () => {
      const next = new Map();
      G.pcs.forEach((el, c) => { const x = c % w, y = c / w | 0; el.style.top = top(x, h - 1 - y); next.set(moved[c], el); el.dataset.to = moved[c]; });
      $('board').classList.remove('tv'); void layer.offsetWidth; layer.classList.add('sink');
      G.pcs = next;
      next.forEach((el, c) => { el.style.top = top(c % w, c / w | 0); });
      if (G.lastAt >= 0) G.lastAt = moved[G.lastAt];
    });
    timer2(ms + FLIP_MS - 80, () => { layer.classList.remove('sink'); beep(180, .1); });
  }
  const timer2 = (t, f) => flips.push(setTimeout(f, t));

  // 置く予定の場所を薄く表示する（指での仮置きと、キーボード操作のときだけ）
  function showGhost(c) {
    const layer = $('board').querySelector('.ghost-layer');
    if (!layer) return;
    if (c < 0) { layer.innerHTML = ''; return; }
    const [x, y] = at(c, G.conf.w), side = G.seats[G.turn].side;
    layer.innerHTML = `<g transform="translate(${x} ${y})" pointer-events="none"><g opacity=".6">${piece(cur, side)}</g><circle r="19" fill="none" stroke="#1b2350" stroke-width="2.5" stroke-dasharray="5 4"/></g>`;
  }
  const myTurn = () => G && !G.over && !G.busy && !G.seats[G.turn].cpu;
  const cupsView = CupsView.create({ board: $('board'), seats: $('seats'), game: () => G, myTurn, play });

  function cellFrom(e) {
    const r = $('board').getBoundingClientRect(), { w, h } = G.conf;
    const s = (w * U + PAD * 2) / r.width;
    const x = Math.floor(((e.clientX - r.left) * s - PAD) / U), y = Math.floor(((e.clientY - r.top) * s - PAD) / U);
    if (G.conf.gravity) return G.b.drop(Math.min(w - 1, Math.max(0, x)));
    if (x < 0 || y < 0 || x >= w || y >= h) return -1;
    const c = y * w + x;
    return G.b.cells[c] < 0 ? c : -1;
  }
  let pointer = 'mouse';
  $('board').addEventListener('pointerdown', e => { pointer = e.pointerType; });
  $('board').addEventListener('click', e => {
    if (!myTurn() || G.cups) return;
    const c = cellFrom(e);
    if (c < 0) return;
    // 指で小さなマスを狙うときは、1回目で仮置き、同じ場所の2回目で確定
    const cell = $('board').clientWidth / (G.conf.w + .7);
    if (!G.conf.gravity && pointer !== 'mouse' && cell < 40 && G.aim !== c) {
      G.aim = c; showGhost(c);
      $('status').textContent = 'もう一度タップで決定';
      return;
    }
    play(c);
  });
  $('board').addEventListener('keydown', e => {
    if (!myTurn() || G.cups) return;
    const { w, h, gravity } = G.conf, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const target = () => gravity ? G.b.drop(G.cursor) : G.cursor;
    if (d) {
      e.preventDefault();
      const x = (G.cursor % w + d[0] + w) % w, y = gravity ? 0 : ((G.cursor / w | 0) + d[1] + h) % h;
      G.cursor = y * w + x; showGhost(target());
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const c = target();
      if (c >= 0 && G.b.cells[c] < 0) play(c);
    }
  });

  $('again').addEventListener('click', newRound);
  $('change').addEventListener('click', openSetup);
  $('sound').addEventListener('click', () => {
    const sound = Sound.toggle();
    $('sound').textContent = sound ? '音あり' : '音なし';
    $('sound').setAttribute('aria-pressed', sound);
  });
  $('setup').addEventListener('submit', e => {
    e.preventDefault();
    try { localStorage.setItem('banasobi', JSON.stringify(opt)); } catch { /* 保存できなくても続行 */ }
    newMatch();
  });

  const quick = QuickGame.create({ root: $('quick'), sound: Sound, onSetup: () => openSetup() });
  function openSetup() {
    cancel(); G = null; quick.stop(); stopCards();
    $('play').hidden = true; $('setup').hidden = false;
    drawSetup();
  }

  // ---- 画面の切り替え（#four, #gomoku, #cups, #quick, #reversi, #bridge, #maze, #spot, #hide, #memory, #hilo） ----
  $('shelf').innerHTML = Object.entries(GAMES).map(([id, g]) => {
    const [w, h, s = ''] = g.demo || [];
    const stones = [...s.matchAll(/(\d+)([rb])/g)].map(m => [+m[1], m[2] === 'r' ? 0 : 1]);
    return `<a class="game" href="#${id}"><div class="pic">${g.art ? g.art() : g.quick ? QuickGame.demo() : g.cups ? CupsView.demo() : still(id, { w, h }, stones)}</div><h3>${g.name}</h3><p>${g.lead}</p><p class="who">${g.anyone ? '何人でも' : `${g.min || 1}〜${g.max || 4}人`}</p></a>`;
  }).join('');

  function route() {
    const id = location.hash.slice(1), ok = Object.hasOwn(GAMES, id);
    cancel(); G = null; quick.stop(); stopCards();
    cur = ok ? id : null;
    $('home').hidden = ok; $('table').hidden = !ok;
    if (ok) { $('gname').textContent = GAMES[id].name; 
      const bd = $('board'), c = !!GAMES[id].cups;
      bd.setAttribute('role', c ? 'group' : 'application'); bd.tabIndex = c ? -1 : 0;
      bd.setAttribute('aria-label', `${GAMES[id].name}の盤${c ? '' : '。矢印キーで選び、Enterで置く'}`);
      openSetup(); }
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  route();
}
