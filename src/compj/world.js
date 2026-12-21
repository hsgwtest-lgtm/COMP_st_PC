/* 共通の3D：シーン、光、カメラ、タッチ。PLC実験室の lab.js と同じ見え方にする（光の強さ・色・カメラの動きは同じ値）
   使い方：new World(canvas, { home, hide, zone }) のあと、put() で設備を置き、ready() を呼ぶ */
(function (G) {
'use strict';
const T = G.THREE, { Atlas, MAT, materials, lin } = G.KIT;
const D2R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = () => G.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

class World {
  constructor(canvas, o) {
    this.o = o; this.cv = canvas; this.HOME = o.home;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.dpr = Math.min(G.devicePixelRatio || 1, 2); r.setPixelRatio(this.dpr);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 0.3, 80);
    this.need = true; this.view = null; this.st = {}; this.hover = null;
    const h = o.home; this.cur = { t: new T.Vector3(...h.t), az: h.az, el: h.el + 14, d: 30, ox: 0, oy: 0 };
    this.goal = null; this.user = { az: 0, el: 0, z: 1, px: 0, py: 0 };
    this.inset = { t: 0, r: 0, b: 0, l: 0 };
    const sc = this.scene;
    /* 反射用の簡単な部屋 */
    const es = new T.Scene(); es.background = new T.Color('#cfd6cf');
    const bx = (w, h, d, x, y, z, hex, i) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(i || 1) })); m.position.set(x, y, z); es.add(m); };
    bx(20, 0.2, 20, 0, -4, 0, '#4c8f79', 0.7); bx(8, 0.2, 3, -2, 7, 2, '#fffaf0', 5); bx(3, 0.2, 8, 5, 7, -2, '#fffaf0', 4); bx(0.2, 5, 10, -9, 2, 0, '#eaf4ff', 2.2); bx(0.2, 4, 8, 9, 1, 1, '#b9c3bd', 1);
    const pm = new T.PMREMGenerator(this.r); const env = pm.fromScene(es, 0.035).texture; pm.dispose();
    materials(env);
    const A = this.atlas = new Atlas(2048);
    A.mat.envMap = env; A.mat.envMapIntensity = 0.3;
    /* 光 */
    this.hemi = new T.HemisphereLight(0xffffff, 0x4d8a76, 0.6); sc.add(this.hemi);
    const sun = this.sun = new T.DirectionalLight(0xfff1d8, 1.2); sun.position.set(-5.5, 10, 7.5); sun.target.position.set(0, 0, -0.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.018;
    Object.assign(sun.shadow.camera, { left: -5.4, right: 5.4, top: 5.2, bottom: -5.2, near: 2, far: 24 }); sc.add(sun, sun.target);
    this.pl = [[0.6, 2.9, 0.4, '#ffd9a0', 7], [2.0, 1.5, 1.6, '#8fc8ff', 2.6], [-2.35, 1.6, -2.6, '#ffe9bf', 2.6]].map(([x, y, z, c, d]) => { const p = new T.PointLight(c, 0, d, 1.6); p.position.set(x, y, z); sc.add(p); return p; });
    const rm = this.room = G.ROOM.room(A, { zone: o.zone }); sc.add(rm.g); this.st.light = rm.sw;
  }
  /* 設備を置く。foot：足元の影 [[x, z, 幅, 奥行, 向き], …] */
  put(s, x, z, ry, foot) {
    s.g.position.set(x, 0, z); s.g.rotation.y = (ry || 0) * D2R; this.scene.add(s.g); this.st[s.id] = s; s.ry = ry || 0;
    if (foot) s.foot = foot.map(q => this.room.blob(...q)); return s;
  }
  ready() {
    const sc = this.scene;
    /* 定置線：選んだ設備が光る */
    const geo = (w, d) => { const g = new T.Shape(), L = 0.16, t = 0.035, P = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { P.push([a * (w / 2 - L / 2), b * d / 2, L, t], [a * w / 2, b * (d / 2 - L / 2), t, L]); } const pos = []; for (const [x, z, u, v] of P) pos.push(x - u / 2, 0, z - v / 2, x - u / 2, 0, z + v / 2, x + u / 2, 0, z + v / 2, x - u / 2, 0, z - v / 2, x + u / 2, 0, z + v / 2, x + u / 2, 0, z - v / 2); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return q; };
    for (const id in this.st) { const s = this.st[id]; if (!s.size || s.tape === 0) continue; const m = new T.Mesh(geo(s.size[0], s.size[1]), new T.MeshBasicMaterial({ color: 0xffffff })); m.position.set(s.off ? s.off[0] : 0, 0.0075, s.off ? s.off[1] : 0); s.g.add(m); s.tape = m.material; }
    this.picks = []; this.acts = []; this.scan(); this.ray = new T.Raycaster(); this.setTheme('day'); this.atlas.redraw();
  }
  /* 触れる場所を集め直す（設備を組みかえたあとに呼ぶ） */
  scan() { this.picks.length = this.acts.length = 0; for (const id in this.st) this.st[id].g.traverse(o => { if (o.userData.station && o.isMesh) (o.userData.act ? this.acts : this.picks).push(o); }); }
  setTheme(t) {
    if (this.theme === t) return; this.theme = t;
    const n = t === 'night', bg = new T.Color(n ? '#0c2822' : '#e3e0cf');
    this.scene.background = bg; this.scene.fog = new T.Fog(bg.getHex(), 22, 46); this.r.setClearColor(bg);
    this.hemi.color.set(n ? '#5f8f95' : '#fffdf4'); this.hemi.groundColor.set(n ? '#0c2b24' : '#5c9a84'); this.hemi.intensity = n ? 0.30 : 0.44;
    this.sun.color.set(n ? '#9cc4d8' : '#fff0d6'); this.sun.intensity = n ? 0.34 : 1.02;
    this.pl.forEach((p, i) => { p.intensity = n ? [2.0, 1.1, 1.25][i] : 0; });
    MAT.matte.envMapIntensity = n ? 0.07 : 0.34; MAT.satin.envMapIntensity = n ? 0.13 : 0.55; MAT.metal.envMapIntensity = n ? 0.34 : 1.0; MAT.glass.envMapIntensity = n ? 0.4 : 1.2; this.atlas.mat.envMapIntensity = n ? 0.07 : 0.3; this.room.floor.envMapIntensity = n ? 0.06 : 0.3;
    this.r.toneMappingExposure = n ? 1.2 : 1.0;
    this.room.sky(n); this.room.sw.rk.rotation.x = n ? 0.16 : -0.16;
    if (this.o.theme) this.o.theme(n); this.scene.traverse(o => { if (o.isSprite) o.material.opacity = n ? 0.85 : 0.32; });
    this.tape(); this.need = true;
  }
  tape() {
    const n = this.theme === 'night';
    for (const id in this.st) { const s = this.st[id]; if (s.tape) s.tape.color.set(this.hover === id ? '#ffd21f' : n ? '#7f9c8f' : '#f4f1e4'); }
    this.need = true;
  }
  setHover(id) { if (this.hover !== id) { this.hover = id; this.tape(); } }
  /* ---------------- カメラ ---------------- */
  resize(w, h, inset) {
    this.W = w; this.H = h; if (inset) this.inset = inset;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.size({ r: 0, b: 0 }); this.need = true;
  }
  spec(view) {                           // 視点名 → 注視点・向き・距離
    const HOME = this.HOME; let f, ry = 0, g = null;
    if (!view || view === 'home') f = HOME;
    else { const [id, sub] = view.split('/'), s = this.st[id]; g = s.g; ry = s.ry; f = sub && s.sub && s.sub[sub] ? s.sub[sub] : s.focus; if (typeof f === 'function') f = f(this); }
    const t = new T.Vector3(...f.t); if (g) { g.updateMatrixWorld(); t.applyMatrix4(g.matrixWorld); }
    const { W, H, inset: i } = this, vw = Math.max(80, W - i.l - i.r), vh = Math.max(80, H - i.t - i.b), tn = Math.tan(this.cam.fov * D2R / 2);
    let az = f.az + ry, el = f.el;
    let d = Math.max(f.w / 2 / (tn * vw / H), f.h / 2 / (tn * vh / H));
    if (f === HOME) { const wide = vw / vh, q = HOME.wide; if (wide > 1) { az = q.az; el = q.el; d = Math.max(q.h / 2 / (tn * vh / H), q.w / 2 / (tn * vw / H)); if (q.t) t.set(...q.t); } }
    return { t, az, el, d, ox: W / 2 - (i.l + vw / 2) + (f.ox || 0), oy: H / 2 - (i.t + vh / 2) };
  }
  go(view, instant) {
    this.view = view || 'home'; this.user = { az: 0, el: 0, z: 1, px: 0, py: 0 };
    const b = this.spec(this.view);
    if (instant || calm()) { this.cur = Object.assign({}, b, { t: b.t.clone() }); this.goal = null; this.need = true; return; }
    const a = this.cur; let da = b.az - a.az; da = ((da + 540) % 360) - 180;
    this.goal = { a: Object.assign({}, a, { t: a.t.clone() }), b: Object.assign({}, b, { az: a.az + da }), u: 0, T: 0.85 };
    this.need = true;
  }
  refit(inset, soft) {                   // シートの高さが変わったとき
    this.inset = inset; const b = this.spec(this.view), u = this.user;
    if (this.goal) { Object.assign(this.goal.b, b); return; }
    const n = { t: b.t, az: b.az + u.az, el: b.el + u.el, d: b.d * u.z, ox: b.ox, oy: b.oy };
    if (soft && !calm()) { this.goal = { a: Object.assign({}, this.cur, { t: this.cur.t.clone() }), b: n, u: 0, T: 0.35 }; } else this.cur = Object.assign(n, { t: n.t.clone() });
    this.need = true;
  }
  orbit(dx, dy) {
    if (this.goal) return;
    const u = this.user, home = this.view === 'home', A = home ? 52 : 60;
    const b = this.spec(this.view);
    u.az = clamp(u.az - dx * 0.28, -A - (home ? b.az : 0), A - (home ? b.az : 0)); u.el = clamp(u.el + dy * 0.22, 6 - b.el, 74 - b.el);
    this.cur.az = b.az + u.az; this.cur.el = b.el + u.el; this.need = true;
  }
  zoom(f) { if (this.goal) return; const b = this.spec(this.view); this.user.z = clamp(this.user.z * f, this.view === 'home' ? 0.35 : 0.4, 1.35); this.cur.d = b.d * this.user.z; this.need = true; }
  pan(dx, dy) {
    if (this.goal) return;
    const k = 2 * this.cur.d * Math.tan(this.cam.fov * D2R / 2) / this.H, a = this.cur.az * D2R, e = this.cur.el * D2R, b = this.spec(this.view), t = this.cur.t;
    t.x -= dx * k * Math.cos(a); t.z += dx * k * Math.sin(a); const v = dy * k;
    t.y += v * Math.cos(e) * 0.5; t.x -= v * Math.sin(a) * Math.sin(e); t.z -= v * Math.cos(a) * Math.sin(e);
    const R = this.view === 'home' ? 3.2 : 0.8; t.x = clamp(t.x, b.t.x - R, b.t.x + R); t.z = clamp(t.z, b.t.z - R, b.t.z + R); t.y = clamp(t.y, 0.3, 2.4); this.need = true;
  }
  curtain(view) {
    const id = (view || 'home').split('/')[0], h = (this.o.hide || {})[view] || (this.o.hide || {})[id] || [];
    for (const k in this.st) { const q = this.st[k], on = !h.includes(k); q.g.visible = on; if (q.foot) q.foot.forEach(m => { m.visible = on && !q.nofoot; }); }
    this.shown = view; if (this.o.shown) this.o.shown(view);
  }
  stepCam(dt) {
    const g = this.goal;
    if (this.shown !== this.view && (!g || g.u > 0.45)) this.curtain(this.view);
    if (g) {
      g.u = Math.min(1, g.u + dt / g.T);
      const e = g.u < 0.5 ? 4 * g.u ** 3 : 1 - Math.pow(-2 * g.u + 2, 3) / 2, c = this.cur, L = (p, q) => p + (q - p) * e;
      c.t.lerpVectors(g.a.t, g.b.t, e); for (const k of ['az', 'el', 'ox', 'oy']) c[k] = L(g.a[k], g.b[k]); c.d = Math.exp(L(Math.log(g.a.d), Math.log(g.b.d)));
      if (g.u >= 1) this.goal = null; this.need = true;
    }
    const c = this.cur, a = c.az * D2R, e = c.el * D2R;
    this.cam.position.set(c.t.x + c.d * Math.sin(a) * Math.cos(e), c.t.y + c.d * Math.sin(e), c.t.z + c.d * Math.cos(a) * Math.cos(e));
    this.cam.lookAt(c.t); this.cam.setViewOffset(this.W, this.H, c.ox, c.oy, this.vw, this.vh);
    this.cam.updateMatrixWorld();
  }
  /* 設備の中の場所 → 画面の場所 [x, y, 奥行] */
  screenOf(st, p) { const s = this.st[st], v = new T.Vector3(...(p || s.pin)); s.g.localToWorld(v); v.project(this.cam); return [(v.x + 1) / 2 * this.vw, (1 - v.y) / 2 * this.vh, v.z]; }
  /* 触れた物を返す {station, act} */
  pick(x, y) {
    this.ray.setFromCamera(new T.Vector2(x / this.vw * 2 - 1, 1 - y / this.vh * 2), this.cam);
    const inSt = this.view !== 'home' && this.view.split('/')[0], vis = m => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; };
    const a = this.ray.intersectObjects(inSt ? this.acts.filter(m => m.userData.station === inSt && vis(m.parent)) : [], false)[0];
    if (a) return { station: inSt, act: a.object.userData.act };
    const p = this.ray.intersectObjects(this.picks.filter(m => vis(m.parent)), false)[0];
    return p ? { station: p.object.userData.station } : null;
  }
  /* パネルに隠れる部分はキャンバスごと小さくして描かない（発熱と電池の節約） */
  cut(r, b, soft) {
    const to = { r: Math.max(0, Math.round(r - 18)), b: Math.max(0, Math.round(b - 18)) }, now = this.cutv || { r: 0, b: 0 }; clearTimeout(this.cutT);
    const grow = { r: Math.min(now.r, to.r), b: Math.min(now.b, to.b) };
    if (soft && !calm()) { this.size(grow); this.cutT = setTimeout(() => this.size(to), 380); } else this.size(to);
  }
  size(v) {
    const w = this.W - v.r, h = this.H - v.b; this.cutv = v; if (w === this.vw && h === this.vh && this.pr === this.dpr) return;
    this.vw = w; this.vh = h; this.pr = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.stepCam(0); this.render();
  }
  render() { this.r.render(this.scene, this.cam); this.need = false; }
}
G.World = World;
})(window);
