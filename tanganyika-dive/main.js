// The Top Sliver: one page, one timeline. Act I draws on #map (3D map), Acts II–III on the board stage; the board fades in over the map (dissolve).
import { DUR, CUE, VO } from './timeline.js';
import { buildMap, drawMapOverlay } from './map.js';
const QS = new URLSearchParams(location.search);
await Promise.all(['600 40px Fredoka', '500 40px Fredoka', '500 20px Inter', '600 20px Inter', '400 20px Inter', '600 20px "Barlow Condensed"', '500 20px "Barlow Condensed"'].map(f => document.fonts.load(f, 'Aa')));
const durs = await (await fetch('voice/dur.json')).json();
const lines = await (await fetch('voice/lines.json')).json();
const SUBS = VO.map(v => { const l = lines.find(x => x.id === v.id); return { t0: v.t, t1: Math.max(v.t + durs[v.id] + .6, v.t + 1.8), text: l.sub }; });
for (let i = 0; i < SUBS.length - 1; i++) SUBS[i].t1 = Math.min(SUBS[i].t1, SUBS[i + 1].t0 - .05);
window.SUBS = SUBS;
const mapCanvas = document.getElementById('map');
const MAP = await buildMap(mapCanvas);
const board = QS.get('part') === 'map' ? null : await (await import('./film.js')).buildBoard(durs);
const ov = document.getElementById('ov'), g = ov.getContext('2d');
const stageEl = document.getElementById('stage');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let TX = [];
function drawSubs(t) {
  const s = SUBS.find(s => t >= s.t0 && t < s.t1); if (!s) return;
  const a = clamp((t - s.t0) / .18, 0, 1) * clamp((s.t1 - t) / .18, 0, 1);
  g.save(); g.font = '600 36px Inter'; const w = g.measureText(s.text).width;
  const x = 64, y = 1080 - 70, h = 62;
  g.globalAlpha = a * .86; g.fillStyle = '#ECE6DA'; g.beginPath(); g.roundRect(x - 26, y - h / 2 - 2, w + 52, h, 18); g.fill();
  g.globalAlpha = a; g.fillStyle = '#262A3B'; g.textBaseline = 'middle'; g.fillText(s.text, x, y);
  g.restore();
}
window.render = t => {
  t = +t || 0;
  g.clearRect(0, 0, 1920, 1080); TX = [];
  const mapOn = t < CUE.diss1 || !board;
  const bAlpha = board ? clamp((t - CUE.diss0) / (CUE.diss1 - CUE.diss0), 0, 1) : 0;
  if (mapOn) { mapCanvas.style.visibility = 'visible'; const S = MAP.render(Math.min(t, CUE.diss1)); if (bAlpha < 1) { g.save(); g.globalAlpha = 1 - bAlpha; drawMapOverlay(g, S, t, TX); g.restore(); } }
  else mapCanvas.style.visibility = 'hidden';
  if (board) {
    stageEl.style.opacity = bAlpha; stageEl.style.visibility = bAlpha > 0 ? 'visible' : 'hidden';
    if (bAlpha > 0) { g.save(); g.globalAlpha = bAlpha; board.render(t, g, TX); g.restore(); }
  }
  drawSubs(t);
};
window.TEXTS = t => { window.render(t); return TX; };
window.DUR = DUR;
// ?a=&b= renders only that stretch (segment renders)
if (QS.has('a')) { const a = +QS.get('a'), b = +(QS.get('b') || DUR), full = window.render; window.render = t => full(a + (+t || 0)); window.DUR = b - a; }
window.EV = [...(board ? board.EV : []), ...VO.map(v => ({ t: v.t, type: 'vo', id: v.id }))].sort((a, b) => a.t - b.t);
window.READY = true;
