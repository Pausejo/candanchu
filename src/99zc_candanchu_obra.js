// What people built in Candanchú: the lifts with their pylons, ropes, chairs and drag poles, the belts, the huts and the village.
// Where each thing stands and the plan of each building are the real ones (OpenStreetMap); its looks are worked out here in code.
// Only over the resort, and not in the iOS and visionOS players (as the flight, 99zb_candanchu_vuelo.js).
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const R = Resort, D = CandanchuData, O = CandanchuObra, G = Game, C = Course;
  const { hypot, abs, min, max, atan2, sin, cos, PI, floor, ceil, round } = Math;
  const ground = (x, z) => R.altitude(x, z) - 2240, rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const { add, sub, mul, mad, norm, cross, len } = v3, UP = [0, 1, 0];
  // what a surface is, as the shader knows it
  const PLAIN = 0, WALL = 1, SNOW = 2, WOOD = 3, GLASS = 4, BELT = 5;
  const STEEL = rgb('#8f979c'), DARK = rgb('#2b3034'), SLATE = rgb('#3a3d42'), CONC = rgb('#8d8a84'), WHITE = [0.9, 0.92, 0.95];

  // ---------------------------------------------------------------- the lines: how high the rope runs over each pylon, and the loop it makes
  // a chairlift's rope is kept well over the snow, a drag lift's just over a skier's head; both hang a little between one pylon and the next
  const KIND = { chair_lift: { gauge: 5.0, over: 9, least: 6.2, sag: 0.016, end: 4.4, v: 2.4 }, drag_lift: { gauge: 2.4, over: 5.8, least: 4.3, sag: 0.010, end: 3.7, v: 2.8 } };
  KIND.platter = KIND.drag_lift;
  const lines = D.lifts.map(([name, type, path], at) => {
    const [seats, cap, on] = O.lifts[at], k = KIND[type]; if (!k) return { at, name, type, path, belt: true };
    const n = path.length, h = path.map(p => ground(p[0], p[1])), y = h.map((v, i) => v + (i && i < n - 1 ? k.over : k.end));
    const dirs = path.map((p, i) => { const a = path[max(0, i - 1)], b = path[min(n - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    for (let pass = 0; pass < 60; pass++) {
      let worst = 0;
      for (let i = 1; i < n; i++) {
        const [a, b] = path[i - 1], [c, d] = path[i], L = hypot(c - a, d - b); let need = 0;
        for (let s = 5; s < L; s += 5) { const t = s / L, end = (i === 1 ? s : 1e9) < 30 || (i === n - 1 ? L - s : 1e9) < 30; need = max(need, (end ? k.least * 0.66 : k.least) - (lerp(y[i - 1], y[i], t) - 4 * k.sag * L * t * (1 - t) - ground(lerp(a, c, t), lerp(b, d, t)))); }
        if (need > 0.05) { worst = max(worst, need); if (i > 1) y[i - 1] += need * 0.55; if (i < n - 1) y[i] += need * 0.55; }
      }
      if (worst < 0.1) break;
    }
    // the loop: up on the right of the line, round the top wheel, down on the left, round the bottom one
    const g = k.gauge / 2, up = [], down = [];
    for (let i = 1; i < n; i++) {
      const [a, b] = path[i - 1], [c, d] = path[i], L = hypot(c - a, d - b), m = max(4, ceil(L / 9));
      for (let j = i > 1 ? 1 : 0; j <= m; j++) { const t = j / m, e = norm([lerp(dirs[i - 1][0], dirs[i][0], t), 0, lerp(dirs[i - 1][1], dirs[i][1], t)]), x = lerp(a, c, t), z = lerp(b, d, t), yy = lerp(y[i - 1], y[i], t) - 4 * k.sag * L * t * (1 - t); up.push([x - e[2] * g, yy, z + e[0] * g]); down.push([x + e[2] * g, yy, z - e[0] * g]); }
    }
    const bend = (i, s) => { const [x, z] = path[i], [dx, dz] = dirs[i], out = []; for (let j = 1; j < 8; j++) { const a = j / 8 * PI; out.push([x + s * (-dz * cos(a) + dx * sin(a)) * g, y[i], z + s * (dx * cos(a) + dz * sin(a)) * g]); } return out; };
    const loop = [...up, ...bend(n - 1, 1), ...down.reverse(), ...bend(0, -1)]; loop.push(loop[0]);
    const S = [0]; for (let i = 1; i < loop.length; i++) S.push(S[i - 1] + len(sub(loop[i], loop[i - 1])));
    const total = S[S.length - 1], gap = total / max(2, round(total / (seats * 3600 / cap * k.v)));      // (as far apart as the people it carries an hour ask for)
    return { at, name, type, path, k, seats, on, y, h, dirs, loop, S, total, gap, upLen: S[up.length - 1], phase: at * 3.7 % gap, v: k.v, chair: type === 'chair_lift' };
  });
  // a point of the loop, s metres along it: [x, y, z, which way it goes (x, z)]. `hint`: the stretch to start looking from
  function along(l, s, hint) {
    s = (s % l.total + l.total) % l.total; let i = hint && l.S[hint - 1] <= s ? hint : 1; while (i < l.S.length - 1 && l.S[i] < s) i++;
    const a = l.loop[i - 1], b = l.loop[i], d = l.S[i] - l.S[i - 1] || 1, t = (s - l.S[i - 1]) / d, w = hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return { p: v3.lerp(a, b, t), dx: (b[0] - a[0]) / w, dz: (b[2] - a[2]) / w, rise: (b[1] - a[1]) / w, i };
  }

  // ---------------------------------------------------------------- what stands in the way: the pylons' feet and the buildings' walls
  const grid = new Map(), CELL = 24, put = (o, x0, x1, z0, z1) => { for (let i = floor(x0 / CELL); i <= floor(x1 / CELL); i++) for (let j = floor(z0 / CELL); j <= floor(z1 / CELL); j++) { const k = i * 4096 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); } };
  const post = (x, z, r, top) => put({ x, z, r, top }, x - 4, x + 4, z - 4, z + 4);
  for (const l of lines) if (!l.belt) l.path.forEach(([x, z], i) => post(x, z, i && i < l.path.length - 1 ? l.chair ? 0.5 : 0.3 : l.chair ? 0.9 : 0.4, l.y[i] + 1));
  for (const [, kind, levels, p] of O.houses) { const X = p.map(q => q[0]), Z = p.map(q => q[1]); put({ p, top: max(...p.map(q => ground(q[0], q[1]))) + (kind === 'hut' ? 3.6 : levels * 2.9 + 3.5) }, min(...X) - 4, max(...X) + 4, min(...Z) - 4, max(...Z) + 4); }
  // how far (x, z) is from the outside of `o`, negative inside, and the way out
  function apart(o, x, z) {
    if (!o.p) { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz) || 1e-6; return { d: d - o.r, nx: dx / d, nz: dz / d }; }
    let inside = false, best = 1e9, nx = 0, nz = 0; const p = o.p;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [a, b] = p[j], [c, d] = p[i]; if ((b > z) !== (d > z) && x < (a - c) * (z - d) / (b - d) + c) inside = !inside;
      const ex = c - a, ez = d - b, L = ex * ex + ez * ez || 1, t = clamp(((x - a) * ex + (z - b) * ez) / L, 0, 1), qx = x - a - ex * t, qz = z - b - ez * t, q = hypot(qx, qz);
      if (q < best) { best = q; const l = Math.sqrt(L); if (q > 1e-4 && t > 0 && t < 1 || q < 1e-4) { nx = ez / l; nz = -ex / l; } else { nx = qx / q; nz = qz / q; } }
    }
    return { d: inside ? -best : best, nx, nz };
  }
  function nearest(x, z) { let b = null; for (const o of grid.get(floor(x / CELL) * 4096 + floor(z / CELL)) || []) { const q = apart(o, x, z); if (!b || q.d < b.d) { b = q; b.top = o.top; } } return b; }
  // (pushed out of one wall and into the next, where two buildings meet, it is asked again)
  R.hit = (x, z, out) => {
    let hit = false;
    for (let i = 0; i < 6; i++) { const q = nearest(x, z); if (!q || q.d >= 0.34) break; hit = true; out.nx = q.nx; out.nz = q.nz; x += q.nx * (0.36 - q.d); z += q.nz * (0.36 - q.d); out.top = max(q.top, i ? out.top : -1e9); }
    if (hit) { out.x = x; out.z = z; out.h = ground(x, z); } return hit;
  };
  // the nearest place to (x, z) with room round it, to set a skier down
  R.free = (x, z, room = 3) => { for (let i = 0; i < 12; i++) { const q = nearest(x, z); if (!q || q.d >= room) break; x += q.nx * (room - q.d + 0.1); z += q.nz * (room - q.d + 0.1); } return [x, z]; };

  // ---------------------------------------------------------------- shapes
  let V, I, parts;             // the vertices (13 numbers each: place, normal, uv + what it is + a number of its own, colour), and where each thing's triangles are
  const vert = (p, n, u, v, mat, seed, c) => V.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, mat, seed, c[0], c[1], c[2]);
  function face(q, mat, col, uv, seed = 0) {          // a flat face of three or four corners
    const o = V.length / 13, n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0]))); q.forEach((p, i) => vert(p, n, uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, mat, seed, col));
    I.push(o, o + 1, o + 2); if (q.length > 3) I.push(o, o + 2, o + 3);
  }
  function box(c, X, Y, Z, mat, col, skip) {          // X, Y, Z: from its middle to its sides
    const k = (a, b, d) => [0, 1, 2].map(i => c[i] + X[i] * a + Y[i] * b + Z[i] * d);
    const w = 2 * len(X), h = 2 * len(Y), t = 2 * len(Z), q = (a, b, u, v) => [[0, 0], [u, 0], [u, v], [0, v]];
    face([k(-1, -1, 1), k(1, -1, 1), k(1, 1, 1), k(-1, 1, 1)], mat, col, q(0, 0, w, h)); face([k(1, -1, -1), k(-1, -1, -1), k(-1, 1, -1), k(1, 1, -1)], mat, col, q(0, 0, w, h));
    face([k(1, -1, 1), k(1, -1, -1), k(1, 1, -1), k(1, 1, 1)], mat, col, q(0, 0, t, h)); face([k(-1, -1, -1), k(-1, -1, 1), k(-1, 1, 1), k(-1, 1, -1)], mat, col, q(0, 0, t, h));
    face([k(-1, 1, 1), k(1, 1, 1), k(1, 1, -1), k(-1, 1, -1)], mat, col); if (!skip) face([k(-1, -1, -1), k(1, -1, -1), k(1, -1, 1), k(-1, -1, 1)], mat, col);
  }
  function tube(a, b, ra, rb, n, col, cap) {
    const d = norm(sub(b, a)), x = norm(cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : UP)), y = cross(d, x), o = V.length / 13;
    for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI, m = add(mul(x, cos(t)), mul(y, sin(t))); vert(mad(a, m, ra), m, 0, 0, PLAIN, 0, col); vert(mad(b, m, rb), m, 0, 0, PLAIN, 0, col); if (i) { const k = o + i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); } }
    if (cap) { const c = V.length / 13; vert(b, d, 0, 0, PLAIN, 0, col); for (let i = 0; i <= n; i++) { const t = i / n * 2 * PI; vert(mad(b, add(mul(x, cos(t)), mul(y, sin(t))), rb), d, 0, 0, PLAIN, 0, col); if (i) I.push(c, c + i, c + i + 1); } }
  }
  const slab = (q, th, mat, col) => {          // a sheet with thickness, over the four corners q
    const n = norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))), m = mul(n, (n[1] < 0 ? -1 : 1) * th), t = q.map(p => add(p, m)); face(t, mat, col); face([...q].reverse(), mat, col);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([q[i], q[j], t[j], t[i]], mat, col); }
  };
  // one thing: its triangles are drawn while it is within `far` metres, and cast a shadow while the skier is close
  function part(x, y, z, r, far, make) { const a = I.length; make(); if (I.length > a) parts.push({ a, n: I.length - a, x, y, z, r, far }); }

  // ---------------------------------------------------------------- buildings
  const PLASTER = ['#cfc6b6', '#dedad1', '#bfae98', '#aaa59c', '#c9b8a8'].map(rgb), TIMBER = ['#6b5443', '#7a6452', '#54443a'].map(rgb);
  function ears(p) {          // a plan of any shape cut into triangles
    const id = p.map((_, i) => i), out = [], area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); let guard = 400;
    while (id.length > 3 && guard--) for (let i = 0; i < id.length; i++) {
      const a = p[id[(i + id.length - 1) % id.length]], b = p[id[i]], c = p[id[(i + 1) % id.length]]; if (area(a, b, c) <= 0) continue;
      if (id.some(k => { const q = p[k]; return q !== a && q !== b && q !== c && area(a, b, q) >= 0 && area(b, c, q) >= 0 && area(c, a, q) >= 0; })) continue;
      out.push([a, b, c]); id.splice(i, 1); break;
    }
    out.push(id.slice(0, 3).map(k => p[k])); return out;
  }
  function house([name, kind, levels, plan], at) {
    const hut = kind === 'hut', block = kind === 'block', seed = hash2(at, 71), n = plan.length; let p = plan;
    if (n === 4 && hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) < hypot(p[2][0] - p[1][0], p[2][1] - p[1][1])) p = [p[1], p[2], p[3], p[0]];      // (the ridge runs the long way)
    const gs = p.map(q => ground(q[0], q[1])), lo = min(...gs), hi = max(...gs), mean = gs.reduce((s, v) => s + v, 0) / n, fl = max(mean, hi - (hut ? 0.5 : 1.6)), H = fl + (hut ? 2.7 : levels * 2.9 + 0.35), foot = lo - 3;
    const cx = p.reduce((s, q) => s + q[0], 0) / n, cz = p.reduce((s, q) => s + q[1], 0) / n, rad = max(...p.map(q => hypot(q[0] - cx, q[1] - cz))) + 6;
    const small = min(hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), hypot(p[2][0] - p[1][0], p[2][1] - p[1][1])), at3 = (q, y) => [q[0], y, q[1]];
    const wall = hut ? TIMBER[floor(seed * 3)] : PLASTER[floor(seed * 5)], clad = hut ? WOOD : WALL;
    part(cx, (fl + H) / 2, cz, rad + (H - fl) / 2, 6000, () => {
      for (let i = 0; i < n; i++) {
        const a = p[i], b = p[(i + 1) % n], L = hypot(b[0] - a[0], b[1] - a[1]), bays = hut ? L : max(1, round(L / (block ? 3.1 : 2.8))), v = y => hut ? y - fl : (y - fl) / 2.9;
        face([at3(a, foot), at3(b, foot), at3(b, H), at3(a, H)], clad, wall, [[0, v(foot)], [bays, v(foot)], [bays, v(H)], [0, v(H)]], seed);
        // a hut has a window to each wall it fits in, and a door on one
        if (hut && L > 1.5) {
          const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ox = uz * 0.03, oz = -ux * 0.03, pane = (s0, s1, y0, y1, mat, col, e = 1) => face([[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([s, y]) => [a[0] + ux * s + ox * e, fl + y, a[1] + uz * s + oz * e]), mat, col, null, seed);
          const door = i === floor(seed * 4) % n && L > 2.4, w = min(L * 0.5, 2.2), m = door ? L * 0.66 : L / 2, ww = door ? min(w, L * 0.42) : w;
          pane(m - ww / 2 - 0.08, m + ww / 2 + 0.08, 0.97, 2.03, PLAIN, WHITE); pane(m - ww / 2, m + ww / 2, 1.05, 1.95, GLASS, DARK, 1.6);
          if (door) { const s = L * 0.22; pane(s - 0.5, s + 0.5, -0.3, 2.05, PLAIN, WHITE); pane(s - 0.42, s + 0.42, -0.3, 1.97, PLAIN, rgb('#274a63'), 1.6); }
        }
      }
      if (n === 4) {
        // a pitched roof, its eaves well out, with the winter's snow on it
        const rise = small / 2 * (hut ? 0.42 : 0.62), ov = hut ? 0.4 : 0.8, u = norm([p[1][0] - p[0][0], 0, p[1][1] - p[0][1]]), mid = (a, b) => [(a[0] + b[0]) / 2, H + rise, (a[1] + b[1]) / 2], r1 = mid(p[1], p[2]), r0 = mid(p[3], p[0]);
        face([at3(p[1], H), at3(p[2], H), r1], hut ? WOOD : PLAIN, wall, [[0, 0], [small, 0], [small / 2, rise]], seed); face([at3(p[3], H), at3(p[0], H), r0], hut ? WOOD : PLAIN, wall, [[0, 0], [small, 0], [small / 2, rise]], seed);
        for (const [a, b, ra, rb, s] of [[p[0], p[1], r0, r1, -1], [p[2], p[3], r1, r0, 1]]) {
          const A = at3(a, H), B = at3(b, H), dn = norm(sub(A, ra)), su = -s, e0 = mad(mad(A, dn, ov), u, -su * ov), e1 = mad(mad(B, dn, ov), u, su * ov), t1 = mad(rb, u, su * ov), t0 = mad(ra, u, -su * ov);
          slab([e0, e1, t1, t0], 0.16, PLAIN, SLATE);
          let nn = norm(cross(sub(e1, e0), sub(t0, e0))); if (nn[1] < 0) nn = mul(nn, -1); const li = 0.17, inn = (q, k, w) => add(mad(mad(q, dn, -k), u, w), mul(nn, li));
          slab([inn(e0, 0.22, su * 0.1), inn(e1, 0.22, -su * 0.1), inn(t1, -0.06, -su * 0.1), inn(t0, -0.06, su * 0.1)], hut ? 0.30 : 0.42, SNOW, WHITE);
        }
        if (!hut) { const c = v3.lerp(r0, r1, 0.25 + 0.5 * seed), w = mul([-u[2], 0, u[0]], 0.45); box(add(c, [0, 0.5, 0]), mul(u, 0.7), [0, 1.3, 0], w, PLAIN, CONC); box(add(c, [0, 1.92, 0]), mul(u, 0.8), [0, 0.12, 0], mul(w, 1.15), SNOW, WHITE); }
      } else {
        // any other plan: a flat roof with a dark edge, and the snow lying on it
        const out = (k, y) => p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], e = norm([q[0] - a[0], 0, q[1] - a[1]]), f = norm([b[0] - q[0], 0, b[1] - q[1]]), m = norm([e[2] + f[2], 0, -e[0] - f[0]]), s = k / max(0.4, m[0] * f[2] - m[2] * f[0]); return [q[0] + m[0] * s, y, q[1] + m[2] * s]; });
        const ring = (a, b, mat, col) => a.forEach((q, i) => { const j = (i + 1) % n; face([q, a[j], b[j], b[i]], mat, col); });
        const e0 = out(0.45, H - 0.15), e1 = out(0.45, H + 0.25), s0 = out(0.35, H + 0.25), s1 = out(0.22, H + 0.72); ring(p.map(q => at3(q, H - 0.15)), e0, PLAIN, SLATE); ring(e0, e1, PLAIN, SLATE); ring(s0, s1, SNOW, WHITE); ring(e1, s0, PLAIN, SLATE);
        for (const t of ears(p)) face(t.map(q => { const i = p.indexOf(q); return s1[i]; }), SNOW, WHITE);
      }
    });
  }

  // ---------------------------------------------------------------- pylons, stations and belts
  const wheels = (c, f, side, n, r, gapW) => { for (let i = 0; i < n; i++) { const q = mad(c, f, (i - (n - 1) / 2) * gapW); tube(mad(q, side, -0.06), mad(q, side, 0.06), r, r, 8, DARK, true); } };
  const PAINT = { 4: rgb('#1f5d8c'), 3: rgb('#8a3b36'), 2: rgb('#d08a1e'), 1: rgb('#3c6e57') };
  function pylon(l, i) {
    const [x, z] = l.path[i], [dx, dz] = l.dirs[i], h = l.h[i], y = l.y[i], g = l.k.gauge / 2, ch = l.chair, side = [-dz, 0, dx], f = norm([dx, (l.y[min(i + 1, l.y.length - 1)] - l.y[max(0, i - 1)]) / (hypot(l.path[min(i + 1, l.path.length - 1)][0] - l.path[max(0, i - 1)][0], l.path[min(i + 1, l.path.length - 1)][1] - l.path[max(0, i - 1)][1]) || 1), dz]), top = y - (ch ? 0.42 : 0.28), P = k => [x, k, z];
    part(x, (h + y) / 2, z, (y - h) / 2 + 4, 4000, () => {
      tube(P(h - 2), P(top), ch ? 0.36 : 0.17, ch ? 0.24 : 0.12, ch ? 12 : 8, STEEL);
      box(P(top), mul(side, g + 0.35), [0, ch ? 0.16 : 0.08, 0], [dx * (ch ? 0.15 : 0.07), 0, dz * (ch ? 0.15 : 0.07)], PLAIN, STEEL);
      for (const s of [-1, 1]) box([x + side[0] * g * s, y - 0.2, z + side[2] * g * s], mul(side, 0.05), [0, 0.09, 0], mul(f, ch ? 1.35 : 0.5), PLAIN, DARK);
    });
    // what is only seen from close by
    part(x, (h + y) / 2, z, (y - h) / 2 + 4, 260, () => {
      box(P(h), mul(side, ch ? 0.75 : 0.4), [0, 0.28, 0], [dx * (ch ? 0.75 : 0.4), 0, dz * (ch ? 0.75 : 0.4)], PLAIN, CONC);
      for (const s of [-1, 1]) {
        const c = [x + side[0] * g * s, y - 0.13, z + side[2] * g * s]; wheels(c, f, side, ch ? 6 : 2, ch ? 0.17 : 0.13, ch ? 0.44 : 0.5);
        if (ch) tube([x + side[0] * g * s * 0.72, top, z + side[2] * g * s * 0.72], [x + side[0] * g * s * 0.72, top + 1.25, z + side[2] * g * s * 0.72], 0.05, 0.05, 5, STEEL);
      }
      if (ch) {
        box(P(top + 1.25), mul(side, g * 0.95), [0, 0.05, 0], [dx * 0.05, 0, dz * 0.05], PLAIN, STEEL);
        const q = k => [x - dx * 0.52, k, z - dz * 0.52]; for (const s of [-1, 1]) tube(add(q(h), mul(side, 0.2 * s)), add(q(top), mul(side, 0.2 * s)), 0.022, 0.022, 4, STEEL);
        for (let k = h + 0.5; k < top; k += 0.4) box(q(k), mul(side, 0.2), [0, 0.014, 0], [dx * 0.014, 0, dz * 0.014], PLAIN, STEEL);
        // its number, on a plate that faces down the line
        box([x - dx * 0.40, h + 3.1, z - dz * 0.40], mul(side, 0.3), [0, 0.22, 0], [dx * 0.02, 0, dz * 0.02], PLAIN, PAINT[l.seats]);
      }
    });
  }
  function station(l, i) {
    const [x, z] = l.path[i], s = i ? 1 : -1, dx = l.dirs[i][0] * s, dz = l.dirs[i][1] * s, h = l.h[i], y = l.y[i], g = l.k.gauge / 2, side = [-dz, 0, dx], f = [dx, 0, dz], P = (a, k, b) => [x + dx * a + side[0] * b, k, z + dz * a + side[2] * b];      // (f: away from the line)
    part(x, (h + y) / 2, z, 8, 4000, () => {
      // the wheel the rope turns about, flat on its post
      for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * PI, b = (k + 1) / 24 * 2 * PI, q = (t, r, yy) => P(sin(t) * r, yy, cos(t) * r); for (const [r0, y0, r1, y1] of [[g, y - 0.09, g, y + 0.09], [g - 0.2, y + 0.09, g, y + 0.09], [g - 0.2, y - 0.09, g, y - 0.09]]) face([q(a, r0, y0), q(b, r0, y0), q(b, r1, y1), q(a, r1, y1)], PLAIN, DARK); }
      for (let k = 0; k < 3; k++) { const a = k / 3 * PI; box(P(0, y, 0), mul(add(mul(f, sin(a)), mul(side, cos(a))), g - 0.1), [0, 0.06, 0], mul(add(mul(f, cos(a)), mul(side, -sin(a))), 0.09), PLAIN, DARK); }
      tube(P(0, h - 2, 0), P(0, y + 0.3, 0), l.chair ? 0.5 : 0.2, l.chair ? 0.42 : 0.16, 12, STEEL);
      if (l.chair) {
        // the machinery under its cover, over the wheel, and the beam that carries it to a second leg
        box(P(-1.1, y + 0.62, 0), mul(f, 2.7), [0, 0.2, 0], mul(side, 0.28), PLAIN, STEEL); tube(P(-3.4, h - 2, 0), P(-3.4, y + 0.5, 0), 0.3, 0.26, 10, STEEL);
        box(P(-0.3, y + 1.35, 0), mul(f, 2.5), [0, 0.56, 0], mul(side, 1.25), PLAIN, PAINT[l.seats]); box(P(-0.3, y + 2.05, 0), mul(f, 2.45), [0, 0.15, 0], mul(side, 1.2), SNOW, WHITE);
        box(P(-0.3, y + 1.35, 0), mul(f, 2.52), [0, 0.1, 0], mul(side, 1.27), PLAIN, WHITE);
      } else box(P(0, y + 0.55, 0), mul(f, 0.55), [0, 0.28, 0], mul(side, 0.4), PLAIN, PAINT[1]);
    });
  }
  function belt(l) {
    const [[a, b], [c, d]] = [l.path[0], l.path[l.path.length - 1]], L = hypot(c - a, d - b), dx = (c - a) / L, dz = (d - b) / L, side = [-dz, 0, dx], n = ceil(L / 2), q = (t, k, up) => { const x = a + dx * t + side[0] * k, z = b + dz * t + side[2] * k; return [x, ground(a + dx * t, b + dz * t) + up, z]; };
    part((a + c) / 2, ground((a + c) / 2, (b + d) / 2), (b + d) / 2, L / 2 + 4, 2500, () => {
      for (let i = 0; i < n; i++) {
        const t = i / n * L, u = (i + 1) / n * L; face([q(t, -0.35, 0.2), q(t, 0.35, 0.2), q(u, 0.35, 0.2), q(u, -0.35, 0.2)], BELT, DARK, [[0, t], [1, t], [1, u], [0, u]]);
        for (const s of [-1, 1]) { const o = k => k * s; face([q(t, o(0.35), 0.28), q(u, o(0.35), 0.28), q(u, o(0.62), 0.28), q(t, o(0.62), 0.28)], PLAIN, STEEL); face([q(t, o(0.62), 0.28), q(u, o(0.62), 0.28), q(u, o(0.62), -0.6), q(t, o(0.62), -0.6)], PLAIN, STEEL); }
      }
      for (const t of [0.2, L - 0.2]) box(q(t, 0, 0.1), mul(side, 0.75), [0, 0.22, 0], [dx * 0.5, 0, dz * 0.5], PLAIN, PAINT[2]);
    });
  }

  // ---------------------------------------------------------------- what hangs from the rope (x to its right, y up, z the way it goes; the grip at the origin)
  const HANG = 2.75;           // m from a chair's rope down to its seat
  const KINDS = { 2: 0, 3: 1, 4: 2, 1: 3 }, carriers = [];
  function chair(seats) {
    const w = seats * 0.27, pad = PAINT[seats], bar = (a, b, r) => tube(a, b, r, r, 6, STEEL), y = -HANG;
    box([0, -0.05, 0], [0.07, 0, 0], [0, 0.09, 0], [0, 0, 0.2], PLAIN, DARK); bar([0, -0.1, 0], [0, -0.75, -0.12], 0.038); bar([0, -0.75, -0.12], [0, y + 0.95, -0.30], 0.038); bar([-w, y + 0.95, -0.30], [w, y + 0.95, -0.30], 0.032);
    for (const s of [-1, 1]) { bar([w * s, y + 0.95, -0.30], [w * s, y + 0.02, -0.20], 0.028); bar([w * s, y + 0.02, -0.20], [w * s, y + 0.02, 0.28], 0.028); bar([w * s, y + 0.30, -0.22], [w * s, y + 0.30, 0.16], 0.022); }
    for (let i = 0; i < seats; i++) { const x = (i - (seats - 1) / 2) * 0.54; box([x, y + 0.03, 0.04], [0.245, 0, 0], [0, 0.035, 0], [0, -0.012, 0.23], PLAIN, pad); box([x, y + 0.33, -0.235], [0.245, 0, 0], [0, 0.23, -0.04], [0, 0.005, 0.028], PLAIN, pad); }
    // the safety bar, swung up out of the way
    for (const s of [-1, 1]) bar([w * s, y + 0.82, -0.28], [w * s, y + 1.12, 0.30], 0.018); bar([-w, y + 1.12, 0.30], [w, y + 1.12, 0.30], 0.018);
  }
  function platter() { box([0, -0.02, 0], [0.04, 0, 0], [0, 0.07, 0], [0, 0, 0.12], PLAIN, DARK); tube([0, -0.05, 0], [0, -0.5, 0], 0.045, 0.045, 7, DARK); tube([0, -0.5, 0], [0, -2.82, 0], 0.014, 0.014, 5, STEEL); tube([0, -2.82, 0], [0, -2.88, 0], 0.15, 0.15, 12, DARK, true); tube([0, -2.83, 0], [0, -2.82, 0], 0.15, 0.15, 12, DARK, true); }

  // ---------------------------------------------------------------- shaders
  const ATT = { attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['uv', 'vec4f'], ['col', 'vec3f']] }, INST = { instanced: true, attrs: [['i0', 'vec4f'], ['i1', 'vec4f']] };
  const HANG_SSL = `
  struct HangV { wp: vec3f, n: vec3f, }
  // i0: where the grip is and which way it goes; i1: how far it trails back, how long it is drawn out, how far it swings to the side
  fn hangVertex(p: vec3f, m: vec3f, i0: vec4f, i1: vec4f) -> HangV { var o: HangV;
    let cy: f32 = cos(i0.w); let sy: f32 = sin(i0.w); let ct: f32 = cos(i1.x); let st: f32 = sin(i1.x); let cs: f32 = cos(i1.z); let ss: f32 = sin(i1.z);
    let y: f32 = p.y * i1.y; let a: vec3f = vec3f(p.x, y * ct - p.z * st, y * st + p.z * ct); let b: vec3f = vec3f(m.x, m.y * ct - m.z * st, m.y * st + m.z * ct);
    let q: vec3f = vec3f(a.x * cs - a.y * ss, a.x * ss + a.y * cs, a.z); let k: vec3f = vec3f(b.x * cs - b.y * ss, b.x * ss + b.y * cs, b.z);
    o.wp = i0.xyz + vec3f(q.x * cy + q.z * sy, q.y, q.x * sy - q.z * cy); o.n = vec3f(k.x * cy + k.z * sy, k.y, k.x * sy - k.z * cy); return o; }
  `;
  const OUT = `v.nrm = n; v.uv = a.uv; v.col = a.col; v.wp = wp; v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  const FS = `
  fn slot(x: f32, a: f32, b: f32, w: f32) -> f32 { return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
  fn frag(v: VOut) -> FOut { var o: FOut;
    let toC: vec3f = U.camPos.xyz - v.wp; let dist: f32 = length(toC); let E: vec3f = toC / dist; let L: vec3f = U.sunDir.xyz;
    var N: vec3f = normalize(v.nrm); if (dot(N, E) < 0.0) { N = -N; }
    let m: i32 = i32(floor(v.uv.z + 0.5)); let sh: f32 = shadowAt(v.wp + N * 0.06, 0.0016);
    if (m == 2) { o.color = vec4f(applyFog(gateSnow(N, E, sh, 0.9) + vec3f(0.9) * lampLight(v.wp) * saturate(dot(N, normalize(U.lamp.xyz - v.wp)) + 0.1), v.wp), 1.0); return o; }
    let night: f32 = 1.0 - smoothstep(-0.05, 0.05, M.off.w);
    var alb: vec3f = v.col; var glass: f32 = 0.0; var glow: f32 = 0.0; let aa: f32 = clamp(dist * 0.0005, 0.008, 0.5);
    if (m == 1) {
      let c: vec2f = floor(v.uv.xy); let f: vec2f = v.uv.xy - c; let r: f32 = hash21(c + vec2f(floor(v.uv.w * 977.0), 3.0));
      let far: f32 = smoothstep(0.12, 0.45, aa);
      // a wooden balcony to every other bay, a stone foot, and the windows
      let bal: f32 = step(1.0, v.uv.y) * step(0.45, v.uv.w) * slot(f.y, 0.02, 0.30, aa) * mix(step(0.5, fract(c.x * 0.5)), 0.5, far);
      alb = mix(alb, vec3f(0.16, 0.085, 0.04) * (0.8 + 0.4 * step(0.5, fract(v.uv.x * 9.0))), bal);
      alb = mix(alb, vec3f(0.21, 0.20, 0.185) * (0.75 + 0.5 * hash21(floor(v.uv.xy * vec2f(5.0, 9.0)))), 1.0 - smoothstep(-0.02, 0.02, v.uv.y - 0.06));
      let win: f32 = slot(f.x, 0.27, 0.73, aa) * slot(f.y, 0.31, 0.80, aa) * step(0.0, v.uv.y);
      let sash: f32 = slot(f.x, 0.22, 0.78, aa) * slot(f.y, 0.27, 0.84, aa) * step(0.0, v.uv.y) * (1.0 - win) * (1.0 - far);
      alb = mix(alb, vec3f(0.62, 0.60, 0.56), 0.6 * sash); glass = win * (1.0 - bal); glow = step(0.52, r) * (0.5 + 0.5 * fract(r * 7.0));
    }
    if (m == 3) { let b: f32 = fract(v.uv.x * 6.0); alb = alb * (0.78 + 0.34 * hash11(floor(v.uv.x * 6.0) + v.uv.w * 90.0)) * (1.0 - 0.5 * (1.0 - slot(b, 0.06, 0.94, 0.04 + aa)) * (1.0 - smoothstep(0.02, 0.1, aa))); }
    if (m == 4) { glass = 1.0; glow = 0.9; }
    if (m == 5) { alb = alb * (0.7 + 0.8 * slot(fract(v.uv.y * 1.6 - U.camPos.w * 1.1), 0.0, 0.16, 0.05)); }
    let ndl: f32 = saturate(dot(N, L)); let amb: vec3f = U.ambSky.rgb * (0.62 + 0.45 * N.y) + U.ambGnd.rgb * (0.55 - 0.45 * N.y) + twiLight(N);
    var col: vec3f = alb * (U.sunCol.rgb * ndl * sh + amb + lampLight(v.wp) * saturate(dot(N, normalize(U.lamp.xyz - v.wp)) * 0.7 + 0.3));
    col += U.sunCol.rgb * (0.05 * sh * pow(max(dot(N, normalize(E + L)), 0.0), 40.0) * step(f32(m), 0.5));
    if (glass > 0.0) {
      let q: vec3f = reflect(-E, N); let fr: f32 = 0.10 + 0.70 * pow(1.0 - saturate(dot(N, E)), 4.0);
      let g: vec3f = vec3f(0.018, 0.024, 0.03) * amb + skyLut(normalize(vec3f(q.x, abs(q.y) + 0.06, q.z))) * fr;
      col = mix(col, g + vec3f(1.0, 0.60, 0.26) * (night * glow * 1.1), glass);
    }
    o.color = vec4f(applyFog(col, v.wp), 1.0); return o; }`;
  // a rope is thinner than a pixel from a few metres off: it is drawn a pixel wide, and as faint as that makes it
  const ROPE_VS = `fn vert(a: VIn) -> VOut { var v: VOut;
    let c: vec3f = a.c + M.off.xyz; let e: vec3f = U.camPos.xyz - c; let d: f32 = length(e); let px: f32 = 2.0 * d * U.camRight.w * U.res.w; let w: f32 = max(0.018, 0.6 * px);
    let wp: vec3f = c + normalize(cross(a.s.xyz, e)) * (a.s.w * w); v.wp = wp; v.k = vec4f(a.s.w, max(0.30, sqrt(0.018 / w)) * (1.0 - smoothstep(900.0, 2200.0, d)), 0.0, 0.0); v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  const ROPE_FS = `fn frag(v: VOut) -> FOut { var o: FOut; let al: f32 = v.k.y * (1.0 - smoothstep(0.6, 1.0, abs(v.k.x))); let col: vec3f = applyFog(vec3f(0.035, 0.038, 0.042) * (U.ambSky.rgb + U.sunCol.rgb * 0.3), v.wp); o.color = vec4f(col * al, al); return o; }`;

  // ---------------------------------------------------------------- made once, when the resort is first shown
  let gfx, ready = false, vb, ib, hvb, hib, rvb, rib, ropeN, inst, pipe, pipeSh, pipeHang, pipeHangSh, pipeRope;
  const MAX = 400, IN = new Float32Array(MAX * 8), count = [0, 0, 0, 0];
  async function build() {
    gfx = App.gfx; V = []; I = []; parts = [];
    O.houses.forEach(house); for (const l of lines) if (l.belt) belt(l); else l.path.forEach((_, i) => i === 0 || i === l.path.length - 1 ? station(l, i) : l.on[i] === '1' && pylon(l, i));
    vb = gfx.buffer(new Float32Array(V), 'vertex'); ib = gfx.buffer(new Uint32Array(I), 'index'); R.built = { tris: I.length / 3, parts: parts.length };
    V = []; I = []; for (const make of [() => chair(2), () => chair(3), () => chair(4), platter]) { const a = I.length; make(); carriers.push({ a, n: I.length - a }); }
    hvb = gfx.buffer(new Float32Array(V), 'vertex'); hib = gfx.buffer(new Uint32Array(I), 'index'); V = I = null;
    const W = [], J = []; for (const l of lines) if (!l.belt) for (let i = 1; i < l.loop.length; i++) { const a = l.loop[i - 1], b = l.loop[i], d = norm(sub(b, a)), o = W.length / 7; for (const [p, e] of [[a, -1], [a, 1], [b, -1], [b, 1]]) W.push(...p, ...d, e); J.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    rvb = gfx.buffer(new Float32Array(W), 'vertex'); rib = gfx.buffer(new Uint32Array(J), 'index'); ropeN = J.length; inst = count.map(() => gfx.buffer(IN, 'vertex', true));
    const lib = [SL.common, SL.hash, SL.fog, SL.shadow, SL.tonemap, GATE_SSL], vary = { wp: 'vec3f', nrm: 'vec3f', uv: 'vec4f', col: 'vec3f' }, textures = { tShadow: 'shadow', tSky: '2d' }, uniforms = { off: 'vec4f' };
    const still = `let wp: vec3f = a.pos + M.off.xyz; let n: vec3f = a.nrm; `, hung = `let h: HangV = hangVertex(a.pos, a.nrm, a.i0, a.i1); let wp: vec3f = h.wp; let n: vec3f = h.n; `, dark = { colorFormat: null, cull: 'none', depthBias: 2, depthBiasSlope: 2.5, varyings: {}, uniforms, textures: {}, fs: null }, sun = `v.clip = U.shadowVP * vec4f(wp, 1.0); return v; }`, head = 'fn vert(a: VIn) -> VOut { var v: VOut; ';
    pipe = gfx.pipeline({ name: 'candObra', lib, cull: 'none', buffers: [ATT], varyings: vary, uniforms, textures, vs: head + still + OUT, fs: FS });
    pipeHang = gfx.pipeline({ name: 'candSilla', lib: [...lib, HANG_SSL], cull: 'none', buffers: [ATT, INST], varyings: vary, uniforms, textures, vs: head + hung + OUT, fs: FS });
    pipeSh = gfx.pipeline(Object.assign({ name: 'candObraSombra', lib: [SL.common], buffers: [ATT], vs: head + still + sun }, dark)); pipeHangSh = gfx.pipeline(Object.assign({ name: 'candSillaSombra', lib: [SL.common, HANG_SSL], buffers: [ATT, INST], vs: head + hung + sun }, dark));
    pipeRope = gfx.pipeline({ name: 'candCable', lib: [SL.common, SL.hash, SL.fog], cull: 'none', blend: 'premul', depthWrite: false, depthFunc: 'lequal', buffers: [{ attrs: [['c', 'vec3f'], ['s', 'vec4f']] }], varyings: { wp: 'vec3f', k: 'vec4f' }, uniforms, textures: { tSky: '2d' }, vs: ROPE_VS, fs: ROPE_FS });
    for (const p of [pipe, pipeHang, pipeSh, pipeHangSh, pipeRope]) if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p);
    Render.passes.opaque.push(r => draw(r, false)); Render.passes.shadow.push(r => draw(r, true)); Render.passes.transparent.push(r => { if (R.active) gfx.draw(pipeRope, { u: { off: offset(r) }, tex: { tSky: Sky.lut }, vb: [rvb], ib: rib, count: ropeN }); });
    ready = true;
  }
  const offset = r => [-r.origin[0], -r.origin[1], -r.origin[2], Sky.sunElev];          // (the last: how high the sun stands, for the windows)
  function draw(r, shadow) {
    if (!R.active) return;
    const u = { off: offset(r) }, tex = shadow ? {} : { tShadow: r.shadowTex, tSky: Sky.lut }, c = Render.cam, s = G.root.pos, P = shadow ? pipeSh : pipe; let a = -1, n = 0;
    // (neighbours in the list that are both wanted go in one call)
    const flush = () => { if (n) gfx.draw(P, { u, tex, vb: [vb], ib, first: a, count: n }); n = 0; };
    for (const p of parts) {
      let on; if (shadow) on = hypot(p.x - s[0], p.z - s[2]) < 70 + p.r; else { const x = p.x - c.pos[0], y = p.y - c.pos[1], z = p.z - c.pos[2], d = hypot(x, y, z); on = d < p.far && (d < p.r * 2 || x * c.fwd[0] + y * c.fwd[1] + z * c.fwd[2] > -p.r); }
      if (on && n && a + n === p.a) n += p.n; else { flush(); if (on) { a = p.a; n = p.n; } }
    }
    flush();
    carriers.forEach((k, i) => { if (count[i]) gfx.draw(shadow ? pipeHangSh : pipeHang, { u, tex, vb: [hvb, inst[i]], ib: hib, first: k.a, count: k.n, instances: count[i] }); });
  }

  // ---------------------------------------------------------------- the lines running, and a ride on one of them
  let ride = null;             // { l: the line, s: where along its loop the carrier is }
  function run(dt) {
    const o = Render.origin, c = Render.cam.pos;
    for (const l of lines) if (!l.belt) l.phase = (l.phase + (ride && ride.l === l ? ride.v : l.v) * dt) % l.gap;
    for (let k = 0; k < 4; k++) {
      let n = 0;
      for (const l of lines) if (!l.belt && KINDS[l.seats] === k) {
        const far = l.chair ? 1300 : 600; let hint = 1;
        for (let s = l.phase; s < l.total && n < MAX; s += l.gap) {
          const q = along(l, s, hint); hint = q.i; if (abs(q.p[0] - c[0]) > far || abs(q.p[2] - c[2]) > far) continue;
          let tilt = 0, stretch = 1; const mine = ride && ride.l === l && abs(s - ride.s) < 0.5;
          if (mine && !l.chair) { tilt = ride.tilt; stretch = ride.stretch; }
          IN.set([q.p[0] - o[0], q.p[1] - o[1], q.p[2] - o[2], atan2(q.dx, -q.dz), tilt, stretch, mine ? 0 : sin(App.t * 0.9 + s * 1.7) * (l.chair ? 0.035 : 0.06), 0], n * 8); n++;
        }
      }
      count[k] = n; if (n) gfx.updateBuffer(inst[k], 0, IN.subarray(0, n * 8));
    }
  }
  App.onTick.push(dt => { if (App.ready && !gfx && R.active) build().catch(e => console.warn('obra', e)); if (ready && R.active) run(App.swapping || R.mapOpen() ? 0 : dt); });

  // the roomiest place ten metres or so from (x, z): nothing in the skier's way there, nor between skier and lens
  R.beside = (x, z) => {
    let best = null; const room = (a, b) => { const q = nearest(a, b); return q ? clamp(q.d, -4, 5) : 5; };
    for (const r of [9, 13]) for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * PI, a = x + cos(t) * r, b = z + sin(t) * r; let s = room(a, b) * 3 - r * 0.2; for (let j = 0; j < 8; j++) s += room(a + cos(j / 4 * PI) * 5, b + sin(j / 4 * PI) * 5); if (!best || s > best[2]) best = [a, b, s]; }
    return R.free(best[0], best[1]);
  };
  // a ride on lift number `at`: step(dt) moves skier and lens and gives how far up it is, 0 to 1
  const P = {}, pose = (k, v, dt) => G.pose[k] = P[k] = damp(P[k] || 0, v, 5, dt);
  R.board = function (at) {
    const l = lines[at], keep = JSON.parse(JSON.stringify(G.pose)), c = Render.cam, from = { p: c.pos.slice(), f: c.fwd.slice(), fov: c.fovY }; let t = 0, done = 0, look = null; if (!ready) return null;
    const A = l.path[0], B = l.path[l.path.length - 1], L = l.belt ? hypot(B[0] - A[0], B[1] - A[1]) : l.upLen, s0 = l.belt ? 0.5 : l.phase + (l.phase < 3 ? l.gap : 0), end = L - (l.belt ? 1 : 4), top = l.belt ? 5 : clamp(L / 30, 10, 40);
    ride = l.belt ? null : { l, s: s0, v: 0, tilt: 0.6, stretch: 1 }; for (const k in G.pose) if (typeof G.pose[k] === 'number') G.pose[k] = P[k] = 0; let s = s0, v = l.v || 1;
    return {
      // (the whole line runs faster while it carries the skier, and slows for the top: the chairs keep their distance)
      step(dt) {
        t += dt; v = damp(v, s > end - top * 1.6 ? max(3, (end - s) * 0.7) : top, 1.1, dt); s = min(end, s + v * dt); done = (s - s0) / (end - s0); if (ride) { ride.s = s; ride.v = v; }
        let q, root = G.root, d; if (l.belt) { d = [(B[0] - A[0]) / L, 0, (B[1] - A[1]) / L]; q = { p: [A[0] + d[0] * s, 0, A[1] + d[2] * s] }; } else { q = along(l, s); d = [q.dx, 0, q.dz]; }
        const sd = [-d[2], 0, d[0]]; let p, n = UP, f = d, dist, lift, aside;
        if (l.chair) { p = [q.p[0] + d[0] * 0.12, q.p[1] - HANG - 0.62, q.p[2] + d[2] * 0.12]; dist = 5.6; lift = 2.1; aside = 2.3; }
        else {
          const back = l.belt ? 0 : 2.3, x = q.p[0] - d[0] * back, z = q.p[2] - d[2] * back, h = ground(x, z), g = (ground(x + d[0], z + d[2]) - ground(x - d[0], z - d[2])) / 2;
          p = [x, h + (l.belt ? 0.22 : 0.02), z]; f = norm([d[0], g, d[2]]); n = norm(cross(cross(f, UP), f)); dist = 6.4; lift = 2.2; aside = 1.1;
          if (ride) { const hy = q.p[1] - (h + 0.78); ride.tilt = atan2(back + 0.05, hy); ride.stretch = hypot(back, hy) / 2.85; }
        }
        for (let i = 0; i < 3; i++) { root.pos[i] = p[i]; root.fwd[i] = f[i]; root.nrm[i] = n[i]; }
        pose('crouch', l.chair ? 1 : 0.12, dt); pose('fore', l.chair ? -1 : -0.2, dt); pose('stance', 0.26, dt); pose('air', 0, dt);
        const S = G.s; S.p[0] = p[0]; S.p[1] = p[1]; S.p[2] = p[2]; S.h = ground(p[0], p[2]); S.e = p[1] - S.h; S.air = true; S.contact = false; S.airT = 0; S.v.fill(0); S.speed = 0;
        // the lens rides along behind, on the side away from the pylons
        const gr = l.belt ? 0 : q.rise, tilt = Math.atan(gr) * 0.75 - 0.16, fw = [d[0] * cos(tilt), sin(tilt), d[2] * cos(tilt)]; look = look ? norm(v3.lerp(look, fw, 1 - Math.exp(-2.5 * dt))) : fw;
        const e = add(mad(mad(p, look, -dist), sd, aside), [0, lift, 0]); e[1] = max(e[1], ground(e[0], e[2]) + 1.3);
        const k = smooth(0, 0.9, t), pos = v3.lerp(from.p, e, k), dir = norm(v3.lerp(from.f, norm(mad(look, sd, -0.16)), k)); Render.setCamera(pos, add(pos, dir), UP, lerp(from.fov, 1.12, k), 0);
        return done;
      },
      leave() { ride = null; Object.assign(G.pose, keep); },
    };
  };

  // (the game asks what stands in the way only within two metres of the snow: a jump into a wall higher up is stopped here)
  const update = G.update, wall = {};
  G.update = function (dt) {
    update(dt); const s = G.s, p = s.p; if (!R.active || G.mode !== 'run' || R.flying || ride || !s.air || s.e < 1.9 || !R.hit(p[0], p[2], wall) || p[1] > wall.top) return;
    p[0] = wall.x; p[2] = wall.z; const v = s.v[0] * wall.nx + s.v[2] * wall.nz; if (v < 0) { s.v[0] -= 1.2 * v * wall.nx; s.v[2] -= 1.2 * v * wall.nz; if (v < -5) s.crash = 0.9; }
  };
})();
