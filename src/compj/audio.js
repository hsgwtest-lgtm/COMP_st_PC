/* 効果音：ファイルを使わず、その場で合成する（PLC実験室と同じ音に、パズル用の音を足したもの） */
(function (G) {
'use strict';
let ac = null, out = null, on = true, hum = null, srv = null, bz = null, nb = null;
const start = () => {
  if (ac || !on) return; const A = G.AudioContext || G.webkitAudioContext; if (!A) return;
  try { ac = new A(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; }
};
const ok = () => ac && on && ac.state === 'running';
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
function noise(f, q, v, d, ty) { if (!ok()) return; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = ty || 'bandpass'; b.frequency.value = f; b.Q.value = q; env(g, t, 0.002, v, d); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
function tone(f, v, d, ty, at) { if (!ok()) return; const t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain(); o.type = ty || 'sine'; o.frequency.value = f; env(g, t, 0.005, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); }
const loop = (ty, f, lp) => { const o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain(); o.type = ty; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = lp; g.gain.value = 0; o.connect(b); b.connect(g); g.connect(out); o.start(); return { o, g, b }; };
G.SND = {
  wake() { start(); if (ac && on && ac.state !== 'running') ac.resume().catch(() => {}); },      // iPhoneは電話や画面ロックのあと、別の止まり方をする
  sleep(v) { if (ac) (v ? ac.suspend() : on ? ac.resume() : Promise.resolve()).catch(() => {}); },   // 画面の裏では鳴らさない
  set(v) { on = v; if (v) { if (ac) this.wake(); } else if (ac) { [hum, srv, bz].forEach(l => l && l.g.gain.setTargetAtTime(0, ac.currentTime, 0.02)); } },
  get on() { return on; },
  click() { noise(2600, 1.2, 0.25, 0.018); },
  relay() { noise(3400, 2, 0.16, 0.012); noise(900, 2, 0.12, 0.02); },
  air() { noise(4200, 0.5, 0.10, 0.16, 'highpass'); },
  thud() { noise(160, 1, 0.5, 0.07, 'lowpass'); },
  good() { [[659, 0], [784, 0.09], [988, 0.18], [1319, 0.27]].forEach(([f, t]) => tone(f, 0.16, 0.28, 'triangle', t)); },
  bad() { tone(233, 0.14, 0.2, 'triangle'); tone(196, 0.14, 0.32, 'triangle', 0.16); },
  /* ここから下は、パズルのアプリで足した音 */
  pick() { tone(520, 0.07, 0.05, 'triangle'); noise(2200, 1.5, 0.10, 0.012); },
  drop() { noise(420, 1.2, 0.42, 0.05, 'lowpass'); noise(2600, 2, 0.16, 0.014); },
  step(n) { tone(392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, Math.max(0, n))] / 12), 0.10, 0.12, 'triangle'); },      // そろうほど高くなる
  count(u) { tone(660 + u * 500, 0.045, 0.035, 'sine'); },
  full() { [[523, 0], [659, 0.07], [784, 0.14]].forEach(([f, t]) => tone(f, 0.11, 0.22, 'triangle', t)); },
  win() { [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3], [784, 0.42], [1047, 0.52]].forEach(([f, t]) => { tone(f, 0.15, 0.3, 'triangle', t); tone(f / 2, 0.07, 0.3, 'sine', t); }); },
  /* 回り続ける音：コンベア、ロボット、ブザー */
  run(v, r, b) {
    if (!ok()) return; const t = ac.currentTime; hum = hum || loop('sawtooth', 58, 190); srv = srv || loop('triangle', 300, 1500); bz = bz || loop('square', 1250, 2600);
    hum.g.gain.setTargetAtTime(Math.min(1, Math.abs(v) / 0.3) * 0.035, t, 0.08); hum.o.frequency.setTargetAtTime(38 + Math.abs(v) * 90, t, 0.1);
    srv.g.gain.setTargetAtTime(Math.min(1, r / 1.6) * 0.022, t, 0.04); srv.o.frequency.setTargetAtTime(210 + r * 190, t, 0.05); bz.g.gain.setTargetAtTime(b ? 0.035 : 0, t, 0.008);
  }
};
})(window);
