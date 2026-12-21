/* 3D部品をつくる道具。色は頂点に持たせ、素材ごとに1つのメッシュへまとめて描画回数を減らす */
(function (G) {
'use strict';
const T = G.THREE;
const lin = h => new T.Color(h).convertSRGBToLinear();
const MAT = {};
function materials(env) {
  const std = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, envMap: env }, o));
  MAT.matte = std({ roughness: 0.86, metalness: 0, envMapIntensity: 0.35 });
  MAT.satin = std({ roughness: 0.46, metalness: 0.02, envMapIntensity: 0.55 });
  MAT.metal = std({ roughness: 0.34, metalness: 0.8, envMapIntensity: 1.0 });
  MAT.glow = new T.MeshBasicMaterial({ vertexColors: true });
  MAT.glass = new T.MeshStandardMaterial({ color: lin('#dff3ee'), transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, envMap: env, envMapIntensity: 1.2, depthWrite: false, side: T.DoubleSide });
  return MAT;
}

/* ---- 形 ---- */
function chamferBox(w, h, d, c) {
  const H = [w / 2, h / 2, d / 2], pos = [];
  const V = (ax, s) => { const p = [0, 1, 2].map(i => s[i] * (i === ax ? H[i] : H[i] - c)); return p; };
  const tri = (a, b, q) => {
    const u = b.map((v, i) => v - a[i]), v = q.map((x, i) => x - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = [a[0] + b[0] + q[0], a[1] + b[1] + q[1], a[2] + b[2] + q[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) pos.push(...a, ...q, ...b); else pos.push(...a, ...b, ...q);
  };
  const quad = (a, b, q, r) => { tri(a, b, q); tri(a, q, r); };
  const S = [-1, 1];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, e = (a + 2) % 3;
    for (const sa of S) {
      const s = (x, y) => { const o = [0, 0, 0]; o[a] = sa; o[b] = x; o[e] = y; return o; };
      quad(V(a, s(-1, -1)), V(a, s(1, -1)), V(a, s(1, 1)), V(a, s(-1, 1)));
      if (c > 0) for (const sb of S) quad(V(a, s(sb, -1)), V(a, s(sb, 1)), V(b, s(sb, 1)), V(b, s(sb, -1)));
    }
  }
  if (c > 0) for (const x of S) for (const y of S) for (const z of S) tri(V(0, [x, y, z]), V(1, [x, y, z]), V(2, [x, y, z]));
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/* 回転体。prof: [[半径, 高さ], …]（下→上）。まわりはなめらか、段は角ばらせる */
function lathe(prof, seg) {
  const pos = [], nor = [];
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const p = [[r0 * ca, y0, r0 * sa], [r1 * ca, y1, r1 * sa], [r1 * cb, y1, r1 * sb], [r0 * cb, y0, r0 * sb]];
      const n = [[nr * ca, ny, nr * sa], [nr * ca, ny, nr * sa], [nr * cb, ny, nr * sb], [nr * cb, ny, nr * sb]];
      for (const q of [0, 1, 2, 0, 2, 3]) { pos.push(...p[q]); nor.push(...n[q]); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  return g;
}
function cylProf(r, h, c, r2) {
  r2 = r2 == null ? r : r2;
  c = Math.min(c || 0, h / 2, r, r2);
  return c ? [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r2, h / 2 - c], [r2 - c, h / 2], [0, h / 2]] : [[0, -h / 2], [r, -h / 2], [r2, h / 2], [0, h / 2]];
}

/* ---- 文字の地図（1枚のテクスチャに全ラベルを描く） ---- */
class Atlas {
  constructor(size) {
    this.n = size; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = size;
    this.g = this.cv.getContext('2d'); this.x = 2; this.y = 2; this.row = 0; this.jobs = [];
    this.tex = new T.CanvasTexture(this.cv);
    this.tex.encoding = T.sRGBEncoding; this.tex.anisotropy = 8;
    this.mat = new T.MeshStandardMaterial({ map: this.tex, roughness: 0.7, metalness: 0, transparent: true, alphaTest: 0.04, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  alloc(w, h) {
    w = Math.ceil(w); h = Math.ceil(h);
    if (this.x + w + 4 > this.n) { this.x = 2; this.y += this.row + 4; this.row = 0; }
    if (this.y + h > this.n) { console.warn('atlas full'); this.y = 2; }
    const r = [this.x, this.y, w, h];
    this.x += w + 4; this.row = Math.max(this.row, h);
    return r;
  }
  add(w, h, draw) { const r = this.alloc(w, h); this.jobs.push([r, draw]); this.paint(r, draw); return r; }
  paint(r, draw) { const g = this.g; g.save(); g.clearRect(r[0], r[1], r[2], r[3]); g.translate(r[0], r[1]); g.beginPath(); g.rect(0, 0, r[2], r[3]); g.clip(); draw(g, r[2], r[3]); g.restore(); }
  redraw() { this.jobs.forEach(([r, d]) => this.paint(r, d)); this.tex.needsUpdate = true; }
  uv(r) { const n = this.n; return [r[0] / n, 1 - (r[1] + r[3]) / n, (r[0] + r[2]) / n, 1 - r[1] / n]; }
}
const FONT = '"Kosugi Maru","Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif';
/* 銘板：白い板に黒文字。o: {bg, fg, r, screws, size, lines} */
function plate(text, o) {
  o = o || {};
  return (g, w, h) => {
    const r = o.r == null ? h * 0.14 : o.r;
    if (o.bg !== 'none') {
      g.fillStyle = o.bg || '#f7f6f0';
      g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
      if (o.line) { g.strokeStyle = o.line; g.lineWidth = Math.max(2, h * 0.05); g.stroke(); }
    }
    const L = String(text).split('\n');
    let fs = (o.size || 0.62) * h / L.length;
    g.font = fs + 'px ' + FONT;
    const mw = Math.max(...L.map(t => g.measureText(t).width)), lim = w * (o.screws ? 0.78 : 0.92);
    if (mw > lim) { fs *= lim / mw; g.font = fs + 'px ' + FONT; }
    g.fillStyle = o.fg || '#17231e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    L.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * (h * 0.94 / L.length) * (L.length > 1 ? 0.92 : 1) + fs * 0.04));
    if (o.screws) for (const x of [h * 0.28, w - h * 0.28]) {
      g.fillStyle = '#b8b5a8'; g.beginPath(); g.arc(x, h / 2, h * 0.11, 0, 7); g.fill();
      g.strokeStyle = '#77756b'; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(x - h * 0.07, h / 2 - h * 0.05); g.lineTo(x + h * 0.07, h / 2 + h * 0.05); g.stroke();
    }
  };
}

/* ---- 組立キット ---- */
const E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
class Kit {
  constructor(atlas) { this.bins = {}; this.atlas = atlas; this.M = new T.Matrix4(); this.st = []; }
  push(x, y, z, rx, ry, rz) {
    this.st.push(this.M.clone());
    this.M.multiply(new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), ONE));
    return this;
  }
  pop() { this.M = this.st.pop(); return this; }
  raw(geo, hex, bin, x, y, z, o) {
    o = o || {};
    const m = new T.Matrix4().compose(P.set(x || 0, y || 0, z || 0), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), ONE);
    m.premultiply(this.M);
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    const b = this.bins[bin] || (this.bins[bin] = { p: [], n: [], c: [], u: [] });
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    const c = lin(hex || '#fff');
    for (let i = 0; i < p.length; i++) { b.p.push(p[i]); b.n.push(n[i]); }
    if (bin === 'label') { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i++) b.u.push(u[i]); }
    else for (let i = 0; i < p.length; i += 3) b.c.push(c.r, c.g, c.b);
    return this;
  }
  box(w, h, d, x, y, z, hex, o) {
    o = o || {};
    const c = o.c == null ? Math.min(0.012, Math.min(w, h, d) * 0.22) : o.c;
    return this.raw(Math.min(w, h, d) < 0.012 || c === 0 ? new T.BoxGeometry(w, h, d) : chamferBox(w, h, d, c), hex, o.bin || 'satin', x, y, z, o);
  }
  cyl(r, h, x, y, z, hex, o) {
    o = o || {};
    const rot = o.ax === 'x' ? { rz: -Math.PI / 2 } : o.ax === 'z' ? { rx: Math.PI / 2 } : {};
    return this.raw(lathe(cylProf(r, h, o.c == null ? Math.min(0.006, r * 0.2) : o.c, o.r2), o.seg || 20), hex, o.bin || 'satin', x, y, z, Object.assign(rot, o));
  }
  rev(prof, x, y, z, hex, o) { o = o || {}; return this.raw(lathe(prof, o.seg || 20), hex, o.bin || 'satin', x, y, z, o); }
  pipe(pts, r, hex, o) {
    o = o || {};
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), false, 'catmullrom', o.t == null ? 0.3 : o.t);
    return this.raw(new T.TubeGeometry(cv, o.n || pts.length * 6, r, o.seg || 7, false), hex, o.bin || 'satin', 0, 0, 0, o);
  }
  /* 平面形 pts([[x,y]…]) を厚み t で押し出す（面取り付き、中心そろえ） */
  ext(pts, t, x, y, z, hex, o) {
    o = o || {};
    const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1]))), b = o.c == null ? 0.01 : o.c;
    for (const h of o.holes || []) sh.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1]))));
    const g = new T.ExtrudeGeometry(sh, { depth: t - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1, steps: 1 });
    g.translate(0, 0, -t / 2 + b);
    const n = g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g;
    n.computeVertexNormals();
    return this.raw(n, hex, o.bin || 'satin', x, y, z, o);
  }
  label(w, h, x, y, z, draw, o) {
    o = o || {};
    const d = o.dpm || 520, r = this.atlas.add(w * d, h * d, typeof draw === 'string' ? plate(draw, o) : draw);
    const g = new T.PlaneGeometry(w, h), uv = this.atlas.uv(r), a = g.attributes.uv;
    for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? uv[3] : uv[1]);
    return this.raw(g, null, 'label', x, y, z, o);
  }
  /* いままでに積んだ量。2か所の間が、そのとき積んだ部品になる */
  mark() { const o = {}; for (const k in this.bins) o[k] = this.bins[k].p.length / 3; return o; }
  /* まとめたメッシュ grp から、a〜b の間に積んだ部品だけを描くメッシュを作る。形はもとのメッシュと共有する */
  slice(grp, a, b) {
    const g = new T.Group();
    Object.keys(this.bins).forEach((k, i) => {
      const n0 = a[k] || 0, n = (b[k] || 0) - n0, src = grp.children[i]; if (n <= 0) return;
      const q = new T.BufferGeometry(); for (const t in src.geometry.attributes) q.setAttribute(t, src.geometry.attributes[t]); q.setDrawRange(n0, n);
      const m = new T.Mesh(q, src.material); m.receiveShadow = src.receiveShadow; m.frustumCulled = false; g.add(m);
    });
    return g;
  }
  build(o) {
    o = o || {};
    const grp = new T.Group();
    for (const k in this.bins) {
      const b = this.bins[k], g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
      if (k === 'label') g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      else if (k !== 'glass') g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
      const me = new T.Mesh(g, k === 'label' ? this.atlas.mat : MAT[k]);
      me.castShadow = o.cast !== false && k !== 'label' && k !== 'glass' && k !== 'glow';
      me.receiveShadow = k !== 'glow' && k !== 'glass';
      if (k === 'glass') me.renderOrder = 5;
      grp.add(me);
    }
    return grp;
  }
}
/* 2つの円を接線でつないだ形（アーム用） */
function link(len, r0, r1, n) {
  n = n || 7;
  const a = Math.acos((r0 - r1) / len), out = [];
  for (let i = 0; i <= n; i++) { const t = a + (2 * Math.PI - 2 * a) * i / n; out.push([r0 * Math.cos(t), r0 * Math.sin(t)]); }
  for (let i = 0; i <= n; i++) { const t = -a + 2 * a * i / n; out.push([len + r1 * Math.cos(t), r1 * Math.sin(t)]); }
  return out;
}
G.KIT = { link, Kit, Atlas, MAT, materials, lin, chamferBox, lathe, cylProf, plate, FONT };
})(window);
