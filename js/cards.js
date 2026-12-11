// トランプの共通部品。画面には依存しない（Nodeでもテスト可能）。
// カードは 0〜51 の数。マーク = c / 13、数字 = c % 13 + 1（A=1 … K=13）
(function (root) {
  const rank = c => c % 13 + 1, suit = c => c / 13 | 0;
  function deck(skip = -1, rnd = Math.random) {
    const d = Array.from({ length: 52 }, (_, i) => i).filter(c => c !== skip);
    for (let i = d.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }

  root.Cards = { rank, suit, deck };
  if (typeof module !== 'undefined') module.exports = root.Cards;
})(typeof globalThis !== 'undefined' ? globalThis : this);
