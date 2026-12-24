'use strict';
// Sprüche als Sprechblasen, ohne Ton. Ein wichtigerer Spruch verdrängt den laufenden
const Talk = { until: 0, prio: 0, busy() { return performance.now() < this.until; } };
const lastLine = {};
// Spruch auswählen: Art und Anlass, ohne direkte Wiederholung
function speak(u, k, o = {}) {
  if (Live.on) return;
  const own = BARKS[u.sp][k], L = own || COMMON[k], prio = o.prio || 0; if (!L || Talk.busy() && prio <= Talk.prio) return;
  const key = (own ? u.sp : 'alle') + '-' + k; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === lastLine[key]) i = (i + 1) % L.length; lastLine[key] = i;
  const [text] = lineOf(L[i]), t = Math.max(2.4, text.length * .06); UI.bubble(u, text, t); Talk.prio = prio; Talk.until = performance.now() + Math.min(t, 2.6) * 1000;
}
function radio() { const L = COMMON.zep; let i = Math.floor(Math.random() * L.length); if (i === lastLine.zep) i = (i + 1) % L.length; lastLine.zep = i; UI.toast('Funk: „' + lineOf(L[i])[0] + '“', 4200); }
