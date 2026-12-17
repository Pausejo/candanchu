// Flying to a run: thrown up from wherever the skier stands, a free fall, a wing, and down onto the snow, still skiing.
// Only over the resort, and not in the iOS and visionOS players (their graphics need these shaders written apart).
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const R = Resort, D = CandanchuData, G = Game, C = Course;
  const { hypot, abs, min, max, atan2, sin, cos, exp, PI } = Math;
  const TOP = 360;             // every flight starts at 2600 m, above the highest run, so any run is within reach from any other
  const UP_T = 2.6;            // s from the snow to the top
  const OPEN = 90;             // m over the snow where the wing opens by itself, and above which it may be closed
  const HIP = 1.0;             // the body turns about a point this far above the skis
  // forward and downward speeds (m/s) with the weight back, level and forward: [back, level, forward]
  const FALL = { out: [30, 48, 44], down: [11, 16, 55], turn: 0.85 }, WING = { out: [14, 22, 31], down: [3.4, 5, 10], turn: 1.0 };
  // the runs' own box and a margin: past it the flight comes round by itself
  const BOX = (() => { let a = [1e9, -1e9, 1e9, -1e9]; for (const r of D.runs) for (const [x, z] of r[2]) a = [min(a[0], x), max(a[1], x), min(a[2], z), max(a[3], z)]; return [a[0] - 450, a[1] + 450, a[2] - 450, a[3] + 450]; })();
  const turnTo = (a, b) => atan2(sin(b - a), cos(b - a));
  const pick = (v, f) => f > 0 ? lerp(v[1], v[2], f) : lerp(v[1], v[0], -f);

  let F = null;                // the flight, while there is one
  let land = null;             // the second after it: the lens comes back to the chase camera's own place, the wing folds
  let open = 0, sail = null;   // how far the wing is open, and where it hangs
  let jumpWas = false;

  // ---------------------------------------------------------------- the flight
  function launch() {
    if (!R.active || G.mode !== 'run' || App.swapping || UI.open || F) return;
    const s = G.s, c = Render.cam, run = UI.sp && UI.sp.run;
    R.leaveLift(); G.timeScale = 1;
    const y0 = max(s.p[1], C.height(s.p[0], s.p[2]));
    F = { ph: 'up', t: 0, p: [s.p[0], y0, s.p[2]], y0, y1: max(TOP, y0 + 200), yaw: R.heading(), turn: 0, bank: 0, tilt: 0, vh: min(hypot(s.v[0], s.v[2]), 20), vy: 0, clear: 0,
      lens: { p: c.pos.slice(), f: c.fwd.slice(), fov: c.fovY, k: 0 }, look: -0.15,
      // what the flight must leave as it found it: the figures of the run are for what was skied
      keep: { pose: JSON.parse(JSON.stringify(G.pose)), run: run ? Object.assign({}, run) : null, drop: G.y0 - y0, top: G.topSpeed, runT: G.runT } };
    R.flying = true; land = null; jumpWas = !!Input.btn.jump;
    G.events.push({ type: 'push' }); Spray.fall(App.t, s.p, s.n, 2);
    for (const k in G.pose) if (typeof G.pose[k] === 'number') G.pose[k] = 0;
  }
  function wing() {
    if (!F || F.ph === 'up') return;
    if (F.ph === 'fall') F.ph = 'wing'; else if (F.clear > OPEN) F.ph = 'fall';
  }

  function step(dt) {
    const p = F.p, s = G.s, K = Input.keys;
    G.t += dt; F.t += dt;
    const fa = Input.faT || (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0);
    if (Input.btn.jump && !jumpWas) wing(); jumpWas = !!Input.btn.jump;
    // steering; over the edge of the resort it is taken over, the more the farther out
    let want = Input.u * (F.ph === 'wing' ? WING : FALL).turn;
    const out = max(BOX[0] - p[0], p[0] - BOX[1], BOX[2] - p[2], p[2] - BOX[3], 0);
    if (out > 0) { const home = turnTo(F.yaw, atan2((BOX[0] + BOX[1]) / 2 - p[0], p[2] - (BOX[2] + BOX[3]) / 2)); want = lerp(want, clamp(home * 2, -1.3, 1.3), smooth(0, 150, out)); }
    if (F.ph === 'up' && R.target) want = clamp(turnTo(F.yaw, bearing()) * 3, -2.6, 2.6);
    F.turn = damp(F.turn, want, 4, dt); F.yaw += F.turn * dt; F.bank = damp(F.bank, clamp(F.turn * 0.75, -0.8, 0.8), 5, dt);
    const dx = sin(F.yaw), dz = -cos(F.yaw);
    if (F.ph === 'up') {
      const k = min(1, F.t / UP_T), y = lerp(F.y0, F.y1, smooth(0, 1, Math.pow(k, 0.8)));
      F.vy = (y - p[1]) / max(dt, 1e-4); p[1] = y; F.vh = damp(F.vh, 24, 1.2, dt);
      if (k >= 1) { F.ph = 'fall'; F.vy = 0; }
    } else {
      const m = F.ph === 'wing' ? WING : FALL, r = F.ph === 'wing' ? 1.7 : 1.0;
      F.vh = damp(F.vh, pick(m.out, fa), r, dt); F.vy = damp(F.vy, -pick(m.down, fa), r * 1.3, dt); p[1] += F.vy * dt;
    }
    p[0] += dx * F.vh * dt; p[2] += dz * F.vh * dt;
    // (a wall or a pylon met in the air turns the flight along it)
    if (R.hit && F.ph !== 'up' && R.hit(p[0], p[2], wall) && p[1] < wall.top) { p[0] = wall.x; p[2] = wall.z; F.yaw += clamp(turnTo(F.yaw, atan2(wall.nx, -wall.nz)), -1, 1) * min(1, dt * 4); F.vh = damp(F.vh, 8, 3, dt); }
    const h = C.height(p[0], p[2]); F.clear = p[1] - h;
    if (F.ph === 'fall') {
      // (the wing opens for the snow below, and for a slope standing in the way)
      let ahead = F.clear; for (const t of [0.7, 1.4, 2.1]) ahead = min(ahead, p[1] + F.vy * t - C.height(p[0] + dx * F.vh * t, p[2] + dz * F.vh * t));
      if (F.clear < OPEN || ahead < 40) F.ph = 'wing';
    }
    R.x = p[0]; R.z = p[2];
    if (F.ph !== 'up' && F.clear <= 0) { touch(dx, dz, dt); return; }
    s.p[0] = p[0]; s.p[1] = p[1]; s.p[2] = p[2]; s.h = h; s.e = F.clear; s.air = true; s.contact = false; s.airT = 0; s.speed = 0;
    s.v[0] = dx * F.vh; s.v[1] = min(F.vy, 50); s.v[2] = dz * F.vh;          // (going up, what the dial and the wind are told is less than it is)
    open = damp(open, F.ph === 'wing' ? 1 : 0, F.ph === 'wing' ? 5 : 9, dt);
    figure(dt, dx, dz, fa); lens(dt, dx, dz, fa);
  }

  // ---- down: what speed lies along the slope is kept, and the game's own physics takes the skier over
  const tn = { ok: false, x: 0, z: 0, h: 0, r: 0, d: 0 }, wall = {};
  function touch(dx, dz, dt) {
    const s = G.s, k = F.keep, c = Render.cam; let [x, , z] = F.p;
    C.nearTree(x, z, tn); if (tn.ok && tn.d < 2.5) { const l = hypot(x - tn.x, z - tn.z) || 1; x = tn.x + (x - tn.x) / l * 2.5; z = tn.z + (z - tn.z) / l * 2.5; }
    if (R.free) [x, z] = R.free(x, z, 1.5);
    const n = C.normal(x, z, 0.35).slice(), v = [dx * F.vh, F.vy, dz * F.vh], vn = v3.dot(v, n); for (let i = 0; i < 3; i++) v[i] -= n[i] * vn;
    const sp = v3.len(v), f = min(1, 18 / max(sp, 1e-3));
    const from = { off: v3.sub(c.pos, [x, C.height(x, z), z]), f: c.fwd.slice(), fov: c.fovY };
    const yaw = F.yaw; F = null; R.flying = false; Object.assign(G.pose, k.pose);
    R.place(x, z, yaw);
    for (let i = 0; i < 3; i++) s.v[i] = v[i] * f; s.speed = sp * f; s.air = false;
    G.start(); G.runT = k.runT; G.topSpeed = k.top; G.y0 = s.p[1] + k.drop;
    if (k.run && UI.sp.run) Object.assign(UI.sp.run, k.run); if (UI.sp) UI.sp.cur = null;
    G.events.push({ type: 'land', v: 3.4, airT: 0.4 });
    land = Object.assign(from, { t: 0 });
    G.update(max(dt, 1e-3));
  }

  // ---- the body: laid forward over the skis as a ski jumper's in the fall, hanging from the wing under it
  const P = {}; const ease = (k, v, r, dt) => G.pose[k] = P[k] = damp(P[k] || 0, v, r, dt);
  function figure(dt, dx, dz, fa) {
    const q = G.pose, fall = F.ph === 'fall', up = F.ph === 'up', r = G.root, sway = sin(G.t * 1.7) * 0.03;
    F.tilt = damp(F.tilt, fall ? 0.98 + 0.28 * max(fa, 0) + 0.3 * min(fa, 0) : up ? -0.06 : 0.14 + 0.16 * fa, 3.2, dt);
    const ct = cos(F.tilt), st = sin(F.tilt), b = F.bank + sway, cb = cos(b), sb = sin(b), rx = -dz, rz = dx;      // (right of the line of flight)
    const ux = rx * sb, uy = cb, uz = rz * sb;                                                                      // (up, banked into the turn)
    const n = [ux * ct + dx * st, uy * ct, uz * ct + dz * st], f = [dx * ct - ux * st, -uy * st, dz * ct - uz * st];
    for (let i = 0; i < 3; i++) { r.nrm[i] = n[i]; r.fwd[i] = f[i]; r.pos[i] = F.p[i] + (i === 1 ? HIP : 0) - n[i] * HIP; }
    ease('crouch', fall ? 0.10 : up ? 0.02 : 0.24, 5, dt); ease('air', fall ? 0.75 : up ? 0.3 : 0.15, 5, dt);
    ease('headYaw', clamp(F.turn * 0.5, -0.5, 0.5), 5, dt); ease('pitchL', fall ? 0.62 : 0.10, 4, dt); ease('pitchR', fall ? 0.62 : 0.10, 4, dt);
    ease('stance', fall ? 0.46 : 0.34, 4, dt); ease('fore', fall ? 0.5 : 0, 4, dt);
    const hang = P.hang = damp(P.hang || 0, F.ph === 'wing' ? 1 : 0, 6, dt), back = P.back = damp(P.back || 0, fall ? 1 : 0, 4, dt);
    for (const [k, side] of [['armL', -1], ['armR', 1]]) { const a = q[k]; a[0] = side * (0.06 * hang + 0.04 * back); a[1] = 0.62 * hang - 0.05 * back; a[2] = 0.30 * hang + 0.42 * back; }
    sail = { p: F.p.slice(), d: [dx, 0, dz], b: F.bank * 1.25 + sway, pit: 0.10 + 0.12 * fa };
  }

  // ---- the lens: behind and above, looking down at the mountain; the lens of the moment before is left without a cut
  function lens(dt, dx, dz, fa) {
    const L = F.lens, up = F.ph === 'up', w = F.ph === 'wing';
    L.yaw = L.yaw == null ? F.yaw : L.yaw + turnTo(L.yaw, F.yaw) * (1 - exp(-3.2 * dt));
    F.look = damp(F.look, up ? lerp(-0.1, -0.5, smooth(0.3, 1, F.t / UP_T)) : w ? -0.30 - 0.1 * max(fa, 0) : -0.46 - 0.22 * max(fa, 0) + 0.1 * max(-fa, 0), 2.2, dt);
    const cp = cos(F.look), f = [sin(L.yaw) * cp, sin(F.look), -cos(L.yaw) * cp];
    L.dist = damp(L.dist || 7, w ? 9.5 : up ? 10 : 8.5, 2, dt); L.up = damp(L.up || 1.5, w ? 1.6 : 2.4, 2, dt);
    const pos = [F.p[0] - f[0] * L.dist, F.p[1] + HIP - f[1] * L.dist * 0.55 + L.up, F.p[2] - f[2] * L.dist], fov = 1.08 + 0.10 * smooth(30, 70, hypot(F.vh, F.vy));
    pos[1] = max(pos[1], C.height(pos[0], pos[2]) + 1.4);
    L.k = min(1, L.k + dt / 0.7); aim(L.p, L.f, L.fov, pos, f, fov, smooth(0, 1, L.k), F.bank * 0.22);
  }
  function aim(p0, f0, v0, p1, f1, v1, k, roll) {
    const p = v3.lerp(p0, p1, k), f = v3.norm(v3.lerp(f0, f1, k));
    Render.setCamera(p, v3.add(p, f), [0, 1, 0], lerp(v0, v1, k), (roll || 0) * k);
  }

  // ---------------------------------------------------------------- into the game's own loop
  const update = G.update, reset = G.reset;
  G.reset = function (s) { F = null; R.flying = false; land = null; return reset(s); };
  G.update = function (dt) {
    if (F && R.active) { if (G.mode === 'run' && !R.mapOpen()) step(dt); if (G.mode === 'run' || G.mode === 'hold') return; }
    update(dt);
    if (open > 0) open = open < 0.02 ? 0 : damp(open, 0, 6, dt);
    if (land && G.mode === 'run') {
      const c = Render.cam, k = smooth(0, 1.1, land.t += dt), s = G.s.p, a = v3.add(s, land.off); a[1] = max(a[1], C.height(a[0], a[2]) + 1);
      aim(a, land.f, land.fov, c.pos, c.fwd, c.fovY, k); if (k >= 1) land = null;
      if (sail) { sail.p = s.slice(); sail.p[1] += 0.2; }
    }
  };

  // ---------------------------------------------------------------- what is drawn: the runs laid over the snow, a column of light, the wing
  const rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const RIB_VS = `fn vert(a: VIn) -> VOut { var v: VOut;
    var wp: vec3f = a.c + M.off.xyz; let d: f32 = length(U.camPos.xyz - wp);
    wp += a.s.xyz * (a.s.w * mix(4.5 + 0.0036 * d, 3.0 + 0.0040 * d, M.q.x)); v.wp = wp; v.k = a.k; v.e = vec4f(a.s.w, 0.0, 0.0, 0.0);
    v.clip = U.viewProj * vec4f(wp, 1.0);
    // (the far snow is a coarser copy of itself: the paint is brought a little nearer the lens than it lies, the more the farther off)
    v.clip.z = v.clip.z - (1.0 - M.q.x) * U.camFwd.w * (0.03 + 1.5 / max(v.clip.w, 1.0));
    return v; }`;
  const RIB_FS = `fn frag(v: VOut) -> FOut { var o: FOut;
    let e: f32 = abs(v.e.x); let d: f32 = length(U.camPos.xyz - v.wp);
    if (M.q.x > 0.5) {
      let g: f32 = (1.0 - e) * (1.0 - e) * pow(1.0 - v.k.w, 1.3) * M.off.w;
      o.color = vec4f(v.k.rgb * (g * (1.1 * (U.sunCol.r + U.sunCol.g) + 4.0 * U.ambSky.g + 0.1)), 0.0); return o;
    }
    // (chevrons run down the hill; far off they would only flicker)
    let w: f32 = fract((v.k.w - (1.0 - e) * 7.0) / 34.0 - U.camPos.w * 0.55);
    let chev: f32 = smoothstep(0.0, 0.08, w) * (1.0 - smoothstep(0.34, 0.42, w)) * (1.0 - smoothstep(500.0, 1100.0, d));
    let rim: f32 = smoothstep(0.62, 0.80, e);
    let al: f32 = (0.70 + 0.22 * rim) * (1.0 - smoothstep(0.90, 1.0, e)) * smoothstep(25.0, 110.0, d) * M.off.w;
    let lit: vec3f = U.sunCol.rgb * 0.42 + U.ambSky.rgb + vec3f(0.02);
    var col: vec3f = mix(v.k.rgb, vec3f(0.9), 0.5 * chev * (1.0 - rim)) * lit;
    col = applyFog(col, v.wp); o.color = vec4f(col * al, al); return o; }`;
  const SAIL_VS = `fn vert(a: VIn) -> VOut { var v: VOut; v.wp = a.pos; v.nrm = a.nrm; v.col = a.col; v.clip = U.viewProj * vec4f(a.pos, 1.0); return v; }`;
  const SAIL_FS = `fn frag(v: VOut) -> FOut { var o: FOut;
    let N: vec3f = normalize(v.nrm); let d: f32 = dot(N, U.sunDir.xyz);
    let amb: vec3f = U.ambSky.rgb * (0.5 + 0.5 * N.y) + U.ambGnd.rgb * (0.5 - 0.5 * N.y);
    // (thin cloth: the sun on one side of it glows through to the other)
    let col: vec3f = v.col * (U.sunCol.rgb * (max(d, 0.0) + 0.38 * max(-d, 0.0)) + amb) * M.p.x;
    o.color = vec4f(applyFog(col, v.wp), 1.0); return o; }`;
  const NX = 18, NZ = 6, LINES = 8, NV = (NX + 1) * (NZ + 1) * 2 + LINES * 4;
  let gfx, ribs, ribN, ribI, pole, poleI, sailV, sailI, sailN, pipeRib, pipeSail, ready = false, shown = 0;
  const SV = new Float32Array(NV * 9), PV = new Float32Array(4 * 11);

  async function build() {
    gfx = App.gfx;
    // each run as a strip that follows the snow under both of its edges
    const V = [], I = [];
    for (const [, type, path] of D.runs) {
      const col = rgb(type === 'advanced' ? '#101820' : R.colors[type] || '#36739d'), pts = []; let at = 0;
      for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [c, d] = path[i], l = hypot(c - a, d - b), n = max(1, Math.ceil(l / 10)); for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push([lerp(a, c, k / n), lerp(b, d, k / n), at + l * k / n]); at += l; }
      pts.forEach(([x, z, s], i) => {
        const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, sx = -(b[1] - a[1]) / l, sz = (b[0] - a[0]) / l;
        const sy = (C.height(x + sx * 6, z + sz * 6) - C.height(x - sx * 6, z - sz * 6)) / 12, o = V.length / 11;
        for (const e of [-1, 1]) V.push(x, C.height(x, z) + 0.4, z, sx, sy, sz, e, ...col, s);
        if (i) I.push(o - 2, o - 1, o, o, o - 1, o + 1);
      });
    }
    ribs = gfx.buffer(new Float32Array(V), 'vertex'); ribI = gfx.buffer(new Uint32Array(I), 'index'); ribN = I.length;
    pole = gfx.buffer(PV, 'vertex', true); poleI = gfx.buffer(new Uint32Array([0, 1, 2, 2, 1, 3]), 'index');
    const J = [], row = NZ + 1; for (let f = 0; f < 2; f++) for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const a = f * (NX + 1) * row + i * row + j; J.push(a, a + row, a + 1, a + 1, a + row, a + row + 1); }
    for (let i = 0, a = (NX + 1) * row * 2; i < LINES; i++, a += 4) J.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    sailV = gfx.buffer(SV, 'vertex', true); sailI = gfx.buffer(new Uint32Array(J), 'index'); sailN = J.length;
    pipeRib = gfx.pipeline({ name: 'candRun', lib: [SL.common, SL.hash, SL.fog], cull: 'none', blend: 'premul', depthWrite: false, depthFunc: 'lequal', buffers: [{ attrs: [['c', 'vec3f'], ['s', 'vec4f'], ['k', 'vec4f']] }],
      varyings: { wp: 'vec3f', k: 'vec4f', e: 'vec4f' }, uniforms: { off: 'vec4f', q: 'vec4f' }, textures: { tSky: '2d' }, vs: RIB_VS, fs: RIB_FS });
    pipeSail = gfx.pipeline({ name: 'candSail', lib: [SL.common, SL.hash, SL.fog], cull: 'none', buffers: [{ attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['col', 'vec3f']] }],
      varyings: { wp: 'vec3f', nrm: 'vec3f', col: 'vec3f' }, uniforms: { p: 'vec4f' }, textures: { tSky: '2d' }, vs: SAIL_VS, fs: SAIL_FS });
    for (const p of [pipeRib, pipeSail]) if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p);
    Render.passes.opaque.push(drawSail); Render.passes.transparent.push(drawRuns);
    ready = true;
  }

  function drawRuns(r) {
    if (!R.active || shown < 0.01) return;
    const o = r.origin, tex = { tSky: Sky.lut };
    gfx.draw(pipeRib, { u: { off: [-o[0], -o[1], -o[2], shown], q: [0, 0, 0, 0] }, tex, vb: [ribs], ib: ribI, count: ribN });
    const t = R.target; if (!t) return;
    const c = Render.cam, l = hypot(c.right[0], c.right[2]) || 1, y = C.height(t.x, t.z), col = rgb('#ff7a2e');
    for (let i = 0; i < 4; i++) PV.set([t.x, y + (i > 1 ? 420 : -4), t.z, c.right[0] / l, 0, c.right[2] / l, i & 1 ? 1 : -1, ...col, i > 1 ? 1 : 0], i * 11);
    gfx.updateBuffer(pole, 0, PV);
    gfx.draw(pipeRib, { u: { off: [-o[0], -o[1], -o[2], shown], q: [1, 0, 0, 0] }, tex, vb: [pole], ib: poleI, count: 6 });
  }

  // the wing: a ram-air canopy, an arc across and an aerofoil along, worked out afresh each frame as it fills and banks
  const CLOTH = ['#f06a1d', '#f5f1e8', '#16508c'].map(rgb), CORD = rgb('#20262c');
  function drawSail(r) {
    if (open < 0.02 || !sail) return;
    const o = r.origin, S = sail, k = smooth(0, 1, open), d = S.d, cb = cos(S.b), sb = sin(S.b), rt = [-d[2], 0, d[0]];
    const Y0 = [rt[0] * sb, cb, rt[2] * sb], X = [rt[0] * cb, -sb, rt[2] * cb], cq = cos(S.pit), sq = sin(S.pit);
    const Z = v3.sub(v3.mul(d, cq), v3.mul(Y0, sq)), Y = v3.add(v3.mul(Y0, cq), v3.mul(d, sq));      // (Z: the way it flies)
    const base = [S.p[0] - o[0], S.p[1] - o[1] + HIP, S.p[2] - o[2]], rad = 3.2, hgt = lerp(1.2, 3.7, k);
    const put = (x, y, z) => [0, 1, 2].map(i => base[i] + X[i] * x + Y[i] * y + Z[i] * z);
    const spot = (u, w, f) => { const a = u * 0.92 * lerp(0.25, 1, k), ch = lerp(1.05, 1.75, 1 - u * u) * lerp(0.4, 1, k), puff = 0.04 * abs(sin((u + 1) * PI * NX / 4)), th = (f ? -0.03 : 0.25 * sin(PI * Math.pow(w, 0.6)) + puff) * k;
      const q = rad + th; return [sin(a) * q, hgt - rad + cos(a) * q + 0.02 * sin(G.t * 9 + u * 7) * w, ch * (0.42 - w), a]; };
    let n = 0; const vert = (p, m, c) => { SV.set(p, n); SV.set(m, n + 3); SV.set(c, n + 6); n += 9; };
    for (let f = 0; f < 2; f++) for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) {
      const u = i / NX * 2 - 1, w = j / NZ, q = spot(u, w, f), lean = f ? 0 : 0.55 * (0.45 - w), sg = f ? -1 : 1;
      const m = [0, 1, 2].map(e => sg * (X[e] * sin(q[3]) + Y[e] * cos(q[3]) + Z[e] * lean));
      vert(put(q[0], q[1], q[2]), m, CLOTH[abs(u) < 0.23 ? 1 : abs(u) < 0.67 ? 0 : 2]);
    }
    // cords, from the hands to the cloth, turned to face the lens
    const J = Skier.world && Skier.world.J, eye = v3.sub(Render.cam.pos, o), hands = [['gripL', -1], ['gripR', 1]].map(([g, s]) => J && J[g] ? Skier.toWorld(J[g]) : put(s * 0.25, 0.8, 0.1));
    for (let s = 0; s < 2; s++) for (const [u, w] of [[0.30, 0.15], [0.30, 0.75], [0.80, 0.15], [0.80, 0.75]]) {
      const q = spot(s ? u : -u, w, 1), a = hands[s], b = put(q[0], q[1], q[2]), side = v3.norm(v3.cross(v3.sub(b, a), v3.sub(eye, a))), hw = 0.008;
      for (const [e, t] of [[a, -1], [a, 1], [b, -1], [b, 1]]) vert(v3.mad(e, side, t * hw), [0, 1, 0], CORD);
    }
    gfx.updateBuffer(sailV, 0, SV);
    gfx.draw(pipeSail, { u: { p: [1, 0, 0, 0] }, tex: { tSky: Sky.lut }, vb: [sailV], ib: sailI, count: sailN });
  }

  App.onTick.push(dt => {
    if (App.ready && !gfx && R.active) build().catch(e => console.warn('vuelo', e));
    shown = damp(shown, F ? 1 : 0, F ? 1.6 : 3, dt);
  });

  // ---------------------------------------------------------------- words: the runs' names over the snow, and the line at the top
  const NAMES = D.runs.filter(r => r[0] && !/^Enlace/.test(r[0])).map(r => { const p = r[2][r[2].length >> 1]; return { run: r, x: p[0], z: p[1], y: C.height(p[0], p[1]) + 14 }; });
  const bearing = () => atan2(R.target.x - F.p[0], F.p[2] - R.target.z), away = t => hypot(t.x - F.p[0], t.z - F.p[2]);
  const metres = m => m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
  function labels(pen, project, w, h) {
    const taken = [[w * 0.28, 0, w * 0.72, 58], [0, h - min(w, h) * 0.25 - 30, min(w, h) * 0.4 + 190, h], [w - 120, h - 90, w, h]],          // (the line at the top, the corner map and the dial, the drop)
      free = b => taken.every(t => b[2] < t[0] || b[0] > t[2] || b[3] < t[1] || b[1] > t[3]);
    pen.textAlign = 'left';
    const tag = (X, Y, text, color, bold) => {
      pen.font = (bold ? '700 14px' : '600 12px') + ' system-ui'; const tw = pen.measureText(text).width, b = [X - tw / 2 - 13, Y - 22, X + tw / 2 + 9, Y]; if (!bold && (b[0] < 4 || b[2] > w - 4 || b[3] > h - 4 || !free(b))) return; taken.push(b);
      pen.fillStyle = bold ? '#c94415f2' : '#0b263ad0'; pen.fillRect(b[0], b[1], b[2] - b[0], 22); pen.fillStyle = color; pen.fillRect(b[0], b[1], 5, 22); pen.fillStyle = '#fff'; pen.fillText(text, b[0] + 11, Y - 7);
    };
    const t = R.target;
    if (t) {
      const c = Render.cam, q = [t.x - c.pos[0], C.height(t.x, t.z) + 90 - c.pos[1], t.z - c.pos[2]], z = v3.dot(q, c.fwd), k = h / (2 * Math.tan(c.fovY / 2)), text = t.name + ' · ' + metres(away(t));
      const X = w / 2 + v3.dot(q, c.right) * k / max(z, 1), Y = h / 2 - v3.dot(q, c.up) * k / max(z, 1);
      if (z > 1 && X > 60 && X < w - 60) tag(X, clamp(Y, 90, h - 90), text, '#fff', true);
      else { const right = turnTo(F.yaw, bearing()) > 0; pen.font = '700 14px system-ui'; const tw = pen.measureText(text + ' ▶').width; tag(right ? w - tw / 2 - 24 : tw / 2 + 24, h * 0.45, right ? text + ' ▶' : '◀ ' + text, '#fff', true); }
    }
    const near = []; for (const a of NAMES) { const d = hypot(a.x - F.p[0], a.z - F.p[2]); if (d < 1900 && d > 50 && !(t && t.run === a.run)) near.push([d, a]); }
    near.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [, a] of near) { if (n > 11) break; const v = project(a.x, a.y, a.z, 2400); if (v) { tag(v[0], v[1], a.run[0], R.colors[a.run[1]] || '#36739d'); n++; } }
  }

  R.fly = { launch, wing, labels,
    status: () => F ? Math.round(F.clear) + ' m sobre la nieve' : '',
    wingLabel: () => !F || F.ph === 'up' ? '' : F.ph === 'fall' ? 'Espacio · Abrir el ala' : F.clear > OPEN ? 'Espacio · Cerrar el ala' : '',
    state: () => F && { ph: F.ph, p: F.p.slice(), yaw: F.yaw, clear: F.clear, vh: F.vh, vy: F.vy, open } };
})();
