/* タイムチャート：判定結果の表示と、実機の流れるチャート */
(function (G) {
'use strict';
const css = (el, n) => getComputedStyle(el).getPropertyValue(n).trim();
function prep(cv, h) {
  const w = cv.clientWidth || 340, d = Math.min(3, G.devicePixelRatio || 1);
  cv.style.height = h + 'px'; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  return [g, w, h];
}
const isW = s => /^(D|C)\d/.test(s);
function drawRows(cv, sig, ch, t0, t1, o) {
  const RH = 30, LW = 92, [g, w, h] = prep(cv, sig.length * RH + 22), ink = css(cv, '--ink'), sub = css(cv, '--ink2'), ln = css(cv, '--line'), pw = css(cv, '--pw'), bg = css(cv, '--pwbg');
  const X = t => LW + (t - t0) / (t1 - t0) * (w - LW - 6);
  g.font = '11px "BIZ UDPGothic",sans-serif'; g.textBaseline = 'middle';
  const span = (t1 - t0) / 1000, stp = span > 40 ? 10 : span > 16 ? 5 : span > 8 ? 2 : span > 3 ? 1 : 0.5;
  g.strokeStyle = ln; g.lineWidth = 1; g.fillStyle = sub; g.textAlign = 'center';
  const tick = (t, lab) => { const x = Math.round(X(t)) + 0.5; if (x < LW) return; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 18); g.stroke(); g.fillText(lab, Math.max(LW, Math.min(w - 12, x)), h - 8); };
  if (o.rel) for (let s = 0; s <= span; s += stp) tick(t1 - s * 1000, s ? '−' + s + '秒' : '今');
  else for (let s = Math.ceil(t0 / 1000 / stp) * stp; s * 1000 <= t1; s += stp) tick(s * 1000, s.toFixed(stp < 1 ? 1 : 0) + '秒');
  sig.forEach((s, i) => {
    const y0 = i * RH, hi = y0 + 6, lo = y0 + RH - 6, c = ch[i];
    g.strokeStyle = ln; g.beginPath(); g.moveTo(0, y0 + RH - 0.5); g.lineTo(w, y0 + RH - 0.5); g.stroke();
    g.textAlign = 'left'; g.fillStyle = ink; g.font = '700 12px "BIZ UDPGothic",sans-serif'; g.fillText(s, 2, y0 + RH / 2 + 0.5); g.font = '10px "BIZ UDPGothic",sans-serif'; g.fillStyle = sub; const nm = ((o.cm && o.cm(s)) || G.IO.short(s) || '').slice(0, 5); g.fillText(nm, 36, y0 + RH / 2 + 0.5);
    if (!c || !c.length) return;
    g.save(); g.beginPath(); g.rect(LW, y0, w - LW, RH); g.clip();
    const word = isW(s); g.lineWidth = 2; g.strokeStyle = pw;
    for (let k = 0; k < c.length; k++) {
      const a = X(Math.max(t0, c[k][0])), b = X(k + 1 < c.length ? c[k + 1][0] : t1), v = c[k][1]; if (b < LW) continue;
      if (word) { g.fillStyle = bg; g.fillRect(a, hi, b - a, lo - hi); g.strokeStyle = pw; g.lineWidth = 1; g.beginPath(); g.moveTo(a, hi); g.lineTo(a, lo); g.stroke(); if (b - a > 12) { g.fillStyle = ink; g.font = '11px "BIZ UDPGothic",sans-serif'; g.textAlign = 'center'; g.fillText(v, (Math.max(a, LW) + b) / 2, y0 + RH / 2 + 0.5); } continue; }
      if (v) { g.fillStyle = bg; g.fillRect(a, hi, b - a, lo - hi); }
      g.beginPath(); if (k && c[k - 1][1] !== v) { g.moveTo(a, v ? lo : hi); g.lineTo(a, v ? hi : lo); } else g.moveTo(a, v ? hi : lo); g.lineTo(b, v ? hi : lo); g.stroke();
    }
    g.restore();
  });
  if (o.at != null) { const x = X(o.at); g.strokeStyle = css(cv, '--stop'); g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h - 18); g.stroke(); g.setLineDash([]); const xx = Math.max(LW + 36, Math.min(w - 38, x)); g.fillStyle = css(cv, '--stop'); g.fillRect(xx - 36, h - 17, 72, 16); g.fillStyle = css(cv, '--plate'); g.font = '700 11px "BIZ UDPGothic",sans-serif'; g.textAlign = 'center'; g.fillText('ここで不合格', xx, h - 8.5); }
}
class Live {                          // 流れるチャート
  constructor(cv, sig, win, cm) { this.cv = cv; this.sig = sig; this.win = win || 12000; this.cm = cm; this.ch = sig.map(() => []); this.t = 0; }
  sample(sim) {
    this.t = sim.ms;
    this.sig.forEach((s, i) => { const v = isW(s) ? sim.word(s) : sim.read(s) ? 1 : 0, c = this.ch[i]; if (!c.length || c[c.length - 1][1] !== v) c.push([sim.ms, v]); while (c.length > 1 && c[1][0] < sim.ms - this.win) c.shift(); });
  }
  draw() { drawRows(this.cv, this.sig, this.ch, this.t - this.win, this.t, { rel: 1, cm: this.cm }); }
}
/* 水位などの折れ線 */
function trend(cv, series, win, o) {
  const [g, w, h] = prep(cv, o.h || 150), ink2 = css(cv, '--ink2'), ln = css(cv, '--line'), L = 30, B = 16, now = series.t[series.t.length - 1] || 0, X = t => L + (t - (now - win)) / win * (w - L - 6), Y = v => 6 + (1 - v / 100) * (h - B - 8);
  g.font = '10px "BIZ UDPGothic",sans-serif'; g.textBaseline = 'middle'; g.strokeStyle = ln; g.fillStyle = ink2; g.lineWidth = 1;
  for (const v of [0, 25, 50, 75, 100]) { const y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(L, y); g.lineTo(w, y); g.stroke(); g.textAlign = 'right'; g.fillText(v, L - 5, y); }
  g.textAlign = 'center'; for (let s = 0; s * 1000 <= win; s += 10) g.fillText(s ? '−' + s + '秒' : '今', Math.min(w - 12, X(now - s * 1000)), h - 6);
  for (const k of o.lines) { g.strokeStyle = css(cv, k.c) || k.c; g.lineWidth = k.w || 2; g.setLineDash(k.dash || []); g.beginPath(); series.t.forEach((t, i) => { const x = X(t), y = Y(Math.max(0, Math.min(100, series[k.k][i]))); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
}
G.CHART = { drawRows, Live, trend, prep, css };
})(window);
