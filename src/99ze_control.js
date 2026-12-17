// Free riding: the skis point where the skier turns them, whatever the slope does, and the lens looks where the mouse points, whatever the
// skis do. On every mountain. Faster than a run it is the game's own physics (07_game.js), told by G.free that nothing in the slope is to turn
// or push the skier; slower, the step below takes over: turn on the spot, push on up the hill, stand still, back away.
// Keys: up / W goes (the poles, uphill too; at speed a tuck), down / S brakes, Shift tucks, and drives the edges in a turn. A phone's left
// thumb does the same, up and down. (The iOS and visionOS players keep the controls they were made with.)
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const G = Game, S = G.s, C = Course, { hypot, abs, min, max, sin, cos, atan2, asin, exp, sign, PI } = Math;
  const IN = 2.8, OUT = 3.7;          // m/s: under the one the slow step takes over, over the other it hands back
  const GRAV = 9.81;
  const STROKE = 0.95, PLANT = 0.22;  // s a double-pole stroke lasts, and how far into it the poles go in (as in 07_game.js)
  const turnTo = (a, b) => atan2(sin(b - a), cos(b - a)), EMPTY = {};
  const Q = { H: null, v: 0, w: 0, on: false, still: 0, go: 0, p: [0, 0] };
  G.free = true; G.brake = 0; G.brakeSide = 1;

  // ---------------------------------------------------------------- the controls
  const read = Input.update;
  Input.update = function (dt) {
    read(dt); Q.go = 0; G.brake = 0; if (G.mode !== 'run' || typeof Resort !== 'undefined' && Resort.flying) return;
    const f = Input.faT || 0, shift = Input.tuck, turning = abs(Input.u) > 0.3;
    Q.go = sat((f - 0.15) / 0.4); const back = sat((-f - 0.15) / 0.4);
    // (the brake swings the skis across to the side being steered to, or else the side they were last on)
    if (abs(Input.u) > 0.15) G.brakeSide = sign(Input.u); else if (!back && abs(S.lean) > 0.08) G.brakeSide = sign(S.lean);
    G.brake = back; Input.tuck = Q.go > 0.4 || shift && !turning; Input.faT = shift && turning && !back ? -1 : 0;
  };

  // ---------------------------------------------------------------- slow on skis
  // the line of the skis on the snow, at heading H
  const line = (H, n) => { const x = sin(H), z = -cos(H), y = -(n[0] * x + n[2] * z) / n[1], l = hypot(1, y); return [x / l, y / l, z / l]; };
  G.freeLine = n => Q.H == null ? null : line(Q.H, n);
  // which way the skier faces: the skis, or at speed the way they run (a skid does not swing the lens)
  G.heading = () => { const v = S.v, sp = hypot(v[0], v[2]); return Q.on || sp < 1.5 ? Q.H == null ? atan2(G.root.fwd[0], -G.root.fwd[2]) : Q.H : atan2(v[0], -v[2]); };
  const tn = { ok: false, x: 0, z: 0, h: 0, r: 0, d: 0 }, rk = {};
  G.freeStep = function (dt, u, h, n) {
    const p = S.p, v = S.v, vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], sp = hypot(v[0] - n[0] * vn, v[1] - n[1] * vn, v[2] - n[2] * vn);
    if (hypot(p[0] - Q.p[0], p[2] - Q.p[1]) > 4) { Q.H = null; Q.on = false; }          // (put somewhere else)
    Q.p[0] = p[0]; Q.p[1] = p[2];
    const ready = !S.air && p[1] - h < 0.3 && vn > -2.5 && S.crash <= 0 && !Input.jump && !S.jOn && !(S.popT >= 0) && !S.lift;
    if (!Q.on || !ready) {
      if (sp > 0.4) Q.H = atan2(v[0], -v[2]) + S.beta; else if (Q.H == null) Q.H = atan2(n[0], -n[2]);
      if (!ready || sp > IN) { Q.on = false; return false; }
      Q.on = true; Q.v = sp * cos(S.beta); Q.w = 0; Q.still = 0;
    }
    // the skis are stepped round to where they are wanted, on the spot if need be
    Q.w = damp(Q.w, u * lerp(2.3, 1.5, sat(abs(Q.v) / OUT)), 9, dt); Q.H += Q.w * dt;
    const t = line(Q.H, n), up = t[1], g = -GRAV * up, k = sat(abs(Q.v) / 0.4), fr = (0.32 + 0.5 * S.powder) * k * sign(Q.v);
    // (the push off from the start: a few strokes by themselves, unless the player has other ideas)
    if (S.dpGo > 0 && (G.brake > 0.3 || abs(u) > 0.35)) S.dpGo = 0;
    const go = max(Q.go, S.dpGo > 0 ? 1 : 0);
    if (G.brake > 0.2) {
      if (abs(Q.v) < 0.03) Q.still += dt;
      if (Q.still > 0.4 && up > -0.10) Q.v = damp(Q.v, -0.9, 3, dt);          // (held on once stopped: back away)
      else Q.v -= sign(Q.v) * min(abs(Q.v), 6 * G.brake * dt);
    } else {
      Q.still = 0;
      // up the hill a skier climbs on the edges: slower the steeper, and never slides back
      const top = clamp(4.4 - 6 * max(up, 0), 0.9, 4.2); let a = g - fr;
      if (go > 0 && Q.v < top) a = max(a, 0) + go * min(3.6, 2.2 * (top - Q.v));
      else if (up > 0 && Q.v > 0) a = min(a, -0.6);
      Q.v += a * dt;
      if (go <= 0) { if (up >= 0 && Q.v < 0.02 || up < 0 && g < 0.45 && Q.v < 0.06) Q.v = 0; else if (Q.v < 0) Q.v = min(0, Q.v + 4 * dt); }
    }
    for (let i = 0; i < 3; i++) v[i] = t[i] * Q.v;
    if (Q.v > OUT) { Q.on = false; S.beta = S.betaV = 0; return false; }
    // trunks, boulders, walls
    p[0] += v[0] * dt; p[2] += v[2] * dt;
    if (C.rockHit && C.rockHit(p[0], p[2], rk)) { p[0] = rk.x; p[2] = rk.z; const d = sin(Q.H) * rk.nx - cos(Q.H) * rk.nz; if (d * Q.v < 0) Q.v *= 1 - min(1, abs(d) * 8 * dt + (abs(d) > 0.7 ? 1 : 0)); }
    C.nearTree(p[0], p[2], tn); if (tn.ok && !tn.soft) { const r = 0.46 + tn.h * 0.012; if (tn.d < r) { const x = (p[0] - tn.x) / (tn.d || 1), z = (p[2] - tn.z) / (tn.d || 1); p[0] = tn.x + x * r; p[2] = tn.z + z * r; Q.v *= exp(-6 * dt); } }
    p[1] = C.height(p[0], p[2], 0.5); Q.p[0] = p[0]; Q.p[1] = p[2];
    // the strokes of the poles, for the body and the sound of it
    const push = go > 0.2 && G.brake <= 0.2 && Q.v < OUT;
    if (S.dp > 0 || push) { const q = S.dp || 1e-4; S.dp = q + dt / STROKE; if (q < PLANT && S.dp >= PLANT) G.events.push({ type: 'pole' }); if (S.dp >= 1) { S.dp = push ? 1e-4 : 0; if (S.dpGo > 0) S.dpGo--; } if (!push && q < PLANT) S.dp = max(0, q - 2 * dt / STROKE); }
    // what the rest of the game reads of a skier standing on the snow
    const rx = t[1] * n[2] - t[2] * n[1], ry = t[2] * n[0] - t[0] * n[2], rz = t[0] * n[1] - t[1] * n[0];
    S.t[0] = t[0]; S.t[1] = t[1]; S.t[2] = t[2]; S.r[0] = rx; S.r[1] = ry; S.r[2] = rz;
    S.e = damp(S.e, 0, 12, dt); S.leg = S.e; S.air = false; S.contact = true; S.airT = 0; S.airK = damp(S.airK, 0, 16, dt); S.speed = abs(Q.v); S.hdot = v[1];
    S.load = damp(S.load, GRAV * n[1], 12, dt); S.bite = damp(S.bite, GRAV * n[1], 8, dt); S.aReac = S.aSkid = S.aCarve = S.aDrag = S.wash = S.hdOff = S.aMog = 0; S.deep = damp(S.deep || 0, 0, 5, dt);
    S.lean = damp(S.lean, clamp(Q.w * Q.v * 0.035, -0.2, 0.2), 8, dt); S.leanV = 0; S.edge = S.lean; S.beta = damp(S.beta, 0, 14, dt); S.betaV = 0;
    S.charge = 0; S.jT = 0; S.owe = 0; S.tuckIn = damp(S.tuckIn, 0, 5, dt); S.dpMore = push; S.autoP = false; S.brush = max(0, S.brush - dt * 3); S.crash = 0;
    if (!Input.jump) S.jLock = false;
    return true;
  };

  // ---------------------------------------------------------------- the lens on the mouse
  // Taken hold of as the run starts (or with a click on the picture), the mouse turns the lens round the skier and it stays where it is pointed.
  // Esc lets go of the mouse and opens the menu; C swings the lens back behind the skier
  const canvas = document.getElementById('view'), L = { on: false, yaw: 0, pit: 0, back: false, ours: false, want: false, T: null, dist: 5, k: 0, from: null }, R = typeof Resort !== 'undefined' ? Resort : EMPTY;
  const fine = () => !!(UI && !UI.hh) && matchMedia('(pointer: fine)').matches, held = () => document.pointerLockElement === canvas, mapOpen = () => !!(R.mapOpen && R.mapOpen());
  const playing = () => G.mode === 'run' && !UI.open && !mapOpen() && !App.photoFrame;
  function take() { if (held() || !fine() || !canvas.requestPointerLock) return; try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => { }); } catch (e) { } }
  function letGo() { if (held()) { L.ours = true; document.exitPointerLock(); } }
  document.addEventListener('pointerlockchange', () => {
    if (held()) { L.ours = false; if (!L.on) { L.on = true; L.T = null; } return; }
    if (!L.ours) setTimeout(() => { if (playing() && !held() && UI.state === 'run') UI.menu(true); }, 80);
    L.ours = false;
  });
  document.addEventListener('mousemove', e => { if (!held() || !playing()) return; L.yaw += e.movementX * 0.0023; L.pit = clamp(L.pit - e.movementY * 0.0019, -1.25, 0.75); if (abs(e.movementX) + abs(e.movementY) > 2) L.back = false; });
  // (a click of the mouse on the picture takes hold of it, and no longer steers)
  addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.target !== canvas || !playing()) return; if (e.button === 0) { e.stopPropagation(); take(); } else if (held()) e.stopPropagation(); }, true);
  addEventListener('keydown', e => { if (e.code !== 'KeyC' || e.repeat || !L.on || !playing() || e.metaKey || e.ctrlKey || e.altKey) return; L.back = true; e.preventDefault(); e.stopImmediatePropagation(); }, true);

  // the point the lens turns about, and how it stands: pulled in where a wall or a pylon would come between, and never under the snow
  function aim(dt) {
    const c = Render.cam, p = S.p, fly = !!R.flying, lift = !!(R.riding && R.riding()), view = G.view || 'chase';
    if (!fly && !lift && view !== 'chase') {
      // (from inside the helmet the eyes turn with it too, as far as a neck and shoulders go)
      if (view !== 'fp') { L.T = null; return; }
      if (!L.T) { L.yaw = atan2(c.fwd[0], -c.fwd[2]); L.pit = asin(clamp(c.fwd[1], -1, 1)); L.T = p.slice(); }
      const H = G.heading(), a = H + clamp(turnTo(H, L.yaw), -1.5, 1.5); if (L.back) { L.yaw += turnTo(L.yaw, H) * (1 - exp(-7 * dt)); if (abs(turnTo(L.yaw, H)) < 0.02) L.back = false; }
      const b = clamp(L.pit, -0.9, 0.6), q = [sin(a) * cos(b), sin(b), -cos(a) * cos(b)]; Render.setCamera(c.pos, v3.add(c.pos, q), [0, 1, 0], c.fovY, c.roll || 0); return;
    }
    const high = fly ? 1.1 : 1.2, H = fly || lift ? atan2(G.root.fwd[0], -G.root.fwd[2]) : G.heading();
    // (a run begun, or the skier put somewhere else: from where the lens was, round to behind the skier)
    if (!L.T || hypot(L.T[0] - p[0], L.T[2] - p[2]) > 8) { L.yaw = H; L.pit = -0.17; L.back = false; L.T = [p[0], p[1] + high, p[2]]; L.k = 0; L.from = { y: turnTo(H, atan2(c.fwd[0], -c.fwd[2])), p: asin(clamp(c.fwd[1], -1, 1)), d: clamp(v3.len(v3.sub(c.pos, L.T)), 3, 10) }; }
    if (L.back) { const e = turnTo(L.yaw, H), m = 1 - exp(-7 * dt); L.yaw += e * m; L.pit += (-0.2 - L.pit) * m; if (abs(e) < 0.02 && abs(L.pit + 0.2) < 0.02) L.back = false; }
    // (it goes along with the skier, so the figure does not slide out of the picture with speed; only the bumps are rounded off)
    const sp = hypot(S.v[0], S.v[1], S.v[2]), e = 1 - exp(-14 * dt), ey = 1 - exp(-(fly || lift ? 30 : 10) * dt); if (!lift) { L.T[0] += S.v[0] * dt; L.T[2] += S.v[2] * dt; if (!fly) L.T[1] += S.v[1] * dt; }
    L.T[0] += (p[0] - L.T[0]) * e; L.T[2] += (p[2] - L.T[2]) * e; L.T[1] += (p[1] + high - L.T[1]) * ey;
    L.dist = damp(L.dist, fly ? 9.5 : lift ? 6 : lerp(4.9, 6, smooth(3, 28, sp)), 2.5, dt);
    let yaw = L.yaw, pit = L.pit, d = L.dist; if (L.k < 1) { L.k = min(1, L.k + dt / 0.8); const s = 1 - smooth(0, 1, L.k); yaw += L.from.y * s; pit += (L.from.p - pit) * s; d += (L.from.d - d) * s; }
    let f = [sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)];
    if (R.hit) for (let i = 1; i <= 6; i++) { const q = d * i / 6, x = L.T[0] - f[0] * q, z = L.T[2] - f[2] * q; if (R.hit(x, z, rk) && L.T[1] - f[1] * q < rk.top) { d = max(1.2, q - d / 6); break; } }
    // (the hill standing behind the lens: it comes in toward the skier, and what is still wanting it rises, keeping the figure in the picture)
    const at = q => { const o = v3.mad(L.T, f, -q); o[1] += 0.5; return o; }, under = o => C.height(o[0], o[2]) + 0.6 - o[1];
    let o = at(d); for (let i = 0; i < 8 && under(o) > 0 && d > 2.8; i++) o = at(d = max(2.8, d - 0.4));
    L.near = damp(L.near == null ? d : L.near, d, d < L.near ? 14 : 4, dt); o = at(min(L.near, L.dist)); const lack = under(o);
    if (lack > 0) o[1] += lack; L.tilt = damp(L.tilt || 0, lack > 0 ? (1 - smooth(0.05, 0.35, pit)) * sat(lack / 0.5) : 0, 6, dt);
    if (L.tilt > 1e-3) f = v3.norm(v3.lerp(f, v3.norm(v3.sub(v3.add(L.T, [0, 0.35, 0]), o)), L.tilt));
    o[1] += C.nearLift(o, f, c.fovY, Render.W / Render.H, c.near, 0.05, 0);
    Render.setCamera(o, v3.add(o, f), [0, 1, 0], c.fovY, fly || lift ? 0 : -S.lean * 0.06);
  }
  const update = G.update, reset = G.reset;
  G.reset = function (s) { Q.H = null; Q.on = false; return reset(s); };
  G.update = function (dt) { update(dt); if (L.on && (G.mode === 'run' || G.mode === 'hold') && !App.swapping && !XR.active) { if (G.mode === 'run') aim(dt); else if (L.T) aim(0); } else L.T = null; };

  // a line to say how, while the mouse is not held
  const tip = document.createElement('div'); tip.id = 'look-tip'; tip.hidden = true; document.getElementById('app').appendChild(tip);
  tip.style.cssText = 'position:absolute;left:50%;bottom:calc(var(--gb) + 8px);transform:translateX(-50%);z-index:33;pointer-events:none;padding:8px 16px;border-radius:999px;background:rgba(5,8,13,.5);color:#fff;font:500 13px var(--f-ui);letter-spacing:.06em;white-space:nowrap';
  tip.textContent = 'Haz clic para mirar con el ratón';
  let was = false;
  App.onTick.push(() => {
    const on = playing() && UI.state === 'run' && fine();
    // (taken by itself as the run begins and after the menu or the map, while the click or the key that did it still counts)
    if (on && !was) take(); if (!on && was) letGo(); was = on;
    tip.hidden = !on || held() || !canvas.requestPointerLock;
  });
  G.look = { state: L, take, letGo, turn(x, y) { L.on = true; L.yaw += x; L.pit = clamp(L.pit + y, -1.25, 0.75); }, slow: Q };
})();
