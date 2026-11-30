// Acts II–III on the lab board: real photographs printed on the board, then 40 diver-Pips run the gas simulation (sim.js) and walk into the chart.
import * as THREE from 'three';
import { makeStage, makeBoard, makeFloor, decal, W, H } from './stage.js';
import { Crowd, makeMats, geneColor, GEO } from './blob.js';
import { PALETTE } from './palette.js';
import { runDiveSim, B, xOfDepth, minutesAt, GAS, barPerMin } from './sim.js';
import { CUE, SIMKEYS } from './timeline.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ss = u => u * u * (3 - 2 * u);
const eio = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const eo = u => 1 - Math.pow(1 - u, 3);
const backOut = (u, k = 1.7) => 1 + (k + 1) * Math.pow(u - 1, 3) + k * Math.pow(u - 1, 2);
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const L = (a, b, u) => a + (b - a) * u;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const angLerp = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };
function monotone(keys) {
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]), d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]), w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]); m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
  return x => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], u = (x - xs[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}
// depth ramp: cobalt (5 m) → butter (40 m), through geneColor's OKLab stops (its gene range .7 → 1.85)
const depthColor = d => geneColor(L(.7, 1.85, (d - 5) / 35));
const SC = .62;
const SHOREX = B.X0 - 1.25;          // where divers stand on the shore
const zMin = m => 7.6 - m / 60 * 15.2;   // chart: minutes → board z (more minutes = further up the screen)

export const PHOTOS = [
  { id: 'tropheus', name: 'Tropheus' },
  { id: 'cyprichromis', name: 'Cyprichromis' },
  { id: 'julidochromis', name: 'Julidochromis' },
  { id: 'calvus', name: 'Altolamprologus calvus' },
  { id: 'shelldweller', name: 'Neolamprologus multifasciatus' },
];

export async function buildBoard(durs) {
  const SIM = runDiveSim();
  const D = SIM.divers, NS = SIM.NS, dt = SIM.dt;
  const simMap = monotone(SIMKEYS);
  const simT = t => t <= CUE.run0 ? 0 : t >= SIMKEYS[SIMKEYS.length - 1][0] ? SIMKEYS[SIMKEYS.length - 1][1] : simMap(t);
  const filmOf = st => { let lo = CUE.run0, hi = SIMKEYS[SIMKEYS.length - 1][0]; if (st <= 0) return lo; for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (simMap(mid) < st) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const DEEP = D.reduce((a, b) => b.depth > a.depth ? b : a), SHAL = D.reduce((a, b) => b.depth < a.depth ? b : a);
  for (const v of D) {
    v.color = depthColor(v.depth); v.size = SC * (.96 + hash(v.id + 9) * .08);
    v.shoreZ = v.z0; v.shoreX = SHOREX - (v.id % 3) * .78 - hash(v.id + 3) * .15;
    v.castT = CUE.cast0 + .15 + (v.depth - 5) / 35 * 1.2 + hash(v.id + 1) * .15;   // hop out to the depth line
    v.castDur = .55 + (v.depth / 40) * .5;
    v.turnF = filmOf(v.turn);                    // film time it turns back at reserve
    v.backDur = 1.3; v.backT1 = v.turnF + v.backDur;
    v.minutes = minutesAt(v.depth);
    v.chartX = xOfDepth(v.depth); v.chartZ = zMin(v.minutes);
    v.walkT = CUE.chart0 + .5 + (40 - v.depth) / 35 * .2 + hash(v.id + 17) * 1.4; v.walkDur = 1.4 + hash(v.id + 4) * .4;
  }
  DEEP.shoreX = SHOREX - 2.1; DEEP.shoreZ = DEEP.z0;
  window.SIMINFO = { deep: DEEP.depth, deepMin: DEEP.minutes.toFixed(1), shal: SHAL.depth, shalMin: SHAL.minutes.toFixed(1), deepTurnFilm: DEEP.turnF.toFixed(2), shalTurnFilm: SHAL.turnF.toFixed(2) };

  // ———— stage ————
  const S = makeStage({ fov: 30, fog: [30, 90], bg: PALETTE.haze, ssaa: +(new URLSearchParams(location.search).get('ssaa') || 1.5) });
  const { scene, camera, post } = S;
  const BX = 15, BZ0 = -31.5, BZ1 = 11;
  makeBoard(scene, { w: BX * 2, d: BZ1 - BZ0, z: (BZ0 + BZ1) / 2, thick: .5, radius: .5, minor: 1, major: 5 });
  makeFloor(scene, PALETTE.floor, -.5);
  S.setSun([-.5, .9, .45], V(0, 0, -10), 26);
  const mats = makeMats('C');
  const crowd = new Crowd(scene, mats, 64);
  // tank on each diver's back (ink, matte) and a strap
  const tankGeo = new THREE.CapsuleGeometry(.12, .34, 6, 16);
  const tanks = new THREE.InstancedMesh(tankGeo, new THREE.MeshStandardMaterial({ color: PALETTE.ink, roughness: .55 }), 64); tanks.castShadow = true; tanks.frustumCulled = false; scene.add(tanks);
  const valve = new THREE.InstancedMesh(new THREE.CylinderGeometry(.045, .045, .09, 12), new THREE.MeshStandardMaterial({ color: PALETTE.spent, roughness: .4, metalness: .3 }), 64); valve.frustumCulled = false; scene.add(valve);
  // fish (the accent, mint): a flocked body and a tail
  const fishBody = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), mats.body, 160); fishBody.castShadow = true; fishBody.frustumCulled = false; scene.add(fishBody);
  const fishTail = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 3), mats.body, 160); fishTail.frustumCulled = false; scene.add(fishTail);
  // bubbles: cream flock spheres rising from the tanks
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mats.body, 600); bub.frustumCulled = false; scene.add(bub);
  const cMint = new THREE.Color(PALETTE.mint), cFluff = new THREE.Color(PALETTE.fluff), cSpent = new THREE.Color(PALETTE.spent);

  // ———— printed matter ————
  const ink = PALETTE.ink;
  // the depth ramp: shore band, contour lines every 5 m, labels
  decal(scene, { w: 27, h: 21.4, x: -1.2, z: 0, px: 90, draw: (g, w, h) => {
    const X = x => x - (-1.2) + w / 2, Z = z => z + h / 2;
    // shore strip
    g.fillStyle = 'rgba(38,42,59,.05)'; g.fillRect(0, 0, X(B.X0), h);
    // water ground: a faint wash darkening with depth (ink at low alpha)
    for (let d = 0; d < 40; d += .5) { g.fillStyle = `rgba(74,111,227,${.012 + d / 40 * .07})`; g.fillRect(X(xOfDepth(d)), 0, B.XS * .5 + .01, h); }
    g.strokeStyle = 'rgba(38,42,59,.75)'; g.lineWidth = .045; g.beginPath(); g.moveTo(X(B.X0), Z(-9.4)); g.lineTo(X(B.X0), Z(9.4)); g.stroke();
    g.setLineDash([.18, .14]); g.lineWidth = .03;
    for (let d = 5; d <= 40; d += 5) { g.strokeStyle = `rgba(38,42,59,${d % 10 ? .28 : .45})`; g.beginPath(); g.moveTo(X(xOfDepth(d)), Z(-9.2)); g.lineTo(X(xOfDepth(d)), Z(9.4)); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let d = 10; d <= 40; d += 10) { g.font = '600 .62px Fredoka'; g.fillText(`${d} m`, X(xOfDepth(d)), Z(-9.55)); }
    g.font = '600 .5px Inter'; g.globalAlpha = .7; g.fillText('SHORE', X(B.X0 - 1.6), Z(-9.55)); g.globalAlpha = 1;
    g.font = '600 .42px Inter'; g.globalAlpha = .55; g.textAlign = 'left'; g.fillText('DEPTH →', X(xOfDepth(40)) + .35, Z(-9.55)); g.globalAlpha = 1;
  } });
  // photos: printed prints with a white border and a caption (Inter italic)
  const imgs = await Promise.all(PHOTOS.map(p => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = `assets/photos/${p.id}.jpg`; })));
  const SLOTS = [[-9.4, -24.9], [0, -24.9], [9.4, -24.9], [-9.4, -16.9], [0, -16.9]];
  const photoMeshes = PHOTOS.map((p, i) => {
    const im = imgs[i], pw = 8.0, ph = 6.2;
    const m = decal(scene, { w: pw, h: ph, x: SLOTS[i][0], z: SLOTS[i][1], rot: (hash(i + 31) - .5) * .05, px: 120, y: .004, draw: (g, w, h) => {
      g.fillStyle = '#FBF8F2'; g.fillRect(0, 0, w, h);
      const ix = .28, iy = .28, iw = w - .56, ih = h - 1.15;
      if (im) { const ar = im.width / im.height, tar = iw / ih; let sx = 0, sy = 0, sw = im.width, sh = im.height; if (ar > tar) { sw = im.height * tar; sx = (im.width - sw) / 2; } else { sh = im.width / tar; sy = (im.height - sh) / 2; } g.drawImage(im, sx, sy, sw, sh, ix, iy, iw, ih); }
      else { g.fillStyle = '#D3C6B1'; g.fillRect(ix, iy, iw, ih); }
      g.fillStyle = ink; g.font = 'italic 500 .42px Inter'; g.textBaseline = 'alphabetic'; g.fillText(p.name, ix, h - .36);
    } });
    m.castShadow = false; m.userData.i = i; return m;
  });
  // the big number printed on the board
  const bigDecal = decal(scene, { w: 8.4, h: 6.2, x: 9.4, z: -16.9, px: 120, draw: (g, w, h) => {
    g.fillStyle = PALETTE.mint; g.fillRect(.3, h - 1.42, 3.4, .1);
    g.fillStyle = ink; g.font = '600 3.1px Fredoka'; g.textBaseline = 'alphabetic'; g.fillText('250+', .2, h - 1.75);
    g.font = '500 .5px Inter'; g.globalAlpha = .8; g.fillText('kinds of cichlid in the lake,', .3, h - .8); g.fillText('~98% found nowhere else', .3, h - .2); g.globalAlpha = 1;
  } });
  // the chart: minutes axis printed across the depth ramp, and Boyle's curve (dashed)
  const chartDecal = decal(scene, { w: 27, h: 21.4, x: -1.2, z: 0, px: 90, y: .003, draw: (g, w, h) => {
    const X = x => x - (-1.2) + w / 2, Z = z => z + h / 2;
    g.strokeStyle = 'rgba(38,42,59,.22)'; g.lineWidth = .025;
    for (let m = 0; m <= 60; m += 10) { g.beginPath(); g.moveTo(X(xOfDepth(3)), Z(zMin(m))); g.lineTo(X(xOfDepth(41)), Z(zMin(m))); g.stroke(); }
    g.fillStyle = ink; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let m = 0; m <= 60; m += 20) { g.font = '600 .52px Fredoka'; g.fillText(`${m} min`, X(xOfDepth(3)) - .2, Z(zMin(m))); }
    g.strokeStyle = PALETTE.mint; g.lineWidth = .08; g.setLineDash([.25, .18]); g.beginPath();
    for (let d = 5; d <= 40.01; d += .25) { const x = X(xOfDepth(d)), z = Z(zMin(minutesAt(d))); d === 5 ? g.moveTo(x, z) : g.lineTo(x, z); }
    g.stroke(); g.setLineDash([]);
  } });
  chartDecal.visible = false;

  // ———— fish: spawn schedule (deterministic) ————
  const FISH = [];
  for (let k = 0; k < 120; k++) {
    const d = 2 + hash(k + 500) * 39, z = B.Z0 + hash(k + 600) * (B.Z1 - B.Z0), t0 = 21.4 + hash(k + 700) * 23, life = 2.2 + hash(k + 800) * 2.4, hd = hash(k + 900) * Math.PI * 2;
    FISH.push({ k, x: xOfDepth(d), z, t0, life, hd, sp: .35 + hash(k + 950) * .4, s: .8 + hash(k + 990) * .5 });
  }
  const EV = [];

  // ———— diver state at film time t ————
  const at = (arr, f) => { const k = clamp(Math.floor(f), 0, NS - 2), u = clamp(f - k, 0, 1); return arr[k] + (arr[k + 1] - arr[k]) * u; };
  function diver(v, t) {
    const st = simT(t), f = st / dt;
    let x, z, yaw, mov = 0, dist = 0, hopA = .055, expr = 'neutral', bar = GAS.fill, state = 'shore';
    const sx = at(v.x, f), sz = at(v.z, f), dx = at(v.x, f + 2) - sx, dz = at(v.z, f + 2) - sz;
    const startX = xOfDepth(v.depth), startZ = v.z[0];
    if (t < v.castT) { x = v.shoreX; z = v.shoreZ; yaw = -Math.PI / 2 + (hash(v.id) - .5) * .4; expr = t > 23.6 + hash(v.id) * .4 ? 'surprised' : 'neutral'; if (t > CUE.cast0 - .4) yaw = angLerp(yaw, Math.PI / 2, ss(seg(t, CUE.cast0 - .4, CUE.castT0 ?? v.castT))); }
    else if (t < v.castT + v.castDur) { const u = eio(seg(t, v.castT, v.castT + v.castDur)); x = L(v.shoreX, startX, u); z = L(v.shoreZ, startZ, u); yaw = Math.atan2(startX - v.shoreX, startZ - v.shoreZ); mov = Math.sin(Math.PI * u); dist = u * Math.hypot(startX - v.shoreX, startZ - v.shoreZ); expr = 'determined'; state = 'cast'; }
    else if (t < v.turnF) { x = sx; z = sz; yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : Math.PI / 2; mov = t > CUE.run0 ? .5 : 0; dist = st * .9 + v.id; bar = at(v.bar, f); state = 'dive'; expr = t < CUE.run0 ? 'determined' : 'neutral'; }
    else if (t < v.backT1) { const u = eio(seg(t, v.turnF + .25, v.backT1)); const tx = at(v.x, v.turn / dt), tz = at(v.z, v.turn / dt); x = L(tx, v.shoreX, u); z = L(tz, v.shoreZ, u); yaw = angLerp(Math.PI / 2, -Math.PI / 2, ss(seg(t, v.turnF, v.turnF + .35))); mov = Math.sin(Math.PI * u); dist = u * Math.abs(tx - v.shoreX); bar = GAS.reserve; expr = t < v.turnF + .3 ? 'surprised' : 'determined'; state = 'back'; }
    else if (t < v.walkT) { x = v.shoreX; z = v.shoreZ; yaw = angLerp(-Math.PI / 2, Math.PI / 2, ss(seg(t, v.walkT - .6, v.walkT))); bar = GAS.reserve; expr = 'happy'; state = 'out'; }
    else { const u = eio(seg(t, v.walkT, v.walkT + v.walkDur)); x = L(v.shoreX, v.chartX, u); z = L(v.shoreZ, v.chartZ, u); yaw = u < 1 ? Math.atan2(v.chartX - v.shoreX, v.chartZ - v.shoreZ) : angLerp(Math.atan2(v.chartX - v.shoreX, v.chartZ - v.shoreZ), Math.PI * .85, ss(seg(t, v.walkT + v.walkDur, v.walkT + v.walkDur + .5))); mov = Math.sin(Math.PI * u); dist = u * Math.hypot(v.chartX - v.shoreX, v.chartZ - v.shoreZ); bar = GAS.reserve; expr = u >= 1 ? 'happy' : 'neutral'; state = 'chart'; }
    // the deep diver, in slow motion, sees its gauge hit the reserve
    return { x, z, yaw, mov, dist, expr, bar, state, st };
  }

  // fish near a diver make it happy for a moment
  const fishAt = (F, t) => { const a = t - F.t0; if (a < 0 || a > F.life) return null; const u = a / F.life; const sc = ss(seg(a, 0, .3)) * (1 - ss(seg(a, F.life - .35, F.life))); return { x: F.x + Math.cos(F.hd) * a * F.sp * .5, z: F.z + Math.sin(F.hd) * a * F.sp, sc: sc * F.s, hd: F.hd, wig: Math.sin(a * 14 + F.k) }; };

  // ———— camera ————
  const form = (look, dir, dist, fov, shift = 0, aper = 10) => ({ look, dir: dir.clone().normalize(), dist, fov, shift, aper });
  const blend = (a, b, u, uL = u) => { const q = new THREE.Quaternion().setFromUnitVectors(a.dir, b.dir); return { look: a.look.clone().lerp(b.look, uL), dir: a.dir.clone().applyQuaternion(new THREE.Quaternion().slerp(q, u)), dist: Math.exp(L(Math.log(a.dist), Math.log(b.dist), u)), fov: L(a.fov, b.fov, u), shift: L(a.shift, b.shift, u), aper: L(a.aper, b.aper, u) }; };
  const top = az => V(Math.sin(az) * .06, 1, Math.cos(az) * .06);
  const PH = t => form(V(0, 0, -22.4 + .4 * seg(t, 13, 21)), top(.02 * seg(t, 13, 21)), L(40, 36.5, ss(seg(t, 13, 20.8))), 30, 0, 4);
  const HERO = DEEP;
  const heroP = t => { const s = diver(HERO, t); return V(s.x, .34, s.z); };
  const HC = t => form(heroP(Math.min(t, CUE.cast0 - .3)).add(V(-.05, 0, 0)), V(-.8, .3, .62 + .12 * seg(t, CUE.hero, CUE.cast0)), 3.3, 28, 120, 50);
  const WIDE = t => form(V(-.2, 0, 1.0), V(-.42, 1.0, .62 + .06 * seg(t, CUE.cast1, CUE.run0 + 4)), 31, 32, 0, 6);
  const TRACK = (v, t, d = 3.4) => { const s = diver(v, t); return form(V(s.x, .34, s.z), V(-1, .45, .45), d, 30, 60, 55); };
  const CHART = t => form(V(-.4, 0, -.2), V(-.05, 1, .42 - .08 * seg(t, CUE.walk1, CUE.still)), L(32, 31, ss(seg(t, CUE.chart0, CUE.still))), 32, 150, 4);
  function cam(t) {
    if (t < 20.8) return PH(t);
    if (t < CUE.hero) { const u = eio(seg(t, 20.8, CUE.hero)); return blend(PH(20.8), HC(CUE.hero), u); }
    if (t < CUE.cast0) return HC(t);
    if (t < CUE.cast1 + .6) return blend(HC(CUE.cast0), WIDE(t), eio(seg(t, CUE.cast0, CUE.cast1 + .6)));
    if (t < 31.4) return WIDE(t);
    if (t < 33.2) return blend(WIDE(31.4), TRACK(DEEP, t), eio(seg(t, 31.4, 33.2)), ss(seg(t, 31.4, 33.2)));
    if (t < CUE.focus0) return TRACK(DEEP, t, L(3.4, 3.0, ss(seg(t, 33.2, CUE.slow0 + 1))));
    if (t < CUE.focus1) { const u = eio(seg(t, CUE.focus0, CUE.focus1)), c = blend(TRACK(DEEP, CUE.focus0, 3.0), TRACK(SHAL, t, 3.6), u); c.dist *= 1 + 4.5 * Math.sin(Math.PI * u); c.dir.y += .5 * Math.sin(Math.PI * u); c.dir.normalize(); return c; }
    if (t < CUE.chart0) return TRACK(SHAL, t, 3.6);
    return blend(TRACK(SHAL, CUE.chart0, 3.6), CHART(t), eio(seg(t, CUE.chart0, CUE.chart0 + 2.4)), ss(seg(t, CUE.chart0, CUE.chart0 + 2.0)));
  }
  function applyCam(c) { camera.position.copy(c.look).addScaledVector(c.dir, c.dist); camera.fov = c.fov; camera.setViewOffset(W, H, 0, -c.shift, W, H); camera.updateProjectionMatrix(); camera.lookAt(c.look); camera.updateMatrixWorld(); }
  const project = (x, y, z) => { const v = V(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z]; };

  // ———— sound events (from the same timeline) ————
  const evAt = (t, type, x, z, extra = {}) => { applyCam(cam(t)); const [sx, , vz] = project(x, .3, z), d = camera.position.distanceTo(V(x, .3, z)), on = sx > -100 && sx < W + 100 && vz < 1; EV.push({ t: +t.toFixed(3), type, pan: +clamp(sx / W * 2 - 1, -1, 1).toFixed(3), g: +(on ? clamp(4 / d, 0, 1) : clamp(1.5 / d, 0, .3)).toFixed(3), ...extra }); };
  CUE.photos.forEach((t, i) => EV.push({ t, type: 'photo', i, pan: [-.4, 0, .4, -.4, 0][i] }));
  EV.push({ t: CUE.big, type: 'stamp' }, { t: 20.8, type: 'dive' }, { t: CUE.chart0 + .2, type: 'print' });
  for (const v of D) {
    evAt(v.castT + v.castDur, 'land', startPos(v)[0], startPos(v)[1], { depth: v.depth });
    evAt(v.turnF, 'turn', at(v.x, v.turn / dt), at(v.z, v.turn / dt), { depth: v.depth, hero: v === DEEP });
    evAt(v.walkT + v.walkDur, 'chart', v.chartX, v.chartZ, { minutes: +v.minutes.toFixed(1) });
  }
  function startPos(v) { return [xOfDepth(v.depth), v.z[0]]; }
  for (const F of FISH) { if (F.t0 > CUE.chart0) continue; evAt(F.t0 + .05, 'fish', F.x, F.z); }
  // breaths of the followed diver: a bubble burst per breath; the deep one's are bigger
  for (let t = CUE.hero + .5; t < CUE.chart0; t += 1.15) { const v = t < CUE.focus0 ? DEEP : SHAL, s = diver(v, t); if (s.state === 'dive' || s.state === 'shore' || s.state === 'cast') evAt(t, 'breath', s.x, s.z, { depth: s.state === 'dive' ? v.depth : 0 }); }
  EV.sort((a, b) => a.t - b.t);

  // ———— draw ————
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  function render(t, g, TX) {
    const c = cam(t); applyCam(c);
    post.dof.maxCoc = c.dist < 6 ? 9 : 2; post.dof.aper = c.aper; post.dof.focus = c.dist;
    const high = clamp((c.dist - 3) / 14, 0, 1);
    scene.fog.near = L(6, 40, high); scene.fog.far = L(26, 110, high);
    // printed matter
    photoMeshes.forEach((m, i) => { const u = seg(t, CUE.photos[i], CUE.photos[i] + .35); m.visible = u > 0; m.material.opacity = ss(seg(u, 0, .4)); m.position.y = .004 + (1 - eo(u)) * .9; m.scale.setScalar(1 + (1 - eo(u)) * .06); });
    { const u = seg(t, CUE.big, CUE.big + .3); bigDecal.visible = u > 0; bigDecal.material.opacity = ss(u); bigDecal.position.y = .003 + (1 - eo(u)) * .5; }
    { const u = ss(seg(t, CUE.chart0 + .2, CUE.chart0 + 1.2)); chartDecal.visible = u > 0; chartDecal.material.opacity = u; }
    // divers
    crowd.reset(); tanks.count = 0; valve.count = 0; bub.count = 0; fishBody.count = 0; fishTail.count = 0;
    const still = t >= CUE.still;
    for (const v of D) {
      const s = diver(v, t);
      const stride = .22, ph = s.dist / stride * Math.PI;
      const hop = Math.abs(Math.sin(ph)) * .07 * s.mov;
      const breathe = still ? 0 : Math.sin(t * 2.1 + v.id * 1.7) * .02;
      // blink through expression changes: the face closes for ~0.15 s around state changes
      let fk = 1; for (const te of [v.castT, v.turnF, v.turnF + .3, v.backT1, v.walkT + v.walkDur, 23.6 + hash(v.id) * .4]) { const d = Math.abs(t - te); if (d < .075) fk = Math.min(fk, d / .075); }
      const squash = 1 + breathe - hop * .5 + (s.mov > .1 ? Math.cos(ph * 2) * .03 * s.mov : 0);
      const M = crowd.add({ x: s.x, z: s.z, yaw: s.yaw, s: v.size, color: v.color, expr: s.expr, faceK: fk, hop, squash, lean: .14 * s.mov, tilt: (hash(v.id + 5) - .5) * .06 });
      // tank: behind the body, upright, slightly tilted back
      tmpM.compose(V(0, .5, -.5), tmpQ.setFromEuler(new THREE.Euler(-.12, 0, 0)), tmpS.set(1, 1, 1)); tanks.setMatrixAt(tanks.count++, new THREE.Matrix4().multiplyMatrices(M, tmpM));
      tmpM.compose(V(0, .82, -.53), tmpQ.setFromEuler(new THREE.Euler(-.12, 0, 0)), tmpS.set(1, 1, 1)); valve.setMatrixAt(valve.count++, new THREE.Matrix4().multiplyMatrices(M, tmpM));
      // bubbles: during the dive, one breath every ~1.15 s; bubble size grows with depth (Boyle's law, gentle)
      if (s.state === 'dive' && !still) {
        const per = 1.15, ph0 = hash(v.id + 77) * per, k = Math.floor((t - ph0) / per), a = t - ph0 - k * per;
        for (let b = 0; b < 3; b++) {
          const ab = a - b * .08; if (ab < 0 || ab > .9) continue;
          const r = .035 * (1 + v.depth / 40) * (1 - b * .2) * (1 - ss(seg(ab, .7, .9)));
          tmpP.set(0, .95 + ab * 1.2, -.48).applyMatrix4(M); tmpP.x += Math.sin(ab * 9 + b * 2 + k) * .05;
          bub.setMatrixAt(bub.count, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(r))); bub.setColorAt(bub.count++, cFluff);
        }
      }
    }
    // fish
    for (const F of FISH) {
      const f = fishAt(F, t); if (!f || f.sc <= .01) continue;
      const yaw = Math.atan2(Math.cos(F.hd) * .5, Math.sin(F.hd));
      const M = new THREE.Matrix4().compose(V(f.x, .22, f.z), tmpQ.setFromEuler(new THREE.Euler(0, yaw + f.wig * .15, 0)), tmpS.set(.09, .1, .2).multiplyScalar(f.sc));
      fishBody.setMatrixAt(fishBody.count, M); fishBody.setColorAt(fishBody.count++, cMint);
      const T = new THREE.Matrix4().compose(V(0, 0, -1.25), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), V(.7, .6, .55));
      fishTail.setMatrixAt(fishTail.count, new THREE.Matrix4().multiplyMatrices(M, T)); fishTail.setColorAt(fishTail.count++, cMint);
    }
    crowd.done();
    for (const im of [tanks, valve, bub, fishBody, fishTail]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    post.composer.render();
    overlay(t, g, TX);
  }

  // ———— 2D overlay: type in clean margins, tags beside the followed divers ————
  function text(g, s, x, y, font, a, align = 'left', col = PALETTE.ink, track = 0) { if (a <= .01) return; g.save(); g.globalAlpha *= a; g.font = font; g.fillStyle = col; g.textAlign = align; if (track) g.letterSpacing = track + 'px'; g.fillText(s, x, y); g.restore(); }
  function plate(g, x, y, w, h, a) { if (a <= .01) return; g.save(); g.globalAlpha *= a * .9; const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(239,232,220,.95)'); gr.addColorStop(.8, 'rgba(239,232,220,.85)'); gr.addColorStop(1, 'rgba(239,232,220,0)'); g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill(); g.restore(); }
  function tag(g, v, t, a, TX) {
    if (a <= .01) return;
    const s = diver(v, t), [x, y] = project(s.x, .95, s.z);
    const bx = x + 46, by = y - 70;
    const frac = clamp((s.bar - GAS.reserve) / (GAS.fill - GAS.reserve), 0, 1);
    text(g, `${Math.round(v.depth)} m`, bx, by, '600 44px Fredoka', a);
    text(g, s.state === 'back' || s.state === 'out' ? 'TURNING BACK' : 'AIR', bx + 2, by + 26, '600 15px Inter', a * .75, 'left', PALETTE.ink, 2);
    g.save(); g.globalAlpha *= a; g.fillStyle = 'rgba(38,42,59,.12)'; g.beginPath(); g.roundRect(bx, by + 36, 150, 12, 6); g.fill();
    g.fillStyle = frac > 0 ? PALETTE.mint : PALETTE.spent; g.beginPath(); g.roundRect(bx, by + 36, Math.max(12, 150 * (frac || 1)), 12, 6); if (frac <= 0) g.fillStyle = PALETTE.spent; g.fill(); g.restore();
    text(g, `${Math.round(s.bar)} bar`, bx + 160, by + 47, '500 18px Inter', a * .75);
    TX.push({ id: 'tag' + v.id, text: `${Math.round(v.depth)} m AIR`, x0: bx, y0: by - 40, x1: bx + 230, y1: by + 50, pass: true });
  }
  function overlay(t, g, TX) {
    // Act II header (left margin plate)
    { const a = ss(seg(t, 14.4, 15.0)) * (1 - ss(seg(t, 20.4, 20.9)));
      plate(g, 40, 60, 560, 150, a);
      text(g, 'INSIDE THE SLIVER', 70, 112, '600 16px Inter', a * .75, 'left', PALETTE.ink, 2);
      text(g, 'Cichlids of Lake Tanganyika', 70, 160, '600 40px Fredoka', a);
      if (a > 0) TX.push({ id: 'h2', text: 'INSIDE THE SLIVER Cichlids of Lake Tanganyika', x0: 70, y0: 90, x1: 600, y1: 170 }); }
    // the question, on the hero close-up
    { const a = ss(seg(t, 23.3, 23.8)) * (1 - ss(seg(t, CUE.cast0 + .2, CUE.cast0 + .7)));
      text(g, 'How deep?', 120, 210, '600 120px Fredoka', a);
      if (a > 0) TX.push({ id: 'q', text: 'How deep?', x0: 120, y0: 110, x1: 680, y1: 230 }); }
    // the rule (during the wide)
    { const a = ss(seg(t, CUE.cast1, CUE.cast1 + .5)) * (1 - ss(seg(t, 31.0, 31.5)));
      plate(g, 40, 54, 760, 196, a);
      text(g, '40 DIVERS · ONE TANK EACH', 70, 102, '600 16px Inter', a * .75, 'left', PALETTE.ink, 2);
      text(g, 'Air used ∝ 1 + depth/10', 70, 156, '600 46px Fredoka', a);
      text(g, '12 L at 200 bar · turn back at 50 bar · 20 L/min at the surface', 70, 200, '500 22px Inter', a * .75);
      if (a > 0) TX.push({ id: 'rule', text: '40 DIVERS · ONE TANK EACH Air used ∝ 1 + depth/10', x0: 70, y0: 80, x1: 700, y1: 170 }, { id: 'rule2', text: '12 L at 200 bar · turn back at 50 bar · 20 L/min at the surface', x0: 70, y0: 180, x1: 800, y1: 206 }); }
    // sim clock, top right (one big number per frame: the dive time)
    { const a = ss(seg(t, CUE.run0, CUE.run0 + .4)) * (1 - ss(seg(t, CUE.chart0, CUE.chart0 + .5)));
      const m = Math.floor(simT(t));
      plate(g, W - 380, 50, 340, 150, a * .9);
      text(g, 'DIVE TIME', W - 350, 96, '600 15px Inter', a * .75, 'left', PALETTE.ink, 2);
      text(g, `${m} min`, W - 350, 168, '600 72px Fredoka', a);
      if (a > 0) TX.push({ id: 'clock', text: 'DIVE TIME', x0: W - 350, y0: 80, x1: W - 100, y1: 170, pass: true }); }
    // tags on the two followed divers
    tag(g, DEEP, t, ss(seg(t, 32.6, 33.2)) * (1 - ss(seg(t, CUE.focus0, CUE.focus0 + .4))), TX);
    tag(g, SHAL, t, ss(seg(t, CUE.focus0 + .5, CUE.focus1)) * (1 - ss(seg(t, CUE.chart0 + .2, CUE.chart0 + .6))), TX);
    // the result
    { const a = ss(seg(t, CUE.walk1 - .6, CUE.walk1)) ;
      plate(g, 40, 44, 820, 190, a);
      text(g, 'MINUTES OF AIR, BY DEPTH', 70, 92, '600 16px Inter', a * .75, 'left', PALETTE.ink, 2);
      text(g, '60 min → 18 min', 70, 172, '600 84px Fredoka', a);
      g.save(); g.globalAlpha *= a; g.fillStyle = PALETTE.mint; g.fillRect(72, 190, 440 * ss(seg(t, CUE.walk1, CUE.walk1 + .6)), 6); g.restore();
      text(g, 'at 5 m              at 40 m', 76, 222, '500 22px Inter', a * .75);
      if (a > 0) TX.push({ id: 'res', text: 'MINUTES OF AIR, BY DEPTH 60 min → 18 min at 5 m at 40 m', x0: 70, y0: 70, x1: 820, y1: 228 }); }
    // ending line + small print
    { const a = ss(seg(t, CUE.still - .2, CUE.still + .4));
      text(g, 'Stay in the sliver.', W - 80, H - 150, '600 64px Fredoka', a, 'right');
      text(g, 'Model: air only. Nitrogen limits make deep dives shorter still.', W - 80, H - 100, '500 21px Inter', a * .7, 'right');
      if (a > 0) TX.push({ id: 'end', text: 'Stay in the sliver.', x0: W - 700, y0: H - 210, x1: W - 80, y1: H - 140 }, { id: 'end2', text: 'Model: air only. Nitrogen limits make deep dives shorter still.', x0: W - 720, y0: H - 122, x1: W - 80, y1: H - 94 }); }
  }
  return { render, EV };
}
