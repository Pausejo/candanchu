// The orange nets along the runs of Candanchú: where the mountain falls away right beside the packed snow, a net stands between the two. Where the real
// ones stand is in no map, so these follow the slope: more than DROP of fall just past the edge, and nowhere where another run comes in, under a lift, or
// against a building. A skier who runs into one sinks into it and is stopped, not thrown. Only over the resort, and not in the iOS and visionOS players.
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const R = Resort, D = CandanchuData, O = CandanchuObra, G = Game, C = Course, { hypot, abs, min, max, floor, round, sqrt, exp, sign } = Math;
  const DROP = 0.62, SHEER = 0.75, TALL = 1.45, PANEL = 3, GIVE = 0.85;          // (DROP: 32 degrees over 25 m; SHEER: 37 over 10; a net's height and the way between its posts; how far it gives)
  const alt = (x, z) => R.altitude(x, z);

  // ---------------------------------------------------------------- where they stand
  const lines = R.nets = [];
  {
    const taken = new Map(), key = (x, z) => floor(x / 6) * 8192 + floor(z / 6), near = (x, z, own) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of taken.get(key(x + i * 6, z + j * 6)) || []) if (q[2] !== own && hypot(q[0] - x, q[1] - z) < 6) return true; return false; };
    const toLine = (x, z, p) => { let m = 1e9; for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], dx = p[i][0] - a, dz = p[i][1] - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1); m = min(m, hypot(x - a - dx * t, z - b - dz * t)); } return m; };
    const open = (x, z) => D.lifts.some(l => toLine(x, z, l[2]) < 8) || O.houses.some(h => hypot(h[3][0][0] - x, h[3][0][1] - z) < 90 && toLine(x, z, [...h[3], h[3][0]]) < 6);
    let own = 0;
    for (const [, type, path] of D.runs) if (type !== 'freeride') for (const side of [-1, 1]) {
      own++; const row = [];
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1], dx = path[i][0] - a, dz = path[i][1] - b, L = hypot(dx, dz) || 1, nx = -dz / L * side, nz = dx / L * side;
        for (let s = 0; s < L; s += 3) {
          const x = a + dx * s / L, z = b + dz * s / L; let e = 4; while (e < 32 && R.off(x + nx * e, z + nz * e) < 0) e += 1; if (e >= 32) { row.push(null); continue; }
          const px = x + nx * (e + 0.6), pz = z + nz * (e + 0.6), y = alt(px, pz), steep = (y - alt(px + nx * 25, pz + nz * 25)) / 25 > DROP || (y - alt(px + nx * 10, pz + nz * 10)) / 10 > SHEER;
          // (clear: nothing else is to pass here. Another run close by outside would be shut off)
          const clear = R.off(px + nx * 7, pz + nz * 7) > 4 && R.off(px + nx * 14, pz + nz * 14) > 6 && !open(px, pz) && !near(px, pz, own); row.push({ x: px, z: pz, nx, nz, steep, clear });
        }
      }
      // gaps of a few metres are closed, scraps are left out, and each net starts a little before it is needed
      const on = row.map(q => !!(q && q.steep && q.clear)), n = on.length;
      for (let i = 0; i < n; i++) if (on[i]) { let j = i + 1; while (j < n && !on[j] && j - i <= 6) j++; if (j < n && on[j] && j - i > 1) for (let k = i + 1; k < j; k++) on[k] = !!(row[k] && row[k].clear); }
      for (let i = 0; i < n;) {
        if (!on[i]) { i++; continue; } let j = i; while (j < n && on[j]) j++; const i0 = max(0, i - 2), j1 = min(n, j + 2); let q = row.slice(i0, j1).filter(p => p && p.clear); i = j; if (j - i0 < 8 || q.length < 8) continue;
        // (the edge, smoothed; then a post every three metres along it)
        for (let k = 0; k < 4; k++) q = q.map((p, m) => { const a = q[max(0, m - 1)], b = q[min(q.length - 1, m + 1)]; return m && m < q.length - 1 ? { ...p, x: (a.x + 2 * p.x + b.x) / 4, z: (a.z + 2 * p.z + b.z) / 4 } : p; });
        let posts = [[q[0].x, q[0].z]], last = q[0]; for (const p of q) { if (hypot(p.x - last.x, p.z - last.z) > 15) { if (posts.length > 4) lines.push(posts); posts = [[p.x, p.z]]; last = p; continue; } while (hypot(p.x - last.x, p.z - last.z) >= PANEL) { const d = hypot(p.x - last.x, p.z - last.z); last = { x: lerp(last.x, p.x, PANEL / d), z: lerp(last.z, p.z, PANEL / d) }; posts.push([last.x, last.z]); } }
        if (posts.length > 4) lines.push(posts);
        for (const p of q) { const k = key(p.x, p.z); if (!taken.has(k)) taken.set(k, []); taken.get(k).push([p.x, p.z, own]); }
      }
    }
  }

  // ---------------------------------------------------------------- a skier in the net
  const CELL = 14, grid = new Map();
  for (const l of lines) for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], L = hypot(c - a, d - b), s = { a, b, tx: (c - a) / L, tz: (d - b) / L, L }; s.nx = -s.tz; s.nz = s.tx; const k = floor((a + c) / 2 / CELL) * 8192 + floor((b + d) / 2 / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  const belly = { x: 0, y: 0, z: 0, nx: 1, nz: 0, amp: 0, to: 0 }; let held = 0, p0 = null;
  function nearest(x, z) {
    let best = null; const i = floor(x / CELL), j = floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const s of grid.get((i + a) * 8192 + j + b) || []) { const t = (x - s.a) * s.tx + (z - s.b) * s.tz; if (t < -0.4 || t > s.L + 0.4) continue; const d = (x - s.a) * s.nx + (z - s.b) * s.nz; if (!best || abs(d) < abs(best.d)) best = { s, d }; }
    return best;
  }
  const update = G.update, reset = G.reset;
  G.reset = function (s) { held = 0; p0 = null; return reset(s); };
  G.update = function (dt) {
    update(dt); belly.to = 0; const S = G.s, p = S.p, v = S.v;
    if (R.active && G.mode === 'run' && !R.flying && !(R.riding && R.riding()) && !App.swapping) {
      const q = nearest(p[0], p[2]), jump = p0 && hypot(p[0] - p0[0], p[2] - p0[1]) > 3;
      if (!q || abs(q.d) > 2.6 || jump || p[1] - C.height(p[0], p[2]) > TALL - 0.15) held = 0;
      else {
        // (which side the skier came from is kept for as long as the net has them, however far it gives)
        const { s } = q; if (!held) { const was = p0 ? (p0[0] - s.a) * s.nx + (p0[1] - s.b) * s.nz : q.d; held = sign(abs(was) > 0.01 ? was : q.d) || 1; }
        const out = -held, nx = s.nx * out, nz = s.nz * out, pen = 0.28 - q.d * held;          // (n: through the net, away from where they came; pen: how far in)
        if (pen > 0) {
          const vn = v[0] * nx + v[2] * nz; if (vn > 4 && !belly.hit) { G.events.push({ type: 'land', v: min(3, vn * 0.25), airT: 0 }); G.shake = max(G.shake, min(0.05, vn * 0.004)); } belly.hit = true;
          const k = vn > 0 ? vn * (1 - exp(-(8 + 26 * pen) * dt)) : 0, back = 26 * pen * dt; v[0] -= nx * (k + back); v[2] -= nz * (k + back);
          const drag = exp(-1.6 * dt); for (let i = 0; i < 3; i++) v[i] *= drag; if (G.look) { const w = G.look.slow, face = Math.sin(w.H || 0) * nx - Math.cos(w.H || 0) * nz; if (w.on && face * w.v > 0) w.v *= exp(-9 * abs(face) * dt); }
          if (pen > GIVE) { p[0] -= nx * (pen - GIVE); p[2] -= nz * (pen - GIVE); const left = v[0] * nx + v[2] * nz; if (left > 0) { v[0] -= nx * left; v[2] -= nz * left; } }
          belly.x = p[0]; belly.y = p[1] + 0.75; belly.z = p[2]; belly.nx = nx; belly.nz = nz; belly.to = min(pen, GIVE) + 0.22;
        } else belly.hit = false;
      }
      p0 = [p[0], p[2]];
    } else { held = 0; p0 = null; }
    belly.amp = damp(belly.amp, belly.to, belly.to > belly.amp ? 30 : 7, dt);
  };

  // ---------------------------------------------------------------- what is seen of them
  const VS = `fn vert(a: VIn) -> VOut { var v: VOut; var p: vec3f = a.pos + M.off.xyz;
    // (the belly a skier makes in it, and a little wind)
    let k: f32 = 1.0 - smoothstep(0.55, 2.5, length((p - M.b.xyz) * vec3f(1.0, 0.7, 1.0))); let cloth: f32 = step(0.5, a.uv.w) * sin(3.1416 * a.uv.z);
    p += vec3f(M.n.x, 0.0, M.n.y) * (M.b.w * k * step(0.5, a.uv.w)); p += a.nrm * (cloth * 0.05 * sin(U.camPos.w * 2.6 + a.uv.x * 1.3));
    v.wp = p; v.nrm = a.nrm; v.uv = a.uv; v.clip = U.viewProj * vec4f(p, 1.0); return v; }`;
  const FRAG = `fn frag(v: VOut) -> FOut { var o: FOut;
    let toC: vec3f = U.camPos.xyz - v.wp; let dist: f32 = length(toC); var N: vec3f = normalize(v.nrm); if (dot(N, toC) < 0.0) { N = -N; }
    let nl: f32 = dot(N, U.sunDir.xyz); let sh: f32 = shadowAt(v.wp, 0.0016); var alb: vec3f = vec3f(0.92, 0.135, 0.012); var al: f32 = 1.0;
    if (v.uv.w > 0.5) {
      // the mesh: diamonds a hand wide, and where a strand is thinner than a pixel, the share of the net that is not hole
      let q: vec2f = vec2f(v.uv.x, v.uv.y) / 0.075; let px: f32 = dist * 2.0 * U.camRight.w * U.res.w / 0.075;
      let a: f32 = abs(fract(q.x + q.y) - 0.5); let b: f32 = abs(fract(q.x - q.y) - 0.5); let w: f32 = 0.14; let e: f32 = max(px * 0.9, 0.02);
      let line: f32 = 1.0 - (1.0 - smoothstep(w + e, w - e, a)) * (1.0 - smoothstep(w + e, w - e, b));
      al = mix(line, 0.50, smoothstep(0.35, 1.1, px)); let hem: f32 = max(smoothstep(0.045, 0.02, v.uv.y), smoothstep(${(TALL - 0.06).toFixed(3)}, ${(TALL - 0.03).toFixed(3)}, v.uv.y)); al = max(al, hem);
    } else { alb = mix(vec3f(0.92, 0.135, 0.012), vec3f(0.05), step(v.uv.y, 0.25)); }
    // (woven plastic: lit from both sides)
    let lit: vec3f = U.sunCol.rgb * ((0.55 * max(nl, 0.0) + 0.35 * max(-nl, 0.0) + 0.12) * sh) + U.ambSky.rgb * 0.85 + U.ambGnd.rgb * 0.35 + lampLight(v.wp) * 0.7;
    al = al * (1.0 - smoothstep(1500.0, 2200.0, dist)); o.color = vec4f(applyFog(alb * lit, v.wp) * al, al); return o; }`;
  let gfx = null, pipe, vb, ib, parts = [], ready = false;
  async function build() {
    gfx = App.gfx; const V = [], I = []; const vert = (p, n, u) => V.push(...p, ...n, ...u);
    for (const l of lines) {
      const a0 = I.length; let len = 0, box = [1e9, -1e9, 1e9, -1e9];
      for (let i = 0; i < l.length; i++) {
        const [x, z] = l[i], y = C.height(x, z); box = [min(box[0], x), max(box[1], x), min(box[2], z), max(box[3], z)];
        // the post: planted in the snow, a touch taller than the net
        { const o = V.length / 10, n = 6; for (let k = 0; k <= n; k++) { const t = k / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); vert([x + c * 0.028, y - 0.5, z + s * 0.028], [c, 0, s], [0, 0, 0, 0]); vert([x + c * 0.028, y + TALL + 0.12, z + s * 0.028], [c, 0, s], [0, 1, 0, 0]); if (k) { const q = o + k * 2; I.push(q - 2, q, q - 1, q - 1, q, q + 1); } } }
        if (!i) continue; const [px, pz] = l[i - 1], L = hypot(x - px, z - pz), nx = -(z - pz) / L, nz = (x - px) / L, NX = 8, NY = 4, o = V.length / 10;
        for (let c = 0; c <= NX; c++) { const t = c / NX, gx = lerp(px, x, t), gz = lerp(pz, z, t), g = C.height(gx, gz); for (let r = 0; r <= NY; r++) { const h = r / NY * TALL; vert([gx, g + 0.03 + h - 0.07 * Math.sin(Math.PI * t) * r / NY, gz], [nx, 0, nz], [len + t * L, h, r / NY, 1]); if (c && r) { const q = o + c * (NY + 1) + r; I.push(q - NY - 2, q - 1, q - NY - 1, q - NY - 1, q - 1, q); } } }
        len += L;
      }
      parts.push({ a: a0, n: I.length - a0, x: (box[0] + box[1]) / 2, z: (box[2] + box[3]) / 2, r: hypot(box[1] - box[0], box[3] - box[2]) / 2 + 3 });
    }
    if (!I.length) return; vb = gfx.buffer(new Float32Array(V), 'vertex'); ib = gfx.buffer(new Uint32Array(I), 'index');
    const p = gfx.pipeline({ name: 'candValla', lib: [SL.common, SL.hash, SL.fog, SL.shadow, SL.tonemap, GATE_SSL], cull: 'none', blend: 'premul', depthWrite: false, depthFunc: 'lequal', buffers: [{ attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['uv', 'vec4f']] }], varyings: { wp: 'vec3f', nrm: 'vec3f', uv: 'vec4f' }, uniforms: { off: 'vec4f', b: 'vec4f', n: 'vec4f' }, textures: { tShadow: 'shadow', tSky: '2d' }, vs: VS, fs: FRAG });
    if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p); pipe = p;
    Render.passes.transparent.unshift(r => {
      if (!R.active) return; const o = r.origin, c = Render.cam, u = { off: [-o[0], -o[1], -o[2], 0], b: [belly.x - o[0], belly.y - o[1], belly.z - o[2], belly.amp], n: [belly.nx, belly.nz, 0, 0] };
      for (const q of parts) { const x = q.x - c.pos[0], z = q.z - c.pos[2], d = hypot(x, z); if (d - q.r > 2200 || d > q.r * 1.5 && x * c.fwd[0] + z * c.fwd[2] < -q.r) continue; gfx.draw(pipe, { u, tex: { tShadow: r.shadowTex, tSky: Sky.lut }, vb: [vb], ib, first: q.a, count: q.n }); }
    });
    ready = true;
  }
  window.__ski.nets = () => lines;          // (for test scripts)
  App.onTick.push(() => { if (App.ready && !gfx && R.active) build().catch(e => console.warn('vallas', e)); });
})();
