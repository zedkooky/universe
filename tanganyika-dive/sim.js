// The dive simulation. Deterministic (seed 7). One Pip = one diver.
// Gas model (FACTS.md): 12 L cylinder filled to 200 bar, turn back at 50 bar reserve,
// surface air consumption 20 L/min, consumption at depth d (m) = 20 × (1 + d/10) L/min (Boyle's law, fresh water ≈ 10 m per bar).
// Left out, and said so on screen: descent and ascent gas, safety stop, nitrogen (no-decompression) limits.
export const GAS = { tankL: 12, fill: 200, reserve: 50, sac: 20 };
export const barPerMin = d => GAS.sac * (1 + d / 10) / GAS.tankL;
export const minutesAt = d => (GAS.fill - GAS.reserve) / barPerMin(d);

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// board geometry: x = depth axis (shore at X0, 1 m = XS units), z = along the shore
export const B = { X0: -11.5, XS: .56, Z0: -8.6, Z1: 8.6 };
export const xOfDepth = d => B.X0 + d * B.XS;

export function runDiveSim({ n = 40, seed = 7, dt = .05, tEnd = 64 } = {}) {
  const rnd = mulberry(seed);
  // depths 5 … 40 m, evenly spread, a little jitter; z positions shuffled so colours mix along the shore
  const divers = [];
  const zs = Array.from({ length: n }, (_, i) => B.Z0 + .4 + (B.Z1 - B.Z0 - .8) * (i + .5) / n);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [zs[i], zs[j]] = [zs[j], zs[i]]; }
  for (let i = 0; i < n; i++) {
    const d = Math.min(40, Math.max(5, 5 + 35 * i / (n - 1) + (i > 0 && i < n - 1 ? (rnd() - .5) * .8 : 0)));
    divers.push({ id: i, depth: +d.toFixed(2), z0: zs[i], heading: rnd() * Math.PI * 2 });
  }
  const NS = Math.round(tEnd / dt) + 1;
  for (const v of divers) {
    v.x = new Float32Array(NS); v.z = new Float32Array(NS); v.bar = new Float32Array(NS);
    let x = xOfDepth(v.depth), z = v.z0, h = v.heading, bar = GAS.fill, turned = -1;
    const r = mulberry(seed * 1000 + v.id);
    for (let k = 0; k < NS; k++) {
      const t = k * dt;
      if (turned < 0) {
        // explore along the contour: a slow wander, kept within ±0.7 m of the chosen depth and inside the board
        h += (r() - .5) * .5;
        const sp = .14;                          // board units per sim minute
        x += Math.cos(h) * sp * dt * .35; z += Math.sin(h) * sp * dt;
        const xc = xOfDepth(v.depth);
        if (Math.abs(x - xc) > .7 * B.XS) { x = xc + Math.sign(x - xc) * .7 * B.XS; h = Math.PI - h; }
        if (z < B.Z0 || z > B.Z1) { z = Math.max(B.Z0, Math.min(B.Z1, z)); h = -h; }
        bar -= barPerMin(v.depth) * dt;
        if (bar <= GAS.reserve) { bar = GAS.reserve; turned = t; }
      }
      v.x[k] = x; v.z[k] = z; v.bar[k] = bar;
    }
    v.turn = turned < 0 ? minutesAt(v.depth) : turned;   // sim minute the diver turns back at reserve
  }
  return { divers, dt, NS, tEnd };
}
