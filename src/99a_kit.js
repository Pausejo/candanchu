// What the modules of the resort and of free riding (99a to 99zg) share: a few sums, the solid things made in code (their mesh, how they are placed,
// what a polished one mirrors, their shadow), and the skier's body lent to a ride or a flight. Nothing here does anything by itself.
const Kit = (() => {
  const { max, min, sin, cos, atan2, asin, pow } = Math, { sub, mul, dot, cross, norm, len } = v3, K = {}, UP = [0, 1, 0];
  // '#rrggbb' as the shaders take it, in linear light
  K.lin = h => [1, 3, 5].map(i => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // the short way round from one bearing to another
  K.turnTo = (a, b) => atan2(sin(b - a), cos(b - a));
  // a bearing and a pitch as a direction, and back; and the lens at p looking that way
  K.dir = (yaw, pit) => [sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)];
  K.angles = f => [atan2(f[0], -f[2]), asin(clamp(f[1], -1, 1))];
  K.look = (p, f, fov, roll = 0) => Render.setCamera(p, v3.add(p, f), UP, fov, roll);
  // the place on a line of points nearest to (x, z). `out` holds the nearest so far, { q: its distance squared, x, z }; true if this line has a nearer one
  K.near = (x, z, path, out) => {
    let hit = false;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], dx = path[i][0] - a, dz = path[i][1] - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1), q = (x - a - dx * t) ** 2 + (z - b - dz * t) ** 2;
      if (q < out.q) { out.q = q; out.x = a + dx * t; out.z = b + dz * t; hit = true; }
    }
    return hit;
  };
  // work that can wait until the start-up is over and the title has been up for a moment
  K.later = f => App.late.then(() => setTimeout(f, 100));
  K.pipes = async (gfx, ...list) => { for (const p of list) if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p); };
  // The picture streaks as if all of it stood still (09_post.js, Post.others). What moves by itself, r metres across its middle, is told of each frame by
  // where it is (null: it is not there), and stays sharp
  K.moves = r => {
    const o = { c: [0, 0, 0], r, m: [0, 0, 0] }, last = [0, 0, 0]; let had = false;
    return p => {
      const k = Post.others.indexOf(o); if (p) for (let i = 0; i < 3; i++) { o.c[i] = p[i] - Render.origin[i]; o.m[i] = had ? p[i] - last[i] : 0; last[i] = p[i]; }
      if (p && k < 0) Post.others.push(o); else if (!p && k >= 0) Post.others.splice(k, 1); had = !!p;
    };
  };

  // ---------------------------------------------------------------- the skier lent to a ride or a flight
  // the body taken over from the skiing, all its joints at rest (but for those in `first`): `ease` moves one toward a value, `back` gives it back as it was
  K.borrow = (first = {}) => {
    const was = JSON.parse(JSON.stringify(Game.pose)), at = {}; for (const k in Game.pose) if (typeof Game.pose[k] === 'number') Game.pose[k] = at[k] = first[k] || 0;
    return { ease: (k, v, r, dt) => Game.pose[k] = at[k] = damp(at[k] || 0, v, r, dt), back: () => Object.assign(Game.pose, was) };
  };
  // what the rest of the game is told of somebody at p, `clear` metres over the snow and not on it
  K.hang = (p, clear, vx = 0, vy = 0, vz = 0) => {
    const s = Game.s; s.p[0] = p[0]; s.p[1] = p[1]; s.p[2] = p[2]; s.h = p[1] - clear; s.e = clear; s.air = true; s.contact = false; s.airT = 0; s.speed = 0; s.v[0] = vx; s.v[1] = vy; s.v[2] = vz;
  };

  // ---------------------------------------------------------------- solid things
  // a corner is 13 numbers: place, normal, uv + what it is made of + a number of its own, colour
  K.ATT = { attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['uv', 'vec4f'], ['col', 'vec3f']] }; K.VARY = { wp: 'vec3f', nrm: 'vec3f', uv: 'vec4f', col: 'vec3f' };
  // a thing that goes about: its own three axes and where its origin is (in the uniforms X Y Z O)
  K.FRAME = { X: 'vec4f', Y: 'vec4f', Z: 'vec4f', O: 'vec4f' };
  K.PLACE = 'let wp: vec3f = M.O.xyz + M.X.xyz * a.pos.x + M.Y.xyz * a.pos.y + M.Z.xyz * a.pos.z; ';
  K.VS = `fn vert(a: VIn) -> VOut { var v: VOut; ${K.PLACE} v.nrm = M.X.xyz * a.nrm.x + M.Y.xyz * a.nrm.y + M.Z.xyz * a.nrm.z; v.uv = a.uv; v.col = a.col; v.wp = wp; v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  // its shadow in the sun's map. (place: the line of shader that works out wp)
  K.shadow = (name, place, uniforms, buffers = [K.ATT], lib = []) => ({ name, lib: [SL.common, ...lib], buffers, colorFormat: null, cull: 'none', depthBias: 2, depthBiasSlope: 2.5, varyings: {}, uniforms, textures: {}, fs: null,
    vs: `fn vert(a: VIn) -> VOut { var v: VOut; ${place} v.clip = U.shadowVP * vec4f(wp, 1.0); return v; }` });
  // what a polished thing shows: the sky over it, the snow under it (how much sun the snow throws back, its tint, and between which heights the one goes over into the other)
  K.mirror = (sun, tint, lo, hi) => `fn mirror(q: vec3f) -> vec3f { let s: vec3f = skyLut(normalize(vec3f(q.x, max(q.y, 0.02) + 0.03, q.z))); let g: vec3f = (U.sunCol.rgb * (${sun.toFixed(2)} * saturate(U.sunDir.y * 2.0)) + U.ambSky.rgb) * vec3f(${tint.map(x => x.toFixed(2)).join(', ')}); return mix(g, s, smoothstep(${lo.toFixed(2)}, ${hi.toFixed(2)}, q.y)); }`;
  K.grid = (n, m, f) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => f(i / n, j / m)));
  K.mesh = () => {
    const V = [], I = [];
    return { I,
      // a sheet of points, [row][column], its normals from its neighbours, turned away from `from` (a point, or a function of row and column)
      sheet(P, mat, col, from, uv, own = 0) {
        const n = P.length, m = P[0].length, o = V.length / 13, at = (i, j) => P[max(0, min(n - 1, i))][max(0, min(m - 1, j))], f = typeof from === 'function' ? from : () => from;
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
          const N0 = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))), out = sub(P[i][j], f(i, j)), [u, v] = uv ? uv(i, j, P[i][j]) : [0, 0];
          let N = len(N0) > 1e-10 ? norm(N0) : norm(out); if (dot(N, out) < 0) N = mul(N, -1); V.push(...P[i][j], ...N, u, v, mat, own, ...col);
        }
        for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) { const k = o + i * m + j; I.push(k - m - 1, k - m, k - 1, k - 1, k - m, k); }
      },
      upload: gfx => ({ vb: gfx.buffer(new Float32Array(V), 'vertex'), ib: gfx.buffer(new Uint32Array(I), 'index') }) };
  };
  return K;
})();
