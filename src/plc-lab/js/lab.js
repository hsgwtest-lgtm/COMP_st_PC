/* 実験室：シーン、カメラ、タッチ、設備の状態の反映 */
(function (G) {
'use strict';
const T = G.THREE, { Atlas, MAT, materials, lin } = G.KIT, { DIM, sx, O } = G.PLANT, S = G.ST;
const D2R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const calm = () => G.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOME = { t: [0.06, 0.5, -0.36], az: -11, el: 42, w: 6.6, h: 6.5 };

/* 寄ったときに視線をさえぎる設備 */
const HIDE = { cab: ['line', 'panel', 'pp', 'robot', 'pc'], board: ['line', 'robot', 'pp', 'panel', 'pc'], shelf: ['tank', 'robot', 'pc', 'pp'], tank: ['pc'], robot: ['pp', 'pc', 'panel'], line: ['panel', 'pp', 'pc'] };

class Lab {
  constructor(canvas) {
    this.cv = canvas;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.dpr = Math.min(G.devicePixelRatio || 1, 2); r.setPixelRatio(this.dpr);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 0.3, 80);
    this.need = true; this.view = null; this.st = {}; this.hover = null;
    this.cur = { t: new T.Vector3(...HOME.t), az: HOME.az, el: HOME.el + 14, d: 30, ox: 0, oy: 0 };
    this.goal = null; this.user = { az: 0, el: 0, z: 1, px: 0, py: 0 };
    this.inset = { t: 0, r: 0, b: 0, l: 0 };
    this.build();
  }
  build() {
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
    /* 1つの機器だけを明るく残すための幕。光は、重ね描き用の層(1)にも当てる */
    [this.hemi, sun, ...this.pl].forEach(l => l.layers.enable(1));
    this.veil = { s: new T.Scene(), c: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: new T.MeshBasicMaterial({ color: lin('#04120d'), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }) };
    const vq = new T.Mesh(new T.PlaneGeometry(2, 2), this.veil.m); vq.position.z = -0.5; this.veil.s.add(vq); this.fo = null;
    /* 部屋と設備 */
    const rm = this.room = G.ROOM.room(A); sc.add(rm.g);
    const put = (s, x, z, ry) => { s.g.position.set(x, 0, z); s.g.rotation.y = (ry || 0) * D2R; sc.add(s.g); this.st[s.id] = s; s.ry = ry || 0; return s; };
    put(S.panel(A), -1.95, 2.05, 6); put(S.cabinet(A), -2.35, -3.22, 0); put(S.line(A), 0.1, -0.62, 0); put(S.robot(A), 0.1, -0.62, 0); put(S.pneu(A), -0.34, 2.22, 0); put(S.tank(A), 2.62, -1.35, 0); put(S.desk(A), 2.08, 1.95, -8); put(S.board(A), 0.05, G.ROOM.WZ, 0); put(S.shelf(A), 2.55, G.ROOM.WZ + 0.2, 0);
    this.st.light = rm.sw;
    /* 足元の影：設備を隠すときは、影も一緒に隠す */
    const FOOT = { panel: [[-1.95, 2.05, 1.1, 0.55, 0.1]], cab: [[-2.35, -3.2, 1.25, 0.5]], line: [[-1.1, -0.62, 2.5, 0.35], [-0.84, -0.06, 0.36, 0.32]], robot: [[0.72, -0.92, 0.5, 0.5], [1.05, 0.38, 0.8, 1.5], [1.38, -1.34, 0.45, 0.35]], pp: [[-0.34, 2.22, 1.1, 0.55]], tank: [[2.62, -1.35, 0.8, 0.62]], pc: [[2.08, 1.95, 1.15, 0.6, -0.14], [1.98, 2.55, 0.45, 0.45]], shelf: [[2.55, -3.3, 1.1, 0.4]] };
    for (const k in FOOT) this.st[k].foot = FOOT[k].map(q => rm.blob(...q));
    for (const q of [[-1.42, -3.3, 0.2, 0.2], [1.55, -3.22, 0.3, 0.3], [-5.25, -3.0, 2.1, 0.8], [4.35, -1.7, 1.0, 0.95], [-4.2, -0.7, 1.0, 0.95]]) rm.blob(...q);
    /* 定置線：選んだ設備が光る */
    const geo = (w, d) => { const g = new T.Shape(), L = 0.16, t = 0.035, P = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { P.push([a * (w / 2 - L / 2), b * d / 2, L, t], [a * w / 2, b * (d / 2 - L / 2), t, L]); } const pos = []; for (const [x, z, u, v] of P) pos.push(x - u / 2, 0, z - v / 2, x - u / 2, 0, z + v / 2, x + u / 2, 0, z + v / 2, x - u / 2, 0, z - v / 2, x + u / 2, 0, z + v / 2, x + u / 2, 0, z - v / 2); const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return q; };
    for (const id in this.st) { const s = this.st[id]; if (!s.size) continue; const m = new T.Mesh(geo(s.size[0], s.size[1]), new T.MeshBasicMaterial({ color: 0xffffff })); m.position.set(s.off ? s.off[0] : 0, 0.0075, s.off ? s.off[1] : 0); s.g.add(m); s.tape = m.material; }
    this.picks = []; this.acts = [];
    for (const id in this.st) sc.traverse === undefined || this.st[id].g.traverse(o => { if (o.userData.station && o.isMesh) (o.userData.act ? this.acts : this.picks).push(o); });
    this.ray = new T.Raycaster();
    this.setTheme('day');
    A.redraw();
  }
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
    this.scene.traverse(o => { if (o.isSprite) o.material.opacity = n ? 0.85 : 0.32; });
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
    let f, ry = 0, g = null;
    if (!view || view === 'home') f = HOME;
    else { const [id, sub] = view.split('/'), s = this.st[id]; g = s.g; ry = s.ry; f = sub && s.sub && s.sub[sub] ? s.sub[sub] : s.focus; }
    const t = new T.Vector3(...f.t); if (g) { g.updateMatrixWorld(); t.applyMatrix4(g.matrixWorld); }
    const { W, H, inset: i } = this, vw = Math.max(80, W - i.l - i.r), vh = Math.max(80, H - i.t - i.b), tn = Math.tan(this.cam.fov * D2R / 2);
    let az = f.az + ry, el = f.el;
    let d = Math.max(f.w / 2 / (tn * vw / H), f.h / 2 / (tn * vh / H));
    if (f === HOME) { const wide = vw / vh; if (wide > 1) { az = -18; el = 31; d = Math.max(5.6 / 2 / (tn * vh / H), 8.2 / 2 / (tn * vw / H)); } }
    return { t, az, el, d, ox: W / 2 - (i.l + vw / 2), oy: H / 2 - (i.t + vh / 2) };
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
    const id = (view || 'home').split('/')[0], h = HIDE[id] || [];
    for (const k in this.st) { const q = this.st[k], on = !h.includes(k); if (q.size) q.g.visible = on; if (q.foot) q.foot.forEach(m => { m.visible = on; }); }
    this.shown = view;
  }
  /* 制御盤の機器を1つだけ明るく残し、まわりを暗くする。null で元へ戻す */
  focus(id) {
    const C = this.st.cab, f = this.fo; if ((f ? f.id : null) === (id || null)) return;
    if (id) { const q = C.spot[id]; if (q.userData.light) q.userData.light(); for (const k in C.spot) C.spot[k].visible = k === id; C.led.m.layers[id === 'plc' ? 'enable' : 'disable'](1); this.fo = { id, u: f ? Math.min(f.u, 0.6) : 0, t: 0 }; } else f.id = null;
    this.need = true;
  }
  stepCam(dt) {
    const g = this.goal, f = this.fo;
    if (f) {
      const w = calm(); f.t += dt; f.u = clamp(f.u + (f.id ? dt / 0.6 : -dt / 0.3), 0, 1); if (w) f.u = f.id ? 1 : 0; f.p = f.id && !w && f.t > 0.5 && f.t < 2.9 ? Math.sin((f.t - 0.5) / 1.2 * Math.PI) ** 2 : 0;      // 寄ったあと、2回だけふわっと光る
      if (f.u < 1 || f.t < 3) this.need = true; if (!f.id && !f.u) { const C = this.st.cab; for (const k in C.spot) C.spot[k].visible = false; this.fo = null; this.need = true; }
    }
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
  screenOf(st) { const s = this.st[st], v = new T.Vector3(...s.pin); s.g.localToWorld(v); v.project(this.cam); return [(v.x + 1) / 2 * this.vw, (1 - v.y) / 2 * this.vh, v.z]; }
  /* 番号 → その部品が画面のどこに見えているか。見えていなければ null */
  at(d) {
    for (const id in this.st) {
      const s = this.st[id], q = s.at && s.at[d]; if (!q) continue; if (!s.g.visible) return null;
      const v = q[0].localToWorld(new T.Vector3(q[1], q[2], q[3])).project(this.cam), x = (v.x + 1) / 2 * this.vw, y = (1 - v.y) / 2 * this.vh; return v.z < 1 && x > 6 && x < this.vw - 6 && y > 6 && y < this.vh - 6 ? [x, y] : null;
    }
    return null;
  }
  /* 触れた物を返す {station, act} */
  pick(x, y) {
    this.ray.setFromCamera(new T.Vector2(x / this.vw * 2 - 1, 1 - y / this.vh * 2), this.cam);
    const inSt = this.view !== 'home' && this.view.split('/')[0];
    const a = this.ray.intersectObjects(inSt ? this.acts.filter(m => m.userData.station === inSt) : [], false)[0];
    if (a) return { station: inSt, act: a.object.userData.act };
    const p = this.ray.intersectObjects(this.picks, false)[0];
    return p ? { station: p.object.userData.station } : null;
  }
  /* ---------------- 設備の状態を反映 ---------------- */
  sync(sim, dt) {
    const P = sim.plant, Y = sim.outputs(), X = sim.inputs(), st = this.st, y = n => Y[O(n)];
    let ch = false; const mv = (o, k, v) => { if (Math.abs(o[k] - v) > 1e-5) { o[k] = v; ch = true; } };
    /* 操作盤 */
    const p = st.panel;
    P.pb.forEach((v, i) => mv(p.pb[i].position, 'z', v ? 0.006 : 0.018)); p.lamps.forEach((l, i) => { ch = l.set(Y[i]) || ch; });
    mv(p.sel.rotation, 'z', P.sel ? -0.7 : 0.7); mv(p.es.position, 'z', P.es ? 0.002 : 0.014);
    /* PLC */
    const c = st.cab, xi = sim.plc.run ? X : X; for (let i = 0; i < 40; i++) { ch = c.led.set(c.ledX[i], xi[i]) || ch; ch = c.led.set(c.ledY[i], Y[i]) || ch; }
    ch = c.led.set(c.ledS[0], sim.plc.run) || ch; ch = c.led.set(c.ledS[1], !!sim.plc.err) || ch;
    /* コンベア */
    const L = st.line; if (Math.abs(P.v) > 1e-4) { L.belt.offset.x = -(P.pos / 0.1) % 1; L.rollers.forEach(r => { r.rotation.z = -P.pos / 0.034; }); ch = true; }
    const S1 = [O('10'), O('11'), O('12'), O('13')]; S1.forEach((n, i) => { ch = L.led.set(L.ls[i], X[n]) || ch; L.beams[i].scale.z = X[n] ? 0.45 : 1; L.beams[i].position.z = X[n] ? -0.095 : 0.01; });
    L.led.set(L.lr[0], X[O('14')]); L.led.set(L.lr[1], X[O('15')]);
    mv(L.rod.position, 'z', -0.205 + P.rej.ext * 0.21);
    const on = P.parts.filter(w => w.where !== 'hand' && w.where !== 'pal');
    L.works.sync(P.parts.filter(w => !(w.where === 'pal' && P.palletZ() > 0.75))); if (on.some(w => w.where === 'rej' && w.t < 1) || P.rb.hand) ch = true;
    const fd = P.feed; if (fd.busy > 0) { const u = 1 - fd.busy / 0.45; L.drop.visible = true; L.drop.position.set(sx(DIM.s.feed), DIM.belt.top + 0.165 * (1 - u * u), 0); L.stack.position.y = DIM.belt.top + 0.165 + 0.103 * (1 - u); ch = true; } else if (L.drop.visible) { L.drop.visible = false; L.stack.position.y = DIM.belt.top + 0.165; ch = true; }
    /* ロボット */
    const R = st.robot, q = P.rb.q; mv(R.J[0].rotation, 'y', q[0]); mv(R.J[1].rotation, 'z', q[1]); mv(R.J[2].rotation, 'z', q[2]); mv(R.J[3].rotation, 'x', q[3]); mv(R.J[4].rotation, 'z', q[4]); mv(R.J[5].rotation, 'x', q[5]);
    const gp = 0.088 - 0.021 * P.rb.grip; mv(R.fing[0].position, 'z', -gp); mv(R.fing[1].position, 'z', gp); ch = R.eye.set(P.rb.busy ? 1 : 0) || ch;
    R.tower.forEach((l, i) => { ch = l.set(y(['6', '7', '5'][i])) || ch; }); mv(R.pal.position, 'z', DIM.pallet.z + P.palletZ()); mv(R.door.rotation, 'y', P.door ? 0 : 1.15 * 1);
    /* 空圧 */
    const A = st.pp, w = P.pp, hx = DIM.pp.ax + (DIM.pp.bx - DIM.pp.ax) * w.h, hy = 0.063 + 0.056 + 0.12 * (1 - w.v);
    mv(A.car.position, 'x', hx); mv(A.head.position, 'y', A.yb + hy); A.head.position.z = 0.02; if (A.car.position.x !== hx) ch = true;
    const vis = (m, v) => { if (m.visible !== !!v) { m.visible = !!v; ch = true; } }; vis(A.wa, w.a); vis(A.wb, w.b); vis(A.wh, w.hold); if (w.hold) A.wh.position.set(hx, A.yb + hy - 0.056, 0.02);
    vis(A.wf, w.fall); if (w.fall) { A.wf.position.set(DIM.pp.ax + (DIM.pp.bx - DIM.pp.ax) * w.fall.x, A.yb + Math.max(0.0, 0.19 - 3 * w.fall.t * w.fall.t), 0.02); ch = true; }
    ch = A.led.set(A.ls[0], X[O('20')]) | A.led.set(A.ls[1], X[O('21')]) | A.led2.set(A.lv[0], X[O('22')]) | A.led2.set(A.lv[1], X[O('23')]) | ch; ['20', '21', '22'].forEach((n, i) => { ch = A.led.set(A.ly[i], y(n)) || ch; });
    /* 水槽 */
    const K = st.tank, h = Math.max(0.002, K.th * Math.min(1, P.tk.level / 100)); if (Math.abs(K.water.scale.y - h) > 2e-4) { K.water.scale.y = h; K.water.position.y = K.ty + h / 2; ch = true; }
    const f = P.tk.pump; if (f > 0.02) { const top = K.sy, len = Math.max(0.01, top - K.ty - h); K.stream.visible = true; K.stream.scale.set(0.5 + f, len, 0.5 + f); K.stream.position.set(0.06, top - len / 2, 0); ch = true; } else if (K.stream.visible) { K.stream.visible = false; ch = true; }
    mv(K.valve.rotation, 'y', (1 - Math.min(1, P.tk.valve / 0.7)) * Math.PI / 2);
    if (ch) this.need = true;
    return ch;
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
  render() { this.r.render(this.scene, this.cam); if (this.fo && this.fo.u > 0) this.spot(this.fo); this.need = false; }
  spot(f) {
    const r = this.r, s = this.scene, bg = s.background, ex = r.toneMappingExposure; this.veil.m.opacity = 0.64 * f.u;
    r.autoClear = false; r.shadowMap.autoUpdate = false; r.render(this.veil.s, this.veil.c); r.clearDepth();
    s.background = null; r.toneMappingExposure = ex * (1 + f.u * (0.12 + 0.45 * (f.p || 0))); this.cam.layers.set(1); r.render(s, this.cam); this.cam.layers.set(0);
    s.background = bg; r.toneMappingExposure = ex; r.shadowMap.autoUpdate = true; r.autoClear = true;
  }
}
G.Lab = Lab;
})(window);
