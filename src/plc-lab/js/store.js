/* 進みぐあいの保存：まず端末に、claude.ai ではさらにアカウントの保存場所にも */
(function (G) {
'use strict';
const KEY = 'pc-plclab1';      // PC版の記録。スマホ版（plclab1）とは別
const blank = () => ({ v: 1, at: 0, terms: {}, ms: {}, free: null, slots: [], last: 1, set: { snd: 1, light: '' } });
const S = { d: blank(), ready: null };
try { const t = localStorage.getItem(KEY); if (t) S.d = Object.assign(blank(), JSON.parse(t)); } catch (e) {}
let doc = null, tm = 0, busy = false, again = false;
const canon = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((r, q) => { r[q] = v[q]; return r; }, {}) : v));
/* 2つの記録を、進んでいるほうに合わせて1つにする */
function merge(a, b) {
  const n = (a.at || 0) >= (b.at || 0) ? a : b, o = n === a ? b : a, r = Object.assign(blank(), o, n);
  r.terms = {}; for (const k of new Set([...Object.keys(a.terms || {}), ...Object.keys(b.terms || {})])) { const p = (a.terms || {})[k] || {}, q = (b.terms || {})[k] || {}; r.terms[k] = { read: p.read || q.read || 0, quiz: Math.max(p.quiz || 0, q.quiz || 0), pass: p.pass && q.pass ? (p.pass < q.pass ? p.pass : q.pass) : p.pass || q.pass || '' }; if (!r.terms[k].pass) delete r.terms[k].pass; }
  r.ms = Object.assign({}, o.ms, n.ms); for (const k in r.ms) { const p = (a.ms || {})[k], q = (b.ms || {})[k]; if ((p && p.ok) || (q && q.ok)) r.ms[k] = Object.assign({}, r.ms[k], { ok: 1 }); }
  return r;
}
async function push() {
  if (!doc) return; if (busy) { again = true; return; } busy = true;
  try { await doc.set(JSON.parse(JSON.stringify(S.d))); } catch (e) {}
  busy = false; if (again) { again = false; push(); }
}
let kept = !G.APP_VERSION;
S.save = () => { S.d.at = Date.now(); if (!kept) { kept = true; try { navigator.storage.persist().catch(() => {}); } catch (e) {} } try { localStorage.setItem(KEY, JSON.stringify(S.d)); } catch (e) {} clearTimeout(tm); tm = setTimeout(push, 1500); };
S.term = n => S.d.terms[n] || (S.d.terms[n] = {});
S.mis = id => S.d.ms[id] || (S.d.ms[id] = {});
/* 保存場所からの「確かな返事」を一度だけ受け取り、手元の記録と合わせてから書き始める（古い控えで上書きしない） */
S.link = async cb => {
  try {
    if (!G.claude || !G.claude.use) return;
    const [db, user] = await Promise.all([G.claude.use('db'), G.claude.use('user')]); if (!db || !user) return;
    const id = await user.id(); if (!id) return;
    const ref = db.collection('data/users/' + id).doc('pc-plclab'); let off = null, done = false;
    off = ref.onSnapshot(s => {
      if (done || (s.metadata && s.metadata.fromCache)) return; done = true;
      const was = s.exists ? JSON.parse(JSON.stringify(s.data())) : null;
      if (was) { S.d = merge(S.d, was); try { localStorage.setItem(KEY, JSON.stringify(S.d)); } catch (e) {} }
      doc = ref; cb && cb(); if (S.d.at && canon(was) !== canon(S.d)) push();
      setTimeout(() => off && off(), 0);
    }, () => {});
  } catch (e) {}
};
G.STORE = S;
})(window);
