/* 進みぐあいの保存。記録は端末の中だけに残る */
(function (G) {
'use strict';
G.makeStore = (KEY, extra) => {
  const blank = () => Object.assign({ v: 1, at: 0, terms: {}, ms: {}, set: { snd: 1, light: '' } }, extra ? extra() : {}), S = { d: blank() }; let kept = false;
  try { const t = localStorage.getItem(KEY), o = t && JSON.parse(t); if (o && typeof o === 'object' && !Array.isArray(o)) { const b = blank(); for (const k in b) if (o[k] !== undefined && typeof o[k] === typeof b[k] && Array.isArray(o[k]) === Array.isArray(b[k])) b[k] = o[k]; S.d = b; } } catch (e) {}
  S.save = () => { S.d.at = Date.now(); if (!kept) { kept = true; try { navigator.storage.persist().catch(() => {}); } catch (e) {} } try { localStorage.setItem(KEY, JSON.stringify(S.d)); } catch (e) {} };
  S.term = n => S.d.terms[n] || (S.d.terms[n] = {}); S.mis = id => S.d.ms[id] || (S.d.ms[id] = {}); return S;
};
})(window);
