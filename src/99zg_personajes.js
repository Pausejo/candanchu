// Who skis: three sets of clothes for the one figure, picked on the title page over the start button. Carlo wears what the game always had; Jesús a mint
// anorak, a white helmet with a camera on it, a mirrored lens and a black mask; Pablo is in black from head to foot, his face bare under the goggles.
// The clothes are painted here over the figure's own picture (08k_tripo.js), each patch of it known by the place on the body it belongs to; what is worn
// on the head is made here too and goes with the head. In the browser only (the iOS and visionOS players keep the one figure).
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/ && typeof TripoSkin !== 'undefined') (() => {
  const { abs, min, max, sin, cos, pow, sign, sqrt, hypot, atan2, round, floor, ceil, exp, PI } = Math, { add, sub, mul, dot, cross, norm, len } = v3;
  const lin = h => [1, 3, 5].map(i => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const KEY = 'cold-smoke.skier';
  // coat, trim (the harness, the zip), legs, hands, fingers: the cloth. tint: what was orange on the skis, the poles and the boots. mask: the gaiter (null: a bare face).
  // shell, how glossy; lens: its middle, its rim, how much it mirrors; strap and the patch on it by the lens
  const WHO = {
    jesus: { name: 'Jesús', coat: '#a6cfbf', trim: '#1b1e22', legs: 0.50, fingers: '#93bfcc', tint: '#5fa9b8', mask: '#101114', word: 'SIROKO',
      helmet: { shell: '#eceef0', gloss: 0.30, slots: 'many', camera: true }, lens: ['#ff7420', '#ffd23e', '#6fae8c', 1.1], strap: '#17181b', patch: ['#f2b21a', '#cf1f2c'] },
    pablo: { name: 'Pablo', coat: '#3a3c41', trim: '#17181b', legs: 0.56, fingers: null, tint: '#2c2e33', mask: null, word: null,
      helmet: { shell: '#303236', gloss: 0.16, slots: 'mesh', camera: false }, lens: ['#7d6c6e', '#4a474e', '#8b8892', 0.75], strap: '#1a1b1e', patch: null },
    carlo: { name: 'Carlo' },
  };
  let who = 'carlo'; try { const s = localStorage.getItem(KEY); if (WHO[s]) who = s; } catch (e) { }

  // ---------------------------------------------------------------- the clothes, painted
  let own = null;              // the figure's own picture, as numbers
  const picture = () => own || (own = new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); ok({ w: im.width, h: im.height, px: g.getImageData(0, 0, im.width, im.height).data }); }; im.onerror = no; im.src = TripoSkin.uri; }));
  // a point of the figure as it was made, in the frame of one of its bones
  const inBone = (M, p) => { const d = [p[0] - M[12], p[1] - M[13], p[2] - M[14]]; return [d[0] * M[0] + d[1] * M[1] + d[2] * M[2], d[0] * M[4] + d[1] * M[5] + d[2] * M[6], d[0] * M[8] + d[1] * M[9] + d[2] * M[10]]; };
  const CHEST = 2, HEAD = 3, HANDS = [6, 9], BODY = new Set([1, 2, 4, 5, 7, 8, 20, 21, 24, 25]), LEGS = new Set([0, 10, 11, 13, 14, 18, 19, 22, 23]), FACE = new Set([3, 26]);
  // the word on the chest, as a small picture to look up
  function print(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.font = '900 108px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const k = min(1.5, 490 / g.measureText(t).width); g.translate(256, 70); g.scale(k, 1); g.fillStyle = '#fff'; g.fillText(t, 0, 0); const d = g.getImageData(0, 0, 512, 128).data; return (u, v) => u < 0 || u >= 1 || v < 0 || v >= 1 ? 0 : d[(floor(v * 128) * 512 + floor(u * 512)) * 4 + 3] / 255; }
  function paint(K, src) {
    const { w, h, px } = src, out = new Uint8Array(px), D = TripoSkin.decode(), V = D.verts, coat = hex(K.coat), trim = hex(K.trim), mask = K.mask && hex(K.mask), fing = K.fingers && hex(K.fingers), ink = K.word && print(K.word);
    // what a patch is, by its colour: the orange of the shell, the blue of the harness, the brown of the pack, or neither
    const kind = o => { const r = px[o] / 255, g = px[o + 1] / 255, b = px[o + 2] / 255, hi = max(r, g, b), s = hi > 0.02 ? (hi - min(r, g, b)) / hi : 0; return r >= hi && s > 0.68 && r > 0.2 ? 1 : b >= hi && s > 0.42 && b > 0.14 ? 2 : r >= hi && s > 0.36 && r > 0.3 ? 3 : 0; };
    const put = (o, c, k) => { for (let i = 0; i < 3; i++) out[o + i] = clamp(round(c[i] * k * 255), 0, 255); };
    const dye = (o, t) => { if (t === 1) put(o, coat, 0.40 + 0.62 * pow(px[o] / 255, 1.5)); else if (t === 2) put(o, trim, 0.35 + 1.1 * px[o + 2] / 255); out[o + 3] = t === 3 ? 0 : 255; };
    for (let i = 0; i < w * h; i++) dye(i * 4, kind(i * 4));
    // and then triangle by triangle, where on the body it is
    const bone = i => { const o = i * 4; return D.bw[o + 2] >= 0.5 ? D.bw[o] : D.bw[o + 1]; }, P = i => [V[i * 10], V[i * 10 + 1], V[i * 10 + 2]], uv = i => [V[i * 10 + 8] * w, V[i * 10 + 9] * h], bind = D.bindA;
    const face = (q, o, lum) => {      // (the head as the helmet knows it: from the middle of it, x to the right, y up, z back)
      if (q[1] > 0.02 || q[2] > 0.10 && q[1] > -0.10) return put(o, [0.07, 0.072, 0.08], 0.8 + lum);
      if (mask) return put(o, mask, 0.75 + 1.6 * lum);
      if (q[1] < -0.140 || q[2] > 0.045 || hypot(q[0], q[2] + 0.022) > 0.084 || abs(q[0]) > 0.070) return put(o, trim, 0.8 + 1.2 * lum);          // (the lining of the collar, and the neck)
      // a bare face: skin, rosier on the nose, the shade of a beard, the mouth
      const beard = smooth(-0.082, -0.112, q[1]) * (1 - 0.35 * exp(-sq(q[0] / 0.012))), lip = exp(-sq((q[1] + 0.1135) / 0.0046)) * smooth(0.026, 0.016, abs(q[0])), line = exp(-sq((q[1] + 0.1135) / 0.0013)) * smooth(0.028, 0.021, abs(q[0])), c = v3.lerp([0.86, 0.70, 0.63], [0.63, 0.55, 0.52], 0.60 * beard), l = v3.lerp(v3.lerp(c, [0.72, 0.43, 0.40], 0.7 * lip), [0.34, 0.19, 0.18], 0.75 * line);
      put(o, l, 0.94);
    };
    // the shell's cloth and whatever dark is on it, from how orange the patch was: no seam keeps a thread of the old colours
    const cloth = (o, lum, flap = 0) => { const k = max(flap, smooth(0.16, 0.66, (px[o] - px[o + 2]) / 255)), a = flap > 0.5 ? 0.98 : 0.40 + 0.62 * pow(px[o] / 255, 1.5), d = 0.55 + 1.2 * lum; for (let i = 0; i < 3; i++) out[o + i] = clamp(round(lerp(trim[i] * d, coat[i] * a, k) * 255), 0, 255); out[o + 3] = 255; };
    const sq = x => x * x;
    for (let t = 0; t < D.ni; t += 3) {
      const I = [D.idx[t], D.idx[t + 1], D.idx[t + 2]], B = I.map(bone), b = B[0] === B[1] || B[0] === B[2] ? B[0] : B[1], hand = HANDS.includes(b), leg = LEGS.has(b), head = FACE.has(b), body = BODY.has(b); if (!hand && !leg && !head && !body) continue;
      const a = uv(I[0]), c = uv(I[1]), d = uv(I[2]), area = (c[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (c[1] - a[1]); if (abs(area) < 1e-6) continue;
      const p = I.map(P), q = p.map(v => inBone(bind[head ? HEAD : body ? CHEST : b] || bind[0], v)), nz = V[I[0] * 10 + 5], grow = 1.4 / sqrt(abs(area));
      for (let y = max(0, floor(min(a[1], c[1], d[1]) - 1)); y <= min(h - 1, ceil(max(a[1], c[1], d[1]) + 1)); y++) for (let x = max(0, floor(min(a[0], c[0], d[0]) - 1)); x <= min(w - 1, ceil(max(a[0], c[0], d[0]) + 1)); x++) {
        const u = ((c[0] - x - 0.5) * (d[1] - y - 0.5) - (d[0] - x - 0.5) * (c[1] - y - 0.5)) / area, v = ((d[0] - x - 0.5) * (a[1] - y - 0.5) - (a[0] - x - 0.5) * (d[1] - y - 0.5)) / area, m = 1 - u - v; if (u < -grow || v < -grow || m < -grow) continue;
        const o = (y * w + x) * 4, k = kind(o), lum = (px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11) / 255, e = [0, 1, 2].map(i => q[0][i] * u + q[1][i] * v + q[2][i] * m);
        if (head) { e[1] -= 0.065; e[2] += 0.015; if (k !== 1 && e[1] > -0.17) face(e, o, lum); else cloth(o, lum); }
        else if (leg) { const hi = max(px[o], px[o + 1], px[o + 2]), s = hi > 8 ? (hi - min(px[o], px[o + 1], px[o + 2])) / hi : 0; if (k || s > 0.3 && hi > 60) cloth(o, lum); else if (lum < 0.5) { const z = K.legs * (0.75 + 0.9 * lum); for (let i = 0; i < 3; i++) out[o + i] = round((px[o + i] * 0.35 + lum * 255 * 0.65) * z * 1.25); } }
        else if (hand) { if (k === 0 && fing) { const f = len(e); if (f > 0.105 && lum < 0.4) put(o, fing, 0.62 + 1.6 * lum); } }
        else if (!(k === 3 && e[2] > 0.06)) {
          // (a flap across the front, over the zips, with the word on it)
          const flap = ink && nz < -0.2 && e[2] < 0 && (b === CHEST || b === 1) ? smooth(0.118, 0.112, abs(e[0])) * smooth(FLAP[1], FLAP[0], abs(e[1] - WORD)) : 0; cloth(o, lum, flap);
          if (flap > 0.5) { const n = ink(0.5 - e[0] / 0.190, 0.5 - (e[1] - WORD) / 0.050), hem = smooth(0.0022, 0.0008, abs(abs(e[1] - WORD) - FLAP[0] + 0.004)); for (let i = 0; i < 3; i++) out[o + i] = round(lerp(out[o + i] * (1 - 0.35 * hem), 236, n * 0.94)); }
        }
      }
    }
    return { w, h, data: out };
  }
  const WORD = 0.034, FLAP = [0.046, 0.050];          // where on the chest the word stands, and half the height of the flap it is on, m

  // ---------------------------------------------------------------- what is worn on the head: x to its right, y up, z back; from the middle of it, metres
  let VB, IB; const SHELL = 0, CLOTH = 1, LENS = 2, HARD = 3;
  function sheet(P, mat, col, from, uv, sh = 0) {
    const n = P.length, m = P[0].length, o = VB.length / 13, at = (i, j) => P[max(0, min(n - 1, i))][max(0, min(m - 1, j))], f = typeof from === 'function' ? from : () => from;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const N0 = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))), out = sub(P[i][j], f(i, j)); let N = len(N0) > 1e-10 ? norm(N0) : norm(out); if (dot(N, out) < 0) N = mul(N, -1); const t = uv ? uv(i, j) : [0, 0]; VB.push(...P[i][j], ...N, t[0], t[1], mat, sh, ...col); }
    for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) { const k = o + i * m + j; IB.push(k - m - 1, k - m, k - 1, k - 1, k - m, k); }
  }
  const grid = (n, m, f) => Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => f(i / n, j / m)));
  const pw = (x, e) => sign(x) * pow(abs(x), e);
  // a soft box (k small) or a ball (k = 1)
  const blob = (c, r, mat, col, k = 1, sh = 0, n = 12, m = 20, turn = 0) => { const ct = cos(turn), st = sin(turn); sheet(grid(n, m, (s, t) => { const a = s * PI, b = t * 2 * PI, q = [r[0] * pw(sin(a), k) * pw(cos(b), k), r[1] * pw(cos(a), k), r[2] * pw(sin(a), k) * pw(sin(b), k)]; return [c[0] + q[0] * ct + q[2] * st, c[1] + q[1], c[2] - q[0] * st + q[2] * ct]; }), mat, col, c, null, sh); };
  // the helmet: an egg over the head, its rim up over the brow, down over the ears and low behind. (way: round from the front; t: from the crown to the rim)
  const C0 = [-0.004, 0.004, 0.014], R0 = [0.124, 0.152, 0.150];
  const rim = way => { const a = abs(way) / PI; return lerp(0.040, -0.066, smooth(0.28, 0.50, a)) + 0.028 * smooth(0.58, 0.80, a); };
  const egg = (way, y, k = 1) => { const v = clamp((y - C0[1]) / R0[1], -0.96, 1), r = pow(max(0, 1 - pow(abs(v), v > 0 ? 2.15 : 2.4)), 0.5); return [C0[0] + sin(way) * R0[0] * r * k, C0[1] + v * R0[1] * k, C0[2] - cos(way) * R0[2] * r * k]; };
  const onEgg = (way, t, k) => { const top = C0[1] + R0[1], a = (1 - t) * PI / 2; return egg(way, lerp(rim(way), top, t <= 0 ? 0 : 1 - pow(1 - sin(PI / 2 - a), 1)), k); };
  function helmet(H) {
    const c = lin(H.shell), black = lin('#0e0f11'), dim = mul(c, 0.55);
    sheet(grid(22, 64, (t, s) => onEgg((s - 0.5) * 2 * PI, pow(t, 0.8), 1)), SHELL, c, C0, null, H.gloss);
    // its edge turns in, over a black lining
    sheet([0, 1, 2].map(i => Array.from({ length: 65 }, (_, j) => { const w = (j / 64 - 0.5) * 2 * PI, p = egg(w, rim(w), 1); return i === 0 ? p : i === 1 ? add(v3.lerp(C0, p, 0.985), [0, -0.006, 0]) : add(v3.lerp([C0[0], p[1], C0[2]], p, 0.86), [0, -0.003, 0]); })), CLOTH, black, (i, j) => [C0[0], 0.05, C0[2]]);
    // a short peak over the brow
    sheet(grid(3, 24, (t, s) => { const w = (s - 0.5) * 1.9, p = egg(w, 0.046, 1.0), n = norm([p[0] - C0[0], 0, p[2] - C0[2]]), g = 0.011 * cos((s - 0.5) * PI); return t < 0.4 ? p : add(p, add(mul(n, g * (t < 0.9 ? 1 : 0.4)), [0, t < 0.9 ? -0.004 : -0.012, 0])); }), SHELL, c, [0, 0.10, 0.02], null, H.gloss);
    // pads over the ears
    for (const s of [-1, 1]) { blob([C0[0] + s * 0.102, -0.062, 0.020], [0.020, 0.046, 0.047], CLOTH, black, 0.85); }
    // openings: short black slots on the one, two meshed mouths over the brow and some small ones on the other
    const slot = (w, y, dw, dy, k, mat, col) => sheet(grid(6, 10, (t, s) => { const a = s * 2 * PI; return egg(w + dw * t * pw(cos(a), k), y + dy * t * pw(sin(a), k), 1.004 + 0.003 * (1 - t)); }), mat, col, C0);
    if (H.slots === 'many') for (const s of [-1, 1]) for (const [w, y, dw, dy] of [[0.52, 0.082, 0.105, 0.0045], [0.30, 0.122, 0.030, 0.011], [0.82, 0.113, 0.030, 0.011], [1.45, 0.088, 0.095, 0.0045], [2.35, 0.078, 0.11, 0.0045], [1.95, 0.118, 0.036, 0.010]]) slot(s * w, y, dw, dy, 0.6, HARD, black);
    else { for (const s of [-1, 1]) { slot(s * 0.42, 0.094, 0.20, 0.0135, 0.6, SHELL, mul(c, 1.5)); slot(s * 0.42, 0.094, 0.165, 0.0095, 0.6, HARD, mul(black, 0.8)); slot(s * 1.9, 0.085, 0.13, 0.008, 0.6, HARD, black); slot(s * 2.6, 0.100, 0.12, 0.008, 0.6, HARD, black); } }
    if (H.camera) {
      // the camera on its mount: the plate stuck to the crown, the hinge, the box with its little screen and its lens
      const body = lin('#e4e0d6'), x = -0.030, y = 0.212, z = -0.052, t = 0.10, X = [cos(t), 0, -sin(t)], Z = [sin(t), 0, cos(t)], at = (a, b, d) => [x + X[0] * a + Z[0] * d, y + b, z + X[2] * a + Z[2] * d];
      blob([x, 0.150, z + 0.012], [0.024, 0.007, 0.027], HARD, black, 0.4); blob([x, 0.168, z + 0.004], [0.009, 0.018, 0.010], HARD, black, 0.35); blob([x + 0.020, 0.172, z + 0.004], [0.014, 0.005, 0.005], HARD, black, 0.5);
      blob([x, y, z], [0.0365, 0.0265, 0.0175], SHELL, body, 0.28, 0.16, 14, 28, t); blob(at(0.013, 0.003, -0.0165), [0.0185, 0.0185, 0.0035], HARD, black, 0.22, 0, 10, 20, t); blob(at(-0.0185, 0.004, -0.0165), [0.0155, 0.0165, 0.0065], HARD, black, 0.35, 0, 10, 20, t);
      blob(at(0.013, 0.004, -0.0195), [0.0145, 0.0105, 0.0012], LENS, lin('#0c2a30'), 0.2, 0, 8, 16, t); blob(at(-0.0185, 0.004, -0.0225), [0.0095, 0.0095, 0.0022], LENS, lin('#15151c'), 1, 0, 8, 16, t); blob(at(0, 0.001, 0.0168), [0.031, 0.020, 0.0016], HARD, black, 0.22, 0, 8, 16, t);
    }
  }
  // the goggles: one wide curved lens from over the brow to the cheeks, cut away over the nose, in a soft black frame; the strap goes round the helmet
  function goggles(K) {
    const black = lin('#0c0d0f'), W = 1.10, up = u => 0.040 - 0.010 * u * u, down = u => -0.084 + 0.020 * pow(abs(u), 3) + 0.036 * exp(-u * u / 0.030), P = (u, v, dr = 0, g = 0) => { const a = u * (W + g), y = lerp(down(u) - g * 0.06, up(u) + g * 0.06, v), r = 0.1345 + dr - 0.010 * pow(v * 2 - 1, 2) - 0.010 * pow(abs(u), 4); return [-0.004 + r * sin(a) * 0.93, y, 0.004 - r * cos(a)]; }, O = [0, -0.02, 0.02];
    sheet(grid(40, 16, (s, v) => P(s * 2 - 1, v)), LENS, [1, 1, 1], O, (i, j) => [i / 20 - 1, j / 16], 1);
    const edge = []; for (let i = 0; i <= 40; i++) edge.push([i / 20 - 1, 1]); for (let i = 1; i <= 8; i++) edge.push([1, 1 - i / 8]); for (let i = 1; i <= 40; i++) edge.push([1 - i / 20, 0]); for (let i = 1; i <= 8; i++) edge.push([-1, i / 8]);
    // (the rim, a soft roll all round, and behind it the foam down to the face)
    const ring = edge.map(([u, v]) => P(u, v, -0.001)), mid = [-0.004, -0.022, -0.02];
    sheet(Array.from({ length: 9 }, (_, i) => ring.map((p, j) => { const a = i / 8 * 2 * PI, out = norm(sub(p, [0, -0.022, p[2]])), q = norm(sub(p, [0, p[1], 0.01])); return add(p, add(mul(out, 0.0058 * cos(a) + 0.002), mul(q, 0.0050 * sin(a) - 0.001))); })), CLOTH, black, (i, j) => ring[j]);
    sheet([0, 1, 2].map(i => ring.map(p => [p[0] * (1 - 0.05 * i), lerp(p[1], -0.022, 0.03 * i), p[2] + 0.022 * i])), CLOTH, black, mid);
    const st = lin(K.strap), band = (a0, a1, col, hh, k) => { for (const s of [-1, 1]) sheet(grid(4, 24, (t, u) => { const w = s * lerp(a0, a1, u), y = lerp(-0.016, 0.012, smooth(1.1, 2.6, abs(w))) + (t - 0.5) * 2 * hh; return egg(w, y, k + 0.006 * sin(t * PI)); }), CLOTH, col, C0); };
    band(0.98, PI, st, 0.0185, 1.022); if (K.patch) { band(1.12, 1.62, lin(K.patch[0]), 0.0170, 1.026); band(1.24, 1.48, lin(K.patch[1]), 0.0120, 1.030); }
    if (!K.mask) blob([-0.004, -0.066, -0.102], [0.0135, 0.020, 0.0165], CLOTH, lin('#dbb09e'), 1, 1);      // (the nose, under the notch)
  }

  const ATT = { attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['uv', 'vec4f'], ['col', 'vec3f']] }, UNI = { X: 'vec4f', Y: 'vec4f', Z: 'vec4f', O: 'vec4f', a: 'vec4f', b: 'vec4f', c: 'vec4f' }, PLACE = 'let wp: vec3f = M.O.xyz + M.X.xyz * a.pos.x + M.Y.xyz * a.pos.y + M.Z.xyz * a.pos.z; ';
  const FS = `fn mirror(q: vec3f) -> vec3f { let s: vec3f = skyLut(normalize(vec3f(q.x, max(q.y, 0.02) + 0.03, q.z))); let g: vec3f = (U.sunCol.rgb * (0.34 * saturate(U.sunDir.y * 2.0)) + U.ambSky.rgb) * vec3f(0.80, 0.84, 0.90); return mix(g, s, smoothstep(-0.10, 0.06, q.y)); }
  fn frag(v: VOut) -> FOut { var o: FOut; let E: vec3f = normalize(U.camPos.xyz - v.wp); let L: vec3f = U.sunDir.xyz; var N: vec3f = normalize(v.nrm); if (dot(N, E) < 0.0) { N = -N; }
    let m: f32 = floor(v.uv.z + 0.5); let sh: f32 = shadowAt(v.wp + N * 0.012, 0.0010); let nl: f32 = dot(N, L); let ne: f32 = saturate(dot(N, E)); let nh: f32 = saturate(dot(N, normalize(E + L)));
    let lamp: vec3f = lampLight(v.wp) * saturate(dot(N, normalize(U.lamp.xyz - v.wp)) * 0.7 + 0.3); let amb: vec3f = U.ambSky.rgb * (0.60 + 0.45 * N.y) + U.ambGnd.rgb * (0.60 - 0.45 * N.y) + twiLight(N) + lamp; var alb: vec3f = v.col;
    if (m > 1.5 && m < 2.5) {
      // a mirrored lens: a coat of colour from its middle out to its rim that slides with the eye, the sky and the snow standing in it, the sun a hard point
      let on: f32 = v.uv.w; let e: f32 = saturate(abs(v.uv.x) * 0.85 + 0.45 * (1.0 - ne) + 0.22 * (v.uv.y - 0.5)); var c: vec3f = mix(M.a.rgb, M.b.rgb, smoothstep(0.22, 0.72, e)); c = mix(c, M.c.rgb, smoothstep(0.74, 1.08, e)); c = mix(v.col, c, on);
      let q: vec3f = reflect(-E, N); let fr: f32 = pow(1.0 - ne, 4.0); let k: f32 = mix(0.25, M.a.w, on); var col: vec3f = c * (amb * 0.55 + U.sunCol.rgb * (0.30 * saturate(nl) * sh)) * 0.55; col += mirror(q) * mix(c * k * 1.5 + vec3f(0.05 * on), vec3f(0.7), fr) + U.sunCol.rgb * (2.6 * pow(nh, 700.0) * sh);
      o.color = vec4f(applyFog(col, v.wp), 1.0); return o;
    }
    let soft: f32 = step(0.5, m) * (1.0 - step(1.5, m)); let wrap: f32 = mix(saturate(nl), saturate((nl + 0.25) / 1.25), soft); let gl: f32 = v.uv.w * (1.0 - step(0.5, m)) + 0.12 * step(2.5, m); let fr: f32 = 0.04 + 0.5 * pow(1.0 - ne, 5.0);
    var col: vec3f = alb * (U.sunCol.rgb * wrap * sh + amb); col += mirror(reflect(-E, N)) * (fr * gl * 2.2) + U.sunCol.rgb * (sh * step(0.0, nl) * gl * (0.35 * pow(nh, 42.0) + 0.9 * pow(nh, 300.0))) + alb * (soft * 0.5 * pow(1.0 - ne, 3.0)) * U.ambSky.rgb;
    o.color = vec4f(applyFog(col, v.wp), 1.0); return o; }`;

  // ---------------------------------------------------------------- made when first asked for, kept after
  let gfx, pipe, pipeSh, pipes = null; const made = {};
  const ready = () => pipes || (pipes = (async () => {
    gfx = App.gfx; pipe = gfx.pipeline({ name: 'casco', lib: [SL.common, SL.hash, SL.fog, SL.shadow], cull: 'none', buffers: [ATT], varyings: { wp: 'vec3f', nrm: 'vec3f', uv: 'vec4f', col: 'vec3f' }, uniforms: UNI, textures: { tShadow: 'shadow', tSky: '2d' }, vs: `fn vert(a: VIn) -> VOut { var v: VOut; ${PLACE} v.nrm = M.X.xyz * a.nrm.x + M.Y.xyz * a.nrm.y + M.Z.xyz * a.nrm.z; v.uv = a.uv; v.col = a.col; v.wp = wp; v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`, fs: FS });
    pipeSh = gfx.pipeline({ name: 'cascoSombra', lib: [SL.common], buffers: [ATT], colorFormat: null, cull: 'none', depthBias: 2, depthBiasSlope: 2.5, varyings: {}, uniforms: UNI, textures: {}, fs: null, vs: `fn vert(a: VIn) -> VOut { var v: VOut; ${PLACE} v.clip = U.shadowVP * vec4f(wp, 1.0); return v; }` });
    for (const p of [pipe, pipeSh]) if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p);
    Render.passes.opaque.push(r => draw(r, false)); Render.passes.shadow.push(r => draw(r, true));
  })());
  const make = id => made[id] || (made[id] = (async () => {
    const K = WHO[id]; if (!K.coat) return { tex: null, n: 0 }; await ready(); const src = await picture(), P = paint(K, src), tex = gfx.texture({ w: P.w, h: P.h, format: 'rgba8', data: P.data, filter: 'linear', wrap: 'clamp' });
    VB = []; IB = []; helmet(K.helmet); goggles(K); const vb = gfx.buffer(new Float32Array(VB), 'vertex'), ib = gfx.buffer(new Uint32Array(IB), 'index'), n = IB.length; VB = IB = null;
    return { tex, vb, ib, n, a: [...lin(K.lens[0]), K.lens[3]], b: [...lin(K.lens[1]), 0], c: [...lin(K.lens[2]), 0], tint: [...lin(K.tint), 1], coat: lin(K.coat), fingers: K.fingers ? lin(K.fingers) : null };
  })());
  let worn = null, asked = null;
  async function wear(id) {
    asked = id; const K = await make(id); if (asked !== id) return; worn = K; TripoSkin.dress(K.tex); Skier.tint = K.tint || null;
    const fp = typeof Fpv !== 'undefined' ? Fpv : null; if (fp && fp.wear) fp.wear(K.coat || null, K.fingers || null, K.tint || null);
  }
  function draw(r, shadow) {
    const W = Skier.world; if (!worn || !worn.n || !App.skierRoot || !W || !W.J || !W.hb || !Skier.mesh || Skier.mesh.v !== 'c' || Skier.lensCut) return;
    const d = v => [W.X[0] * v[0] + W.Y[0] * v[1] + W.Z[0] * v[2], W.X[1] * v[0] + W.Y[1] * v[1] + W.Z[1] * v[2], W.X[2] * v[0] + W.Y[2] * v[1] + W.Z[2] * v[2], 0];
    const u = { X: d(W.hb.X), Y: d(W.hb.Y), Z: d(W.hb.Z), O: [...Skier.toWorld(W.J.head), 1], a: worn.a, b: worn.b, c: worn.c };
    gfx.draw(shadow ? pipeSh : pipe, { u, tex: shadow ? {} : { tShadow: r.shadowTex, tSky: Sky.lut }, vb: [worn.vb], ib: worn.ib, count: worn.n });
  }

  // ---------------------------------------------------------------- the choice, over the start button
  const FACES = {
    jesus: '<path d="M4 48c1-11 8-15 18-15s17 4 18 15z" fill="#86cdac"/><path d="M13 22h18v9c0 4-4 7-9 7s-9-3-9-7z" fill="#111215"/><path d="M9.500 21C9.500 11 15 6.500 22 6.500S34.500 11 34.500 21v4h-3v-5h-19v5h-3z" fill="#eef0f2"/><path d="M15 11.500h4M25 11.500h4M13 15.500h3M28 15.500h3" stroke="#1a1b1e" stroke-width="1.300" stroke-linecap="round"/><rect x="11" y="17.500" width="22" height="10.500" rx="4.600" fill="url(#who-j)" stroke="#111215" stroke-width="1.400"/><rect x="21" y="1" width="9" height="5.600" rx="1.300" fill="#e4e0d6"/><circle cx="27.400" cy="3.700" r="1.500" fill="#15161a"/><path d="M24 6.600h2.600v1.500H24z" fill="#15161a"/>',
    pablo: '<path d="M4 48c1-11 8-15 18-15s17 4 18 15z" fill="#26282c"/><path d="M14 22h16v9c0 4.500-3.600 7.500-8 7.500s-8-3-8-7.500z" fill="#dba38d"/><path d="M14.300 31.500c2 1.600 13.400 1.600 15.400 0-.4 4.200-3.700 7-7.700 7s-7.300-2.800-7.700-7z" fill="#9b7d72"/><path d="M19.500 33.600h5" stroke="#7d4a44" stroke-width="1.200" stroke-linecap="round"/><path d="M9.500 21C9.500 11 15 6.500 22 6.500S34.500 11 34.500 21v6h-3.500v-7h-18v7H9.500z" fill="#1b1c1f" stroke="#4a4d54" stroke-width=".7"/><path d="M15 12h4.500M24.500 12H29" stroke="#4a4d54" stroke-width="1.800" stroke-linecap="round"/><rect x="11" y="17.500" width="22" height="10.500" rx="4.600" fill="url(#who-p)" stroke="#0c0d0f" stroke-width="1.400"/>',
    carlo: '<path d="M4 48c1-11 8-15 18-15s17 4 18 15z" fill="#f2561d"/><path d="M13 22h18v9c0 4-4 7-9 7s-9-3-9-7z" fill="#7b828d"/><path d="M11 19.500C11 10 15.500 5.500 22 5.500S33 10 33 19.500z" fill="#f58a1f"/><path d="M15.500 18V10.500M19.800 18V8M24.200 18V8M28.500 18V10.500" stroke="#c9650c" stroke-width="1"/><rect x="10" y="15.500" width="24" height="5" rx="2.200" fill="#f79a35"/><rect x="11.500" y="19.500" width="21" height="9" rx="4" fill="url(#who-c)" stroke="#23252b" stroke-width="1.400"/>',
  };
  const DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="who-j" x1="0" x2="1" y2=".4"><stop offset="0" stop-color="#7fae5c"/><stop offset=".22" stop-color="#ffc21a"/><stop offset=".5" stop-color="#ff4a10"/><stop offset=".8" stop-color="#f0680f"/><stop offset="1" stop-color="#ffd23c"/></linearGradient><linearGradient id="who-p" x1="0" x2="1" y2=".5"><stop offset="0" stop-color="#2b2426"/><stop offset=".55" stop-color="#6d6469"/><stop offset="1" stop-color="#3a363c"/></linearGradient><linearGradient id="who-c" x1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf6b"/><stop offset="1" stop-color="#b96a1c"/></linearGradient></defs></svg>';
  let box = null, turnT = 0;
  function menu() {
    const go = document.getElementById('go'), act = go && go.parentNode; if (!act) return;
    const css = document.createElement('style'); css.textContent = `
    #who { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(5px, 1vmin, 8px); pointer-events: auto; width: 100%; box-sizing: border-box; }
    #who button { appearance: none; -webkit-appearance: none; margin: 0; border: 0; cursor: pointer; padding: 7px 4px 8px; border-radius: 12px; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0;
      background: rgba(8, 12, 20, .34); color: var(--snow); box-shadow: inset 0 0 0 1px var(--hair); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); font: 500 13px var(--f-ui); letter-spacing: .06em; transition: box-shadow .25s ease, background .25s ease, color .25s ease; }
    #who svg { width: clamp(40px, 7.4vmin, 54px); height: auto; aspect-ratio: 1; flex: none; display: block; border-radius: 50%; background: linear-gradient(#6f93b8, #d5e0ea); opacity: .82; transition: opacity .25s ease; }
    #who button[aria-checked="true"] { color: #ffd9a0; background: rgba(8, 12, 20, .56); box-shadow: inset 0 0 0 1.5px rgba(255, 208, 138, .95); } #who button[aria-checked="true"] svg { opacity: 1; }
    @media (hover: hover) { #who button:hover { box-shadow: inset 0 0 0 1px rgba(255, 208, 138, .7); } #who button:hover svg { opacity: 1; } #who button[aria-checked="true"]:hover { box-shadow: inset 0 0 0 1.5px rgba(255, 208, 138, .95); } }
    #who button:focus-visible { outline: 2px solid var(--sun); outline-offset: 2px; }
    #app:not(.vbtn) #who { max-width: 320px; margin: 0 auto 4px; flex: 1 0 100%; } #app.wide:not(.vbtn) #who { margin-left: 0; }
    #app.wide:not(.desk) #who button { flex-direction: row; justify-content: center; gap: 6px; padding: 4px 6px; font-size: 12px; letter-spacing: .02em; } #app.wide:not(.desk) #who svg { width: 26px; }
    @media (max-height: 340px) { #app.wide:not(.desk) #title .tag { display: none; } }
    @media (max-height: 400px) { #app.wide:not(.desk) #title .cta .act, #app.wide:not(.desk) #title .cta .more { gap: 6px; } #app.wide:not(.desk) #title .cta .more { flex-direction: row; } #app.wide:not(.desk) #title .cta .more button { flex: 1 1 0; width: auto; padding: 0 6px; letter-spacing: .04em; gap: 5px; } #app.wide:not(.desk) #title .cta .act { width: 250px; } }`;
    document.head.appendChild(css);
    box = document.createElement('div'); box.id = 'who'; box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Elige quién esquía');
    box.innerHTML = DEFS + Object.keys(WHO).map(id => '<button type="button" role="radio" data-who="' + id + '"><svg viewBox="0 0 44 44" aria-hidden="true">' + FACES[id] + '</svg><span>' + WHO[id].name + '</span></button>').join('');
    // (the whole title page is the start button: what is pressed here is not for it)
    box.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { pick(b.dataset.who); if (e.detail) b.blur(); } });
    box.addEventListener('keydown', e => {
      if (e.code === 'Enter' || e.code === 'Space') { e.stopPropagation(); return; } const d = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.stopPropagation(); e.preventDefault(); const ids = Object.keys(WHO), id = ids[(ids.indexOf(who) + d + ids.length) % ids.length]; pick(id); box.querySelector('[data-who="' + id + '"]').focus();
    });
    act.insertBefore(box, go); mark();
  }
  const mark = () => { if (box) for (const b of box.querySelectorAll('button')) { const on = b.dataset.who === who; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } };
  function pick(id) { if (!WHO[id]) return; who = id; try { localStorage.setItem(KEY, id); } catch (e) { } mark(); turnT = 5; return wear(id).catch(e => console.warn('personaje', e)); }

  // On the title page the skier stands with their back to the lens: picked, they are shown from the front for a moment, the lens going round them, and back.
  // (the whole of the lens is turned about the line the skier stands on, and drawn nearer, so they keep their place in the picture)
  let way = 0, wv = 0; const FRONT = 2.72, update = Game.update;
  Game.update = function (dt) {
    update(dt); const title = Game.mode === 'title' && !App.swapping; turnT = title ? max(0, turnT - dt) : 0; const want = turnT > 0 ? FRONT : 0, k = title ? 2.6 : 7; wv += (k * k * (want - way) - 2 * k * wv) * dt; way += wv * dt;
    if (abs(way) < 2e-3 && !want) { way = wv = 0; return; } if (XR.active || Game.view && Game.view !== 'chase') return;
    const c = Render.cam, p = Game.root.pos, s = sin(way), q = cos(way), rot = v => [v[0] * q - v[2] * s, v[1], v[0] * s + v[2] * q], near = lerp(1, 0.64, smooth(0, FRONT, abs(way))), o = add(p, mul(rot(sub(c.pos, p)), near)), f = rot(c.fwd), lift = max(0, Course.height(o[0], o[2]) + 0.5 - o[1]); o[1] += lift; f[1] -= lift * 0.18; Render.setCamera(o, add(o, f), [0, 1, 0], c.fovY, c.roll || 0);
  };

  menu();
  let begun = false; App.onTick.push(() => { if (begun || !App.ready || !App.gfx) return; begun = true; if (who !== 'carlo') wear(who).catch(e => console.warn('personaje', e)); });
  if (self.__ski) __ski.outfit = pick;
})();
