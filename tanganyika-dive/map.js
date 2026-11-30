// Act I · the 3D map. Real terrain (AWS Terrain Tiles, relief ×3) and real imagery (Sentinel-2 cloudless 2016, EOX, CC BY 4.0),
// shading and low-sun shadows baked by tools/prep_map.py. The lake is shaded by distance from shore (the tiles carry no lake bathymetry).
// The cross-section wall is schematic (labelled) with the real maximum depth 1,471 m and the oxygen limit ~100 m (FACTS.md).
import * as THREE from 'three';
import { CUE } from './timeline.js';

const W = 1920, H = 1080;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ss = u => u * u * (3 - 2 * u);
const eio = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
const L = (a, b, u) => a + (b - a) * u;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const MAPC = { amber: '#FFA63D', amberCore: '#FFC36B', bound: '#D9E6EE', measure: '#F6EEE0', landInk: '#2B2119', seaType: '#BCDBE6', deep: '#0E2230', shallow: '#1F5A5C', rock: '#6B5A48', haze: '#C9D3D8' };
const SEC_EX = 12;          // cross-section depth exaggeration
const DEPTH_MAX = 1.471;    // km (FACTS.md)
const OXY = .100;           // km, oxygen limit in the northern basin (FACTS.md)

export async function buildMap(canvas) {
  const meta = await (await fetch('assets/map/meta.json')).json();
  const hb = new Float32Array(await (await fetch('assets/map/height.bin')).arrayBuffer());
  const GW = meta.gw, GH = meta.gh, CK = meta.cell_km;
  const lakeImg = await new Promise(r => { const im = new Image(); im.onload = () => r(im); im.src = 'assets/map/lake.png'; });
  const lc = document.createElement('canvas'); lc.width = GW; lc.height = GH; const lg = lc.getContext('2d'); lg.drawImage(lakeImg, 0, 0);
  const lake = lg.getImageData(0, 0, GW, GH).data;
  const isLake = (i, j) => lake[(j * GW + i) * 4] > 127;
  const wx = i => (i - GW / 2) * CK, wz = j => (j - GH / 2) * CK;
  const hAt = (x, z) => { const i = clamp(Math.round(x / CK + GW / 2), 0, GW - 1), j = clamp(Math.round(z / CK + GH / 2), 0, GH - 1); return hb[j * GW + i]; };

  // the lake's centre line, row by row (real geometry) → the measured line
  const cl = [];
  for (let j = 0; j < GH; j++) { let s = 0, n = 0; for (let i = 0; i < GW; i++) if (isLake(i, j)) { s += i; n++; } if (n > 2) cl.push([s / n, j]); }
  const sm = cl.map((p, k) => { let sx = 0, n = 0; for (let q = Math.max(0, k - 9); q <= Math.min(cl.length - 1, k + 9); q++) { sx += cl[q][0]; n++; } return V(wx(sx / n), .25, wz(p[1])); });
  const line = sm.filter((_, k) => k % 3 === 0 || k === sm.length - 1);
  const cum = [0]; for (let k = 1; k < line.length; k++) cum.push(cum[k - 1] + line[k].distanceTo(line[k - 1]));
  window.MAPINFO = { lineKm: cum[cum.length - 1].toFixed(0) };

  // cut row: latitude 5.0° S (northern basin)
  const yMerc = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 256;
  const CUTROW = Math.round(((yMerc(-5.0) - 130) * 256) / 2);
  const cutZ = wz(CUTROW);
  let li0 = GW, li1 = 0; for (let i = 0; i < GW; i++) if (isLake(i, CUTROW)) { li0 = Math.min(li0, i); li1 = Math.max(li1, i); }
  const lakeX0 = wx(li0), lakeX1 = wx(li1 + 1), lakeXC = (lakeX0 + lakeX1) / 2;

  // ———— renderer / scene ————
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const skyC = document.createElement('canvas'); skyC.width = 4; skyC.height = 256; { const g = skyC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#7E97A8'); gr.addColorStop(.55, '#C9D3D8'); gr.addColorStop(1, '#E4DDCF'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); }
  const skyT = new THREE.CanvasTexture(skyC); skyT.colorSpace = THREE.SRGBColorSpace; scene.background = skyT;
  scene.fog = new THREE.Fog(MAPC.haze, 600, 1400);
  const camera = new THREE.PerspectiveCamera(34, W / H, .5, 4000);

  // terrain
  const geo = new THREE.PlaneGeometry(GW * CK, GH * CK, GW - 1, GH - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, hb[k]);
  geo.computeVertexNormals();
  const tex = await new THREE.TextureLoader().loadAsync('assets/map/albedo.jpg');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const uni = { cutZ: { value: cutZ }, sweepX: { value: -1e4 }, edge: { value: V(GW * CK / 2, 0, GH * CK / 2) } };
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float cutZ, sweepX; uniform vec3 edge;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (vW.z > cutZ && vW.x < sweepX) discard;
        vec2 e = edge.xz - abs(vW.xz); float ef = smoothstep(0., 140., min(e.x, e.y));
        diffuseColor.rgb = mix(vec3(0.0423, 0.0423, 0.0232), diffuseColor.rgb * 1.18, ef);`);
  };
  const terrain = new THREE.Mesh(geo, mat); scene.add(terrain);
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshBasicMaterial({ color: 0x3a3a2a })); gp.rotation.x = -Math.PI / 2; gp.position.y = -.6; scene.add(gp);

  // cross-section wall at the cut row: top follows the terrain, bottom at −20 units; the face is a canvas drawn in world units
  const WALL_BOT = -60, wallX0 = wx(0), wallX1 = wx(GW - 1);
  const WC = document.createElement('canvas'); WC.width = 4096; WC.height = 1024; const wg = WC.getContext('2d');
  const toU = x => (x - wallX0) / (wallX1 - wallX0) * WC.width, toV = y => (6 - y) / (6 - WALL_BOT) * WC.height;   // y in [WALL_BOT, 6]
  const depthAt = x => { const u = (x - lakeX0) / (lakeX1 - lakeX0); if (u <= 0 || u >= 1) return 0; return DEPTH_MAX * Math.pow(Math.sin(Math.PI * Math.pow(u, .85)), .55); };
  { // rock
    wg.fillStyle = '#5E4E3E'; wg.fillRect(0, 0, WC.width, WC.height);
    for (let k = 0; k < 220; k++) { const y = (k * 37.3) % WC.height, a = .05 + ((k * 13) % 7) * .012; wg.strokeStyle = `rgba(30,22,15,${a})`; wg.lineWidth = 1 + (k % 3); wg.beginPath(); for (let x = 0; x <= WC.width; x += 64) wg.lineTo(x, y + Math.sin(x * .004 + k) * 6); wg.stroke(); }
    // water body: amber oxygen band then dark anoxic water
    wg.beginPath(); wg.moveTo(toU(lakeX0), toV(0));
    for (let x = lakeX0; x <= lakeX1; x += .2) wg.lineTo(toU(x), toV(-depthAt(x) * SEC_EX));
    wg.lineTo(toU(lakeX1), toV(0)); wg.closePath();
    const gr = wg.createLinearGradient(0, toV(0), 0, toV(-DEPTH_MAX * SEC_EX)); gr.addColorStop(0, '#163A4C'); gr.addColorStop(1, '#070F16');
    wg.fillStyle = gr; wg.fill();
    wg.save(); wg.clip();
    // anoxic hatching
    wg.strokeStyle = 'rgba(160,190,210,.07)'; wg.lineWidth = 2; for (let x = -WC.height; x < WC.width; x += 26) { wg.beginPath(); wg.moveTo(x, toV(-OXY * SEC_EX)); wg.lineTo(x + WC.height, toV(-OXY * SEC_EX) + WC.height); wg.stroke(); }
    wg.restore();
    // sea-floor line
    wg.strokeStyle = '#E8C48A'; wg.lineWidth = 4; wg.beginPath(); for (let x = lakeX0; x <= lakeX1; x += .2) wg.lineTo(toU(x), toV(-depthAt(x) * SEC_EX)); wg.stroke();
    // faint contours every 250 m
    wg.strokeStyle = 'rgba(188,219,230,.16)'; wg.lineWidth = 1.5; wg.setLineDash([10, 10]);
    for (let d = .25; d < DEPTH_MAX; d += .25) { wg.beginPath(); wg.moveTo(toU(lakeX0), toV(-d * SEC_EX)); wg.lineTo(toU(lakeX1), toV(-d * SEC_EX)); wg.stroke(); }
    wg.setLineDash([]);
  }
  const WT = new THREE.CanvasTexture(WC); WT.colorSpace = THREE.SRGBColorSpace; WT.anisotropy = 8;
  const wgeo = new THREE.BufferGeometry(); { const vs = [], uv = [], idx = []; const N = GW;
    for (let i = 0; i < N; i++) { const x = wx(i), top = Math.max(0, hb[CUTROW * GW + i]); vs.push(x, top, cutZ + .02, x, WALL_BOT, cutZ + .02); const u = (x - wallX0) / (wallX1 - wallX0); uv.push(u, 1 - (6 - top) / (6 - WALL_BOT), u, 0); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    wgeo.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); wgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wgeo.setIndex(idx); }
  const wall = new THREE.Mesh(wgeo, new THREE.MeshBasicMaterial({ map: WT, side: THREE.DoubleSide, fog: false }));
  scene.add(wall);
  // the glowing oxygen band: an additive strip on the wall face, 0 → 100 m (×12)
  const bandGeo = new THREE.BufferGeometry(); { const vs = [], idx = []; let k = 0;
    for (let x = lakeX0; x <= lakeX1 + 1e-6; x += .25) { const d = Math.min(OXY, depthAt(x)) * SEC_EX; vs.push(x, 0, cutZ + .06, x, -d, cutZ + .06); if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } k++; }
    bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); bandGeo.setIndex(idx); }
  const bandMat = new THREE.MeshBasicMaterial({ color: MAPC.amber, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const band = new THREE.Mesh(bandGeo, bandMat); scene.add(band);
  // the measured line (676 km): a glowing ribbon along the centre line
  const ribGeo = new THREE.BufferGeometry(); const ribPos = new Float32Array(line.length * 6); ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
  { const idx = []; for (let k = 1; k < line.length; k++) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ribGeo.setIndex(idx); }
  const ribMat = new THREE.MeshBasicMaterial({ color: MAPC.amberCore, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const rib = new THREE.Mesh(ribGeo, ribMat); rib.frustumCulled = false; scene.add(rib);
  wall.visible = false;

  // ———— camera set-ups ————
  const north = line[Math.round(line.length * .08)];
  const form = (look, dir, dist, fov) => ({ look, dir: dir.clone().normalize(), dist, fov });
  const blend = (a, b, u) => { const q = new THREE.Quaternion().setFromUnitVectors(a.dir, b.dir); return { look: a.look.clone().lerp(b.look, u), dir: a.dir.clone().applyQuaternion(new THREE.Quaternion().slerp(q, u)), dist: Math.exp(L(Math.log(a.dist), Math.log(b.dist), u)), fov: L(a.fov, b.fov, u) }; };
  const midZ = (line[0].z + line[line.length - 1].z) / 2, midX = line.reduce((s, p) => s + p.x, 0) / line.length;
  const C0 = form(V(north.x + 4, 1.5, north.z + 18), V(-.55, .16, 1), 34, 36);
  const C1 = form(V(midX + 10, 0, midZ + 20), V(-.08, 1.25, .8), 860, 34);
  const C1b = form(V(midX + 10, 0, midZ + 15), V(-.06, 1.3, .76), 820, 34);
  const C2 = form(V(lakeXC, -6.5, cutZ), V(.04, .2, 1), 118, 32);
  const C2b = form(V(lakeXC + 2, -7, cutZ), V(-.06, .17, 1), 104, 32);
  const C3 = form(V(lakeXC + 1.5, -.6, cutZ), V(0, .02, 1), .9, 32);
  const camAt = t => {
    if (t < 5.6) return blend(C0, C1, eio(seg(t, .2, 5.6)));
    if (t < CUE.cut0) return blend(C1, C1b, seg(t, 5.6, CUE.cut0));
    if (t < CUE.cut0 + 2.6) return blend(C1b, C2, eio(seg(t, CUE.cut0, CUE.cut0 + 2.6)));
    if (t < CUE.push0) return blend(C2, C2b, ss(seg(t, CUE.cut0 + 2.6, CUE.push0)));
    return blend(C2b, C3, Math.pow(seg(t, CUE.push0, CUE.diss0 + .1), 1.6));
  };
  const proj = (p) => { const v = p.clone().project(camera); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, vis: v.z < 1 && v.z > -1 }; };

  function render(t) {
    const c = camAt(t);
    camera.fov = c.fov; camera.position.copy(c.look).addScaledVector(c.dir, c.dist); camera.lookAt(c.look); camera.updateProjectionMatrix();
    camera.near = Math.max(.05, c.dist * .02); camera.far = c.dist * 6 + 800; camera.updateProjectionMatrix();
    // cut sweep: west → east
    const cu = ss(seg(t, CUE.cut0 + .6, CUE.cut1 + .6));
    uni.sweepX.value = cu <= 0 ? -1e4 : L(wallX0 - 5, wallX1 + 5, cu);
    wall.visible = cu > 0; gp.visible = cu <= 0;
    bandMat.opacity = .9 * ss(seg(t, CUE.band, CUE.band + .8)) + .1 * ss(seg(t, CUE.push0, CUE.diss1));
    // measured ribbon: draw-on north → south, px-min width
    const mu = ss(seg(t, CUE.measure0, CUE.measure1)), head = mu * cum[cum.length - 1];
    const wpx = 3.2, fade = 1 - ss(seg(t, CUE.cut0 + .3, CUE.cut0 + 1.2));
    ribMat.opacity = fade;
    let tip = line[0];
    for (let k = 0; k < line.length; k++) {
      if (cum[k] <= head) tip = line[k];
      else if (k && cum[k - 1] <= head) tip = line[k - 1].clone().lerp(line[k], clamp((head - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), 0, 1));
      const P = tip;
      const w = Math.max(.5, camera.position.distanceTo(P) * Math.tan(camera.fov * Math.PI / 360) * 2 / H * wpx) / 2;
      ribPos.set([P.x - w, P.y, P.z, P.x + w, P.y, P.z], k * 6);
    }
    ribGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
    return { t, proj, cutZ, lakeX0, lakeX1, lakeXC, depthAt, SEC_EX, OXY, DEPTH_MAX, line, cum, head, north, camera };
  }
  return { render, info: { cutZ, lakeXC } };
}

// overlay for the map act (2D, positioned through the projection each frame)
export function drawMapOverlay(g, S, t, texts) {
  const { proj } = S;
  const font = (w, px) => `${w} ${px}px "Barlow Condensed"`;
  const txt = (s, x, y, f, col, a = 1, align = 'left', track = 0) => { if (a <= .01) return; g.save(); g.globalAlpha = a; g.font = f; g.fillStyle = col; g.textAlign = align; g.textBaseline = 'alphabetic'; if (track) g.letterSpacing = track + 'px'; g.fillText(s, x, y); g.restore(); };
  // title pin on the lake's north basin
  const ta = ss(seg(t, CUE.title, CUE.title + .5)) * (1 - ss(seg(t, CUE.cut0 - .2, CUE.cut0 + .5)));
  if (ta > 0) {
    const p = proj(S.line[Math.round(S.line.length * .55)].clone());
    const r = 8 + 30 * seg(t, CUE.title, CUE.title + .8);
    g.save(); g.globalAlpha = ta * (1 - seg(t, CUE.title, CUE.title + .8)); g.strokeStyle = MAPC.amberCore; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.restore();
    g.save(); g.globalAlpha = ta; g.fillStyle = MAPC.amberCore; g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fill();
    const lx = p.x + 260, ly = p.y - 150; g.strokeStyle = MAPC.measure; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x + 8, p.y - 5); g.lineTo(lx - 10, ly + 12); g.stroke(); g.restore();
    txt('LAKE TANGANYIKA', lx, ly, font(600, 62), '#FFF6E8', ta, 'left', 14);
    txt('A rift lake in East Africa', lx + 2, ly + 40, font(500, 28), MAPC.seaType, ta, 'left', 3);
    texts.push({ id: 'title', text: 'LAKE TANGANYIKA', x0: lx, y0: ly - 60, x1: lx + 640, y1: ly + 48 }, { id: 'sub', text: 'A rift lake in East Africa', x0: lx, y0: ly + 10, x1: lx + 360, y1: ly + 48 });
  }
  // the measured length beside the south end of the line
  const ma = ss(seg(t, CUE.measure1 - .2, CUE.measure1 + .3)) * (1 - ss(seg(t, CUE.cut0 + .2, CUE.cut0 + 1)));
  if (ma > 0) {
    const pS = proj(S.line[S.line.length - 1]), pN = proj(S.line[0]);
    for (const p of [pS, pN]) { g.save(); g.globalAlpha = ma; g.strokeStyle = MAPC.measure; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x - 12, p.y); g.lineTo(p.x + 12, p.y); g.stroke(); g.restore(); }
    const p = proj(S.line[Math.round(S.line.length * .78)]);
    txt('676', p.x + 150, p.y + 10, font(600, 92), MAPC.amberCore, ma);
    txt('km long', p.x + 154, p.y + 46, font(500, 30), MAPC.measure, ma, 'left', 2);
    texts.push({ id: 'len', text: '676 km long', x0: p.x + 150, y0: p.y - 70, x1: p.x + 340, y1: p.y + 50 });
  }
  // cross-section labels, like an engineering drawing
  const ca = ss(seg(t, CUE.cut1 + .2, CUE.cut1 + .9)) * (1 - ss(seg(t, CUE.push0 + .1, CUE.push0 + .7)));
  if (ca > 0) {
    txt('CROSS-SECTION · NORTHERN BASIN, 5° S', 120, 132, font(500, 26), MAPC.seaType, ca, 'left', 5);
    txt('Only the top is alive', 120, 196, font(600, 60), '#FFF6E8', ca);
    txt('Depth ×12 · relief ×3 · profile schematic', 120, 236, font(500, 24), MAPC.seaType, ca * .85, 'left', 2);
    texts.push({ id: 'xs', text: 'CROSS-SECTION · NORTHERN BASIN, 5° S Only the top is alive', x0: 120, y0: 100, x1: 900, y1: 210 }, { id: 'xs2', text: 'Depth ×12 · relief ×3 · profile schematic', x0: 120, y0: 214, x1: 640, y1: 244, pass: true });
    // sounding to the deepest point
    const sa = ss(seg(t, CUE.sound, CUE.sound + .9));
    let xd = S.lakeX0, dm = 0; for (let x = S.lakeX0; x < S.lakeX1; x += .2) { const d = S.depthAt(x); if (d > dm) { dm = d; xd = x; } }
    const top = proj(V(xd, 0, S.cutZ)), bot = proj(V(xd, -dm * S.SEC_EX, S.cutZ));
    if (sa > 0) {
      g.save(); g.globalAlpha = ca; g.strokeStyle = MAPC.measure; g.lineWidth = 2; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(top.x, top.y); g.lineTo(top.x, L(top.y, bot.y, sa)); g.stroke(); g.setLineDash([]);
      if (sa > .98) { g.beginPath(); g.moveTo(bot.x - 14, bot.y); g.lineTo(bot.x + 14, bot.y); g.stroke(); }
      g.restore();
      const la = ca * ss(seg(t, CUE.sound + .8, CUE.sound + 1.2));
      txt('1,471 m', bot.x + 26, bot.y - 4, font(600, 70), '#FFF6E8', la);
      txt('deepest point · no oxygen, no fish', bot.x + 28, bot.y + 30, font(500, 26), MAPC.seaType, la, 'left', 2);
      if (la > 0) texts.push({ id: 'deep', text: '1,471 m deepest point · no oxygen, no fish', x0: bot.x + 26, y0: bot.y - 64, x1: bot.x + 420, y1: bot.y + 36 });
    }
    // the oxygen band label
    const ba = ca * ss(seg(t, CUE.band + .3, CUE.band + .9));
    const pb = proj(V(S.lakeX0 + 6, -S.OXY * S.SEC_EX * .5, S.cutZ));
    if (ba > 0) {
      const lx = pb.x - 60, ly = pb.y + 110;
      g.save(); g.globalAlpha = ba; g.strokeStyle = MAPC.amberCore; g.lineWidth = 1.5; g.beginPath(); g.moveTo(pb.x, pb.y + 4); g.lineTo(lx + 40, ly - 32); g.stroke(); g.restore();
      txt('OXYGEN · TOP ~100 m', lx, ly, font(600, 34), MAPC.amberCore, ba, 'left', 3);
      texts.push({ id: 'oxy', text: 'OXYGEN · TOP ~100 m', x0: lx, y0: ly - 34, x1: lx + 330, y1: ly + 6 });
    }
  }
  // sources, one small line for the whole act
  const sa2 = 1 - ss(seg(t, CUE.diss0 - .4, CUE.diss0));
  txt('Terrain: AWS Terrain Tiles (SRTM, GMTED) · Imagery: Sentinel-2 cloudless 2016 by EOX (CC BY 4.0) · relief ×3', W - 40, H - 30, font(500, 17), '#F2ECE2', sa2 * .8, 'right', 1);
  texts.push({ id: 'src', text: 'sources', x0: 1100, y0: H - 50, x1: W - 40, y1: H - 26, pass: true });
}
