// 効果音。音の波形は先に作って使い回し、鳴らす時刻は音専用の時計で指定する（画面の処理が混んでも遅れない）。
{
  let ac = null, out = null, on = true;
  const made = new Map(), later = new Set();
  const COMMON = [[440, .1], [880, .3], [520, .06], [1250, .05], [523, .18], [784, .18]]; // 最初に作っておく音

  function wave(freq, len) {
    const key = freq + '/' + len;
    if (made.has(key)) return made.get(key);
    const n = Math.ceil(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) { // 三角波がすっと消える音。出だしと終わりはなめらかにして「プツッ」を防ぐ
      const t = i / ac.sampleRate, p = (t * freq) % 1;
      d[i] = (4 * Math.abs(p - .5) - 1) * .16 * Math.pow(.00625, t / len) * Math.min(1, t / .002, (n - i) / 60);
    }
    made.set(key, buf);
    return buf;
  }
  // iPhone・iPadは、指を離した時やクリックの時にしか音を始められない。そこで準備を済ませておく
  function wake() {
    if (!on) return;
    try {
      if (!ac) {
        ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: 'interactive' });
        out = ac.createGain(); out.connect(ac.destination);
        COMMON.forEach(([f, t]) => wave(f, t));
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch { /* 音が出なくても遊べる */ }
  }
  for (const type of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(type, wake, { capture: true, passive: true });

  function beep(freq, len = .08, delay = 0) {
    if (!on || !ac) return;
    if (ac.state !== 'running') { ac.resume().catch(() => {}); return; } // 止まっている間の音をためない（後で遅れて鳴るのを防ぐ）
    const s = ac.createBufferSource(), at = ac.currentTime + delay;
    s.buffer = wave(freq, len); s.connect(out); s.start(at);
    if (delay > .02) { const x = { s, at }; later.add(x); s.onended = () => later.delete(x); }
  }
  function hush() { // まだ鳴っていない予約分だけ取り消す
    if (!ac) return;
    for (const x of later) if (x.at > ac.currentTime + .005) { x.s.stop(); later.delete(x); }
  }
  globalThis.Sound = {
    beep, hush,
    toggle() { on = !on; if (on) wake(); else hush(); return on; }
  };
}
