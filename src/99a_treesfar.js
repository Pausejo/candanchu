// ---------------------------------------------------------------- the forest beyond: the same trees, from where 14_trees.js leaves off to kilometres away
// 14_trees.js picks every tree anew each frame, which carries it to 460 m. Past that nothing about a tree changes from one frame to the next, so
// here the trees are worked out once, a plot of ground at a time, and left on the graphics card: a frame only says which plots to draw.
//  - a tree is one flat picture (two triangles), the nearest of the same twelve photographs. Haze, cloud shadow, the colour of its needles are worked
//    out once for the tree and not for each of its pixels, and there is no look at the shadow map;
//  - the farther a plot, the fewer of its trees are drawn, each a little wider for the ones left out, so the wood keeps its weight. A plot's trees
//    lie in the buffer in a random order of their own (`rank`), so "a third of them" is simply the first third, and as one comes nearer the rest
//    grow in between, each at its own distance: no tree ever pops, and no plot changes all at once;
//  - a plot is only worked out as finely as its distance asks for, a slice of it in each frame's spare time, the near ones first; one that lies behind
//    a hill is not drawn; and where the view takes in more wood than the level allows (`trees`, from the air), all of it thins a little sooner.
// How far it goes is the Quality level's say (`wood`). (Not in the iOS and visionOS players: their shaders are translated by hand.)
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const { hypot, min, max, floor, ceil, sqrt, pow } = Math;
  const N = 64, SIZE = N * TREE_CELL, STEPS = [1, 0.5, 0.25, 0.125, 0.0625], ROWS = 4, KEEP = 1200, FS = 8;
  const W = Trees.wood = { on: true, plots: new Map(), drawn: 0, trees: 0, work: 0, get far() { return Quality.L.wood || 0; } };
  const D0 = 1000, POW = 1.25, SLACK = 1.18;          // (as many as there are up to D0; the same two numbers in the shader)
  let full = D0;                                    // (how far out they all stand, just now: D0, or less where there would be too many)
  const share = (d, f = full) => d <= f ? 1 : pow(f / d, POW);
  let gfx = null, pipe = null, ready = false, job = null, list = [], tmp = new Float64Array(16);

  const VS = `fn vert(a: VIn) -> VOut { var v: VOut;
    let cx: f32 = f32(a.vid & 1u); let cy: f32 = f32(a.vid >> 1u);
    let p: vec3f = a.i0.xyz + M.off.xyz; let dv: vec3f = U.camPos.xyz - p; let dh0: f32 = max(length(dv.xz), 1.0); let dh: vec2f = dv.xz / dh0; let dist: f32 = length(dv);
    // how many of the trees stand at this distance; this one grows in as its turn comes, and is the wider the more are left out
    let fr: f32 = min(1.0, pow(M.q.x / max(dist, M.q.x), ${POW.toFixed(2)}));
    let grow: f32 = (1.0 - smoothstep(fr, fr * ${SLACK.toFixed(2)}, a.i1.y)) * smoothstep(M.r.x - 60.0, M.r.x, dh0) * (1.0 - smoothstep(M.r.y * 0.86, M.r.y, dist)) * M.off.w;
    let big: f32 = min(1.5, pow(fr, -0.26)); let wide: f32 = min(1.22, pow(fr, -0.24)); let s: f32 = a.i0.w * grow * big;
    let kd: f32 = floor(a.i1.x); let turn: f32 = (a.i1.x - kd) * ${(Trees.NK * 1.001).toFixed(4)};
    let k: f32 = floor(atan2(dh.x, dh.y) / ${(TAU / Trees.NK).toFixed(6)} - turn + ${(2 * Trees.NK).toFixed(1)} + 0.5);
    let rt: vec3f = vec3f(dh.y, 0.0, -dh.x);
    // (seen from above, a card standing upright would thin to a line: it leans back toward the lens, by the half)
    let up: vec3f = normalize(mix(vec3f(0.0, 1.0, 0.0), U.camUp.xyz, 0.65 * smoothstep(0.15, 0.8, dv.y / dist)));
    let vv: f32 = mix(${Trees.card.V0.toFixed(2)}, ${Trees.card.V1.toFixed(2)}, cy);
    let wp: vec3f = p + rt * ((cx * 2.0 - 1.0) * a.i1.z * s * wide) + up * (vv * s) - vec3f(0.0, 0.0008 * dist, 0.0);
    v.uv = vec2f(cx, 1.0 - cy);
    v.vw = vec4f(k - ${Trees.NK}.0 * floor(k / ${Trees.NK}.0), kd, clamp(log2(${(Trees.tileH / (Trees.card.V1 - Trees.card.V0)).toFixed(3)} / max(s, 0.01) * dist * 2.0 * U.camRight.w / U.res.y), 0.0, 5.0), snowLine(fract(a.i1.w) * 1.2) / 0.16);
    // the same light as treeLight gives, taken apart: what belongs to the tree here, what belongs to the pixel below
    let m: vec3f = p + vec3f(0.0, 4.0 * s, 0.0); let V: vec3f = normalize(U.camPos.xyz - m); let L: vec3f = U.sunDir.xyz; let seed: f32 = floor(a.i1.w) / 255.0;
    var tn: vec3f = vec3f(1.0); var tb: vec3f = vec3f(1.0); if (M.r.w > 0.5) { tn = needleTint(seed, kd); tb = barkTint(seed, kd); }
    v.alb = vec4f(mix(vec3f(0.015, 0.030, 0.022), vec3f(0.036, 0.054, 0.027), 0.4) * tn, tb.x);
    let fog: vec3f = applyFog(vec3f(0.0), m); v.fog = vec4f(fog, 1.0 - fogAmount(m));
    let bk: f32 = saturate(dot(-V, L)); v.lt = vec4f(cloudShade(m), bk * bk, 0.65 * smoothstep(1000.0, 2600.0, dist), dot(V, L));
    // the sun in the card's own frame (across, up, toward the lens): the photographs keep their normals in that frame
    v.sun = vec4f(dot(L, rt), L.y, dot(L.xz, dh), 0.0);
    v.clip = U.viewProj * vec4f(wp, 1.0); if (grow < 0.02) { v.clip = vec4f(0.0, 0.0, -2.0, 1.0); } return v; }`;
  const FRAG = `fn frag(v: VOut) -> FOut { var o: FOut;
    let uv: vec2f = vec2f((v.vw.x + v.uv.x) / ${Trees.NK}.0, (v.vw.y + v.uv.y) / ${Trees.NV}.0);
    let a: vec4f = texLod(tA, uv, v.vw.z); if (a.a < 0.60) { discard; }
    let b: vec4f = texLod(tB, uv, v.vw.z); let n: vec2f = a.xy * 2.0 - 1.0; let nz: f32 = sqrt(max(1.0 - dot(n, n), 0.0));
    // (a tree a few pixels high is its own average, or the far slopes would sparkle as the lens moves)
    let snow: f32 = mix(b.x * smoothstep(v.vw.w - 0.08, v.vw.w + 0.08, b.z + 0.08), 0.42, v.lt.z);
    // the crown's own shade, and the wood toward the sun that shades all but the tops (as 14_trees.js has it beyond the sun's map)
    let hq: f32 = 1.0 - v.uv.y; let rs: f32 = (v.uv.x * 2.0 - 1.0) * v.sun.x + 0.5 * v.sun.z;
    let own: f32 = max(smoothstep(mix(-0.45, -0.8, hq * hq), 0.25, rs / (1.1 - 0.8 * hq)), smoothstep(0.55, 0.95, n.y) * (0.25 + 0.45 * hq) * saturate(U.sunDir.y * 4.0 + 0.1));
    let sh: f32 = own * mix(1.0, smoothstep(0.12, 0.55, b.y), 0.6) * exp(-M.r.z * (1.0 - hq) * sqrt(1.0 - hq)) * v.lt.x;
    let ndl: f32 = dot(vec3f(n, nz), v.sun.xyz); let e: f32 = 1.0 - nz; let rim: f32 = e * e * sqrt(e) * v.lt.y;
    let up: vec3f = vec3f(n.y); let sun: vec3f = U.sunCol.rgb; let tw: vec3f = U.twi.rgb * 0.5;
    let cs: vec3f = vec3f(0.93, 0.955, 0.985) * (sun * saturate((ndl + 0.30) / 1.30) * sh + (U.ambSky.rgb * (1.0 + 0.9 * up) + U.ambGnd.rgb * (0.34 - 0.28 * up) + tw) * b.y)
      + sun * vec3f(1.0, 0.93, 0.85) * (rim * (0.25 + 0.75 * sh) * 0.9 + 0.10 * sh * saturate(0.2 - ndl));
    let alb: vec3f = mix(v.alb.rgb, vec3f(0.060, 0.047, 0.040) * v.alb.w, b.w); let thin: f32 = (1.0 - b.x) * (1.0 - b.w);
    let cn: vec3f = alb * (sun * (saturate((ndl + 0.45) / 1.45) * sh + rim * 2.5 * sh * (1.0 - b.w)) + (U.ambSky.rgb * (0.9 + 0.7 * up) + U.ambGnd.rgb * (0.42 - 0.34 * up) + tw) * b.y)
      + v.alb.rgb * 1.7 * sun * (thin * sh * saturate(-ndl) * (0.35 + 0.65 * v.lt.y));
    o.color = vec4f(mix(cn, cs, snow) * v.fog.w + v.fog.rgb, 1.0); return o; }`;

  async function build() {
    gfx = App.gfx;
    const p = gfx.pipeline({ name: 'treeFar', lib: [SL.common, SL.hash, SL.fog, SL.shadow, SL.tonemap, TREE_SURF_SSL], buffers: [{ instanced: true, attrs: [['i0', 'vec4f'], ['i1', 'vec4f']] }], topology: 'strip', cull: 'none',
      varyings: { uv: 'vec2f', vw: 'vec4f', alb: 'vec4f', fog: 'vec4f', lt: 'vec4f', sun: 'vec4f' }, uniforms: { off: 'vec4f', r: 'vec4f', q: 'vec4f' }, textures: { tA: '2d', tB: '2d', tShadow: 'shadow', tSky: '2d' }, vs: VS, fs: FRAG });
    if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p);
    // (after the snow and before the clouds: what stands behind a hill is thrown out by its depth before it is ever lit)
    pipe = p; Render.passes.transparent.unshift(draw); ready = true;
  }

  // ---- the plots
  const drop = p => { if (p.buf && gfx.destroyBuffer) gfx.destroyBuffer(p.buf); p.buf = null; };
  W.clear = () => { for (const p of W.plots.values()) drop(p); W.plots.clear(); job = null; list.length = 0; order = []; };
  const rank = (i, j) => hash2(i * 3 + 1, j * 3 + 2);
  // a few rows of a plot at a time. `part`: only the trees whose turn comes before it are looked for at all
  function dig(until) {
    while (performance.now() < until) {
      if (!job) { const p = list.shift(); if (!p) return; if (p.part >= p.want) continue; job = { p, part: p.want, j: 0, t: [] }; }
      const { p, part, t } = job, i0 = p.i * N, j0 = p.j * N, end = min(N, job.j + ROWS);
      for (; job.j < end; job.j++) for (let i = 0; i < N; i++) {
        const r = rank(i0 + i, j0 + job.j); if (r >= part) continue; const c = Course.treeInCell(i0 + i, j0 + job.j); if (!c.ok) continue;
        const { x, z, h, rot, variant, seed } = c; Trees.describe(tmp, 0, x, z, h, rot, variant, (seed & 0xffff) / 65536, -1);
        const kd = tmp[6], turn = ((Math.atan2(tmp[5], tmp[4]) / TAU) % 1 + 1) % 1, s = tmp[3] / 10;
        t.push([r, tmp[0] - p.x, tmp[1] - 0.10 * s, tmp[2] - p.z, s, kd + turn * 0.998, r, tmp[10] * Trees.HWV[kd], floor(clamp(tmp[7], 0, 1) * 255) + clamp(tmp[11] / 1.2, 0, 0.998)]);
      }
      if (job.j < N) continue;
      t.sort((a, b) => a[0] - b[0]); const A = new Float32Array(t.length * FS); t.forEach((q, i) => { for (let k = 0; k < FS; k++) A[i * FS + k] = q[k + 1]; });
      const first = !p.part; drop(p); p.n = t.length; p.part = part; p.ranks = new Float32Array(t.map(q => q[0])); p.shade = 8.5 * min(0.6, t.length / part / (N * N)); if (p.n) p.buf = gfx.buffer(A, 'vertex'); if (first) p.age = 0; job = null;
    }
  }
  const near = (p, x, z) => hypot(max(p.x - x, 0, x - p.x - SIZE), max(p.z - z, 0, z - p.z - SIZE));
  let tick = 0, cx = 1e9, cz = 1e9, cf = 0, seen = null, order = [];          // (order: the plots in reach, the nearest first, which is how they are drawn: what they hide is not lit)
  // which plots there should be round the lens, and how finely each: gone over when the lens has moved a little, the nearest first
  function plan(x, z) {
    const far = W.far, n = ceil(far / SIZE), ci = floor(x / SIZE), cj = floor(z / SIZE); list = []; tick++;
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
      const key = i * 65536 + j; let p = W.plots.get(key); const q = p || { i, j, x: i * SIZE, z: j * SIZE, part: 0, want: 0, n: 0, buf: null, ranks: null, age: 1, shade: 0 }, d = near(q, x, z); if (d > far) continue;
      if (!p) { W.plots.set(key, p = q); }
      const need = min(1, share(max(0, d - 60), D0) * SLACK); let k = 0; while (k < STEPS.length - 1 && STEPS[k + 1] >= need) k++; p.want = STEPS[k]; p.t = tick; p.d = d; if (p.part < p.want && !(job && job.p === p && job.part >= p.want)) list.push(p);
    }
    list.sort((a, b) => a.d - b.d); order = [...W.plots.values()].filter(p => p.t === tick).sort((a, b) => a.d - b.d); cx = x; cz = z; cf = far;
    if (W.plots.size > KEEP) for (const [k, p] of W.plots) { if (p.t < tick - 2 && !(job && job.p === p)) { drop(p); W.plots.delete(k); } if (W.plots.size <= KEEP * 0.8) break; }
  }
  App.onTick.push((dt, drawn) => {
    if (!App.ready || !W.on || !Trees.isBaked()) return; if (!gfx) { build().catch(e => console.warn('wood', e)); return; } if (!ready || !drawn) return;
    const id = Course.seed + '|' + (Variants.val.tvar || '') + '|' + (Variants.val.rtree || ''); if (id !== seen) { seen = id; W.clear(); cx = 1e9; }
    const c = Render.cam.pos, t0 = performance.now(); if (hypot(c[0] - cx, c[2] - cz) > 40 || cf !== W.far) plan(c[0], c[2]);
    // (while nobody is skiing yet, or behind the veil of a change of place, there is time to spare)
    if (job || list.length) dig(t0 + (Game.mode === 'title' || App.swapping ? 7 : 2.2)); W.work = performance.now() - t0;
    for (const p of W.plots.values()) if (p.age < 1) p.age = min(1, p.age + dt / 1.2);
  });
  // is the whole of a plot behind the land? Its corners and its middle are looked at, at the height of the tree tops, along the way there; only a hill
  // that stands well over the line counts, so nothing is missing as it comes into sight. An eighth of the plots are asked each frame
  const TOP = 18, AT = [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]];
  function hidden(p, e) {
    if (!p.y) p.y = AT.map(([a, b]) => Course.height(p.x + a * SIZE, p.z + b * SIZE, 8) + TOP);
    return AT.every(([a, b], k) => {
      const dx = p.x + a * SIZE - e[0], dz = p.z + b * SIZE - e[2], dy = p.y[k] - e[1], d = hypot(dx, dz), n = min(28, ceil(d / 60));
      for (let i = 1; i < n; i++) { const t = i / n; if (d * (1 - t) < 40) break; if (Course.height(e[0] + dx * t, e[2] + dz * t, 8) > e[1] + dy * t + 5 + 0.004 * d) return true; } return false;
    });
  }
  let turn = 0;
  function draw(r) {
    W.drawn = W.trees = 0; if (!W.on || !ready || !Trees.enabled) return;
    const c = Render.cam, o = r.origin, tex = { tA: Trees.atlasA, tB: Trees.atlasB, tShadow: r.shadowTex, tSky: Sky.lut }, vary = Variants.val.tvar !== 'a' ? 1 : 0, far = W.far, R = Trees.far, fl = hypot(c.fwd[0], c.fwd[2]) || 1e-3, fx = c.fwd[0] / fl, fz = c.fwd[2] / fl;
    // (the wedge of the map the lens sees; looking steeply down or up it opens, and at the last is the whole circle)
    const th = Math.tan(c.fovY / 2), wide = hypot(th * (r.W / max(1, r.H)), 1) * 1.1, tip = Math.abs(c.fwd[1]) + th * fl, open = tip > 0.92 ? 1e9 : sqrt(wide * wide - 1) / max(0.15, fl - Math.abs(c.fwd[1]) * th) + 0.05, rad = SIZE * 0.71;
    turn = (turn + 1) & 7; let at = 0; W.hid = 0;
    for (const p of order) {
      at++; if (!p.n || !p.buf) continue; const mx = p.x + SIZE / 2 - c.pos[0], mz = p.z + SIZE / 2 - c.pos[2], md = hypot(mx, mz); if (md - rad > far || md + rad < R - 60) continue;
      if (open < 1e8) { const al = mx * fx + mz * fz, sd = Math.abs(mx * fz - mz * fx); if (al < -rad || sd > max(al, 0) * open + rad * 1.5) continue; }
      if (p.hid == null || (at & 7) === turn) p.hid = md > 500 && hidden(p, c.pos); if (p.hid) { W.hid++; continue; }
      const f = min(1, share(near(p, c.pos[0], c.pos[2])) * SLACK); let lo = 0, hi = p.n; if (f < p.part) while (lo < hi) { const m = lo + hi >> 1; if (p.ranks[m] < f) lo = m + 1; else hi = m; } else lo = p.n; if (!lo) continue;
      gfx.draw(pipe, { u: { off: [p.x - o[0], -o[1], p.z - o[2], p.age], r: [R, far, p.shade, vary], q: [full, 0, 0, 0] }, tex, vb: [p.buf], count: 4, instances: lo }); W.drawn++; W.trees += lo;
    }
    const cap = Quality.L.trees || 5e4; full = clamp(full * (1 + clamp(pow(cap / max(W.trees, 1), 0.6) - 1, -0.3, 0.3) * 0.12), 420, D0);
  }
})();
