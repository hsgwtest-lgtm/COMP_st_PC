/* 設備の寸法と、ロボットの逆運動学。PLC実験室の plant.js と同じ値（tools/same.mjs で確かめる） */
(function (G) {
'use strict';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = u => u * u * u * (u * (u * 6 - 15) + 10);

/* 寸法（m）。ライン座標：x=ベルトの流れ、z=手前、y=上。ベルト終端が x≒0 */
const DIM = {
  belt: { len: 2.4, top: 0.80, w: 0.26, v: 0.30 },
  s: { feed: 0.14, in: 0.36, insp: 0.86, rej: 1.46, end: 2.27, stop: 2.335 },
  part: 0.12,
  robot: { x: 0.62, z: -0.30, ped: 0.34, d1: 0.43, a1: 0.12, l2: 0.54, l3: 0.54, tool: 0.21 },
  pallet: { x: 0.95, z: 0.52, top: 0.52, px: 0.17, pz: 0.17 },
  pp: { ax: -0.2, bx: 0.2, down: 0.13 }
};
const sx = s => s - DIM.belt.len;        // ベルト位置 → x

/* ---- ロボットの逆運動学（ハンドは常に真下向き） ---- */
const R = DIM.robot;
function ik(x, y, z, yaw) {
  const dx = x - R.x, dz = z - R.z;
  const q1 = Math.atan2(-dz, dx);
  const r = Math.hypot(dx, dz) - R.a1, h = y + R.tool - (R.ped + R.d1);
  const d = clamp(Math.hypot(r, h), 0.25, R.l2 + R.l3 - 1e-4);
  const a = Math.atan2(h, r);
  const u = Math.acos(clamp((R.l2 * R.l2 + d * d - R.l3 * R.l3) / (2 * R.l2 * d), -1, 1));
  const w = Math.acos(clamp((R.l2 * R.l2 + R.l3 * R.l3 - d * d) / (2 * R.l2 * R.l3), -1, 1));
  const q2 = a + u;                      // 上腕の仰角
  const fore = q2 - (Math.PI - w);       // 前腕の絶対角
  return [q1, q2, fore - q2, 0, -Math.PI / 2 - fore, q1 - (yaw || 0)];
}
G.PLANT = { DIM, sx, ik, ease };
})(window);
