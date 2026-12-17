// The aeroplane one jumps from to fly to a run: a small aerobatic two-seater, the pilot in front under the glass and an open place behind for the
// skier. Its shape, its paint, the haze of its propeller, its smoke and the sound of its engine are all made here; where it goes is told by the
// flight (99zb_candanchu_vuelo.js) until the skier has jumped, and after that it goes home by itself. Only over the resort, in the browser.
if (!Par.W/*native{*/ && !self.COLD_SMOKE?.createGraphics/*}native*/) (() => {
  const R = Resort, { hypot, abs, min, max, sin, cos, pow, sign, PI, floor, atan2, exp } = Math, { add, sub, mul, dot, cross, norm, len } = v3;
  const rgb = h => [1, 3, 5].map(i => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  // x to its right, y up, z the way it flies; metres. The nose at +3.3, the tail at -3.7
  const NOSE = 3.3, TAIL = -3.7, SPAN = 4.3, YT = 0.62, YB = -0.64, PROP = [0, -0.02, 3.2];
  const A = R.plane = { on: false, p: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, v: 55, t: 0, alone: 0, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, -1], deck: 0.47 };

  // ---------------------------------------------------------------- the paint: one picture for the whole of it
  const TW = 2048, TH = 1024, WING = [8, 4, 2032, 396], SIDE = [[0, 408, 1800, 288], [0, 704, 1800, 288]], FIN = [1812, 412, 228, 280], STAB = [1812, 708, 228, 280];
  function paint() {
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g = cv.getContext('2d', { willReadFrequently: true });
    const NAVY = '#101c3d', DEEP = '#0a1229', SKY = '#8fabd4', RED = '#d4152c', GOLD = '#f8b414', WHITE = '#f6f7f9';
    g.fillStyle = NAVY; g.fillRect(0, 0, TW, TH);
    const face = (px, w = 900) => w + ' italic ' + px + 'px "Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif';
    // words as the racers wear them: red, edged with white, and as wide as there is room for
    const word = (t, x, y, px, wide, edge = 0.16) => { g.save(); g.font = face(px); const k = min(1.25, wide / g.measureText(t).width); g.translate(x, y); g.scale(k, 1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = WHITE; g.lineWidth = px * edge; g.strokeText(t, 0, 0); g.fillStyle = RED; g.fillText(t, 0, 0); g.restore(); };
    // the badge: a sun with two red summits before it, snow on both
    const badge = (x, y, r, dir = 1) => {
      g.save(); g.translate(x, y); g.scale(dir, 1); g.fillStyle = GOLD; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      const peak = (px, py, w, h) => { g.beginPath(); g.moveTo(px - w, py); g.lineTo(px, py - h); g.lineTo(px + w, py); g.closePath(); g.lineWidth = r * 0.10; g.strokeStyle = WHITE; g.lineJoin = 'round'; g.stroke(); g.fillStyle = RED; g.fill(); g.fillStyle = WHITE; g.beginPath(); g.moveTo(px, py - h); g.lineTo(px + w * 0.36, py - h * 0.64); g.lineTo(px + w * 0.12, py - h * 0.70); g.lineTo(px - w * 0.05, py - h * 0.56); g.lineTo(px - w * 0.36, py - h * 0.64); g.closePath(); g.fill(); };
      peak(-r * 0.38, r * 0.62, r * 0.72, r * 1.05); peak(r * 0.42, r * 0.66, r * 0.82, r * 1.45); g.restore();
    };
    // the wings, seen from above with the nose up: a word on each, paler bars toward the tips, the line of the ailerons
    { const [x, y, w, h] = WING, X = m => x + (m + SPAN) / (2 * SPAN) * w;
      g.save(); g.beginPath(); g.rect(x - 8, y - 4, w + 16, h + 8); g.clip();
      for (const s of [-1, 1]) {
        for (let i = 0; i < 11; i++) { const m = SPAN - 0.06 - i * 0.135, t = 0.085 * (1 - i / 15); g.globalAlpha = 1 - i / 13; g.fillStyle = SKY; g.fillRect(X(s * m) - (s > 0 ? t * w / (2 * SPAN) : 0), y, t * w / (2 * SPAN), h); } g.globalAlpha = 1;
        g.fillStyle = DEEP; g.fillRect(min(X(s * 0.75), X(s * 4.1)), y + h * 0.735, abs(X(4.1) - X(0.75)), 4); for (const m of [0.75, 4.1]) g.fillRect(X(s * m) - 2, y + h * 0.735, 4, h * 0.27);
      }
      word('Cold', X(-2.02), y + h * 0.46, h * 0.80, w * 0.265); word('Peak', X(2.02), y + h * 0.46, h * 0.80, w * 0.265);
      g.fillStyle = GOLD; g.fillRect(x, y - 4, w, 12); g.restore(); }
    // the sides: the right one has the nose to the right, the left one to the left
    SIDE.forEach(([x, y, w, h], left) => {
      const X = z => left ? x + (NOSE - z) / (NOSE - TAIL) * w : x + (z - TAIL) / (NOSE - TAIL) * w, Y = m => y + (YT - m) / (YT - YB) * h, u = w / (NOSE - TAIL), d = left ? -1 : 1;
      g.save(); g.beginPath(); g.rect(x, y - 4, w + 8, h + 8); g.clip();
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#16264f'); gr.addColorStop(0.5, NAVY); gr.addColorStop(1, DEEP); g.fillStyle = gr; g.fillRect(x, y - 4, w + 8, h + 8);
      // three thin lines from the nose to the tail, rising
      [[WHITE, 0.10], [RED, 0.055], ['#1d7a4a', 0.01]].forEach(([c, o]) => { g.strokeStyle = c; g.lineWidth = 0.032 * u; g.beginPath(); g.moveTo(X(2.2), Y(-0.34 + o)); g.bezierCurveTo(X(0.8), Y(-0.36 + o), X(-1.2), Y(-0.22 + o), X(TAIL), Y(0.02 + o)); g.stroke(); });
      // the cowling, gold, swept back over the top, with a dark edge
      const cowl = o => { g.beginPath(); g.moveTo(X(NOSE + 0.1), Y(YT + 0.1)); g.lineTo(X(1.55 - o), Y(YT + 0.1)); g.quadraticCurveTo(X(1.75 - o), Y(0.16), X(2.35 - o), Y(-0.08)); g.quadraticCurveTo(X(2.55 - o), Y(-0.3), X(2.1 - o), Y(YB - 0.1)); g.lineTo(X(NOSE + 0.1), Y(YB - 0.1)); g.closePath(); };
      cowl(0.07); g.fillStyle = WHITE; g.fill(); cowl(0); g.fillStyle = GOLD; g.fill();
      // a snow crystal in a ring on it
      g.save(); g.translate(X(2.38), Y(0.17)); g.strokeStyle = DEEP; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 46, 0, 7); g.stroke(); g.lineWidth = 6; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -36); g.moveTo(0, -22); g.lineTo(10, -31); g.moveTo(0, -22); g.lineTo(-10, -31); g.stroke(); } g.restore();
      word('Candanchú', X(-1.75), Y(0.10), 92, 1.75 * u, 0.2);
      g.fillStyle = WHITE; g.font = '700 34px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.fillText('EC-SKI', X(0.15), Y(-0.06));
      // the joins of its panels
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (const z of [1.5, -0.1, -2.4]) { g.beginPath(); g.moveTo(X(z), y); g.lineTo(X(z), y + h); g.stroke(); }
      g.restore();
    });
    { const [x, y, w, h] = FIN; g.save(); g.beginPath(); g.rect(x - 4, y - 4, w + 8, h + 8); g.clip(); for (let i = 0; i < 7; i++) { g.globalAlpha = 1 - i / 8; g.fillStyle = SKY; g.fillRect(x - 4, y - 4 + i * 15, w + 8, 8); } g.globalAlpha = 1; badge(x + w * 0.46, y + h * 0.66, 74); g.restore(); }
    { const [x, y, w, h] = STAB; g.save(); g.beginPath(); g.rect(x - 4, y - 4, w + 8, h + 8); g.clip(); for (let i = 0; i < 6; i++) { g.globalAlpha = 1 - i / 7; g.fillStyle = SKY; g.fillRect(x + w + 4 - 10 - i * 16, y - 4, 9, h + 8); } g.globalAlpha = 1; badge(x + w * 0.40, y + h * 0.5, 66); g.restore(); }
    return new Uint8Array(g.getImageData(0, 0, TW, TH).data.buffer);
  }

  // ---------------------------------------------------------------- the shape
  let V, I; const PAINT = 0, GLOSS = 1, MATTE = 2, DARK = rgb('#0b0d12'), NAVY = rgb('#101c3d'), GOLD = rgb('#f8b414'), STEEL = rgb('#8b929c');
  // a sheet of points, [row][column], its normals from its neighbours, turned away from `from` (a point, or a function of the row)
  function sheet(P, uv, mat, col, from) {
    const n = P.length, m = P[0].length, o = V.length / 13, at = (i, j) => P[max(0, min(n - 1, i))][max(0, min(m - 1, j))];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      let a = sub(at(i + 1, j), at(i - 1, j)), b = sub(at(i, j + 1), at(i, j - 1)); if (len(a) < 1e-6) a = sub(at(i ? i - 1 : 1, j ? j - 1 : 1), at(i ? i - 1 : 1, j ? j : 0)); if (len(b) < 1e-6) b = sub(at(i ? i - 1 : 1, j + 1), at(i ? i - 1 : 1, j - 1));
      let N = cross(a, b); N = len(N) > 1e-9 ? norm(N) : norm(sub(P[i][j], typeof from === 'function' ? from(i) : from)); if (dot(N, sub(P[i][j], typeof from === 'function' ? from(i) : from)) < 0) N = mul(N, -1);
      const [u, v] = uv ? uv(i, j, P[i][j]) : [0, 0]; V.push(...P[i][j], ...N, u, v, mat, 0, ...col);
    }
    for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) { const k = o + i * m + j; I.push(k - m - 1, k - m, k - 1, k - 1, k - m, k); }
  }
  const ball = (c, r, mat, col, n = 10, m = 16) => sheet(Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => { const a = i / n * PI, b = j / m * 2 * PI; return [c[0] + r[0] * sin(a) * cos(b), c[1] + r[1] * sin(a) * sin(b), c[2] + r[2] * cos(a)]; })), null, mat, col, c);
  const inTex = (q, u, v) => [(q[0] + q[2] * u) / TW, (q[1] + q[3] * v) / TH];
  // the body along its length: z, half its width, up and down from its middle, how square
  const RING = [[3.08, 0.16, 0.16, 0.17, 2], [3.07, 0.33, 0.30, 0.32, 2.2], [2.98, 0.42, 0.36, 0.39, 2.3], [2.7, 0.49, 0.41, 0.46, 2.4], [2.2, 0.525, 0.44, 0.52, 2.5], [1.5, 0.53, 0.455, 0.57, 2.5], [0.7, 0.52, 0.47, 0.59, 2.5], [-0.1, 0.49, 0.48, 0.57, 2.5], [-0.8, 0.45, 0.48, 0.53, 2.4], [-1.5, 0.37, 0.45, 0.46, 2.3], [-2.2, 0.27, 0.38, 0.36, 2.2], [-2.9, 0.165, 0.29, 0.26, 2], [-3.45, 0.085, 0.21, 0.17, 2], [-3.7, 0.02, 0.15, 0.10, 2]];
  function body() {
    for (const s of [1, -1]) sheet(RING.map(([z, w, up, dn, e]) => Array.from({ length: 15 }, (_, j) => { const a = j / 14 * PI, c = cos(a), q = sin(a); return [s * w * pow(q, 2 / e), (c > 0 ? up : dn) * sign(c) * pow(abs(c), 2 / e), z]; })),
      (i, j, p) => { const q = SIDE[s > 0 ? 0 : 1], k = (p[2] - TAIL) / (NOSE - TAIL); return inTex(q, s > 0 ? k : 1 - k, sat((YT - p[1]) / (YT - YB))); }, PAINT, [1, 1, 1], i => [0, 0, RING[i][0]]);
    // the spinner, and the two mouths that cool the engine
    sheet(Array.from({ length: 9 }, (_, i) => Array.from({ length: 17 }, (_, j) => { const t = i / 8, r = 0.185 * Math.sqrt(1 - t * t), a = j / 16 * 2 * PI; return [PROP[0] + r * cos(a), PROP[1] + r * sin(a), 3.06 + 0.5 * t]; })), null, GLOSS, GOLD, [0, 0, 3.0]);
    for (const s of [-1, 1]) ball([s * 0.265, 0.04, 3.05], [0.075, 0.10, 0.04], MATTE, DARK, 6, 12); ball([0, -0.28, 2.98], [0.13, 0.055, 0.07], MATTE, DARK, 6, 12);
    // where the skier sits: a dark hole in the back with a rim round it
    const hole = (k, y, mat, col) => sheet([0, 1].map(i => Array.from({ length: 25 }, (_, j) => { const a = j / 24 * 2 * PI, r = i ? k : 0; return [0.30 * r * cos(a), y - 0.06 * pow(r * abs(cos(a)), 2), -0.74 + 0.60 * r * sin(a)]; })), null, mat, col, [0, 0, -0.74]);
    hole(1.10, 0.492, GLOSS, STEEL); hole(1, 0.500, MATTE, DARK);
    // the windscreen's frame and the fairing behind the pilot's head
    ball([0, 0.46, -0.02], [0.27, 0.24, 0.16], GLOSS, NAVY, 8, 16);
    // the pilot
    ball([0, 0.46, 0.48], [0.25, 0.20, 0.17], MATTE, rgb('#39414f')); ball([0, 0.76, 0.50], [0.125, 0.145, 0.15], GLOSS, rgb('#f2f3f5')); ball([0, 0.755, 0.545], [0.112, 0.082, 0.125], GLOSS, DARK);
    ball([0, 0.40, 0.95], [0.33, 0.14, 0.22], MATTE, DARK, 6, 12);
  }
  // a wing, or a tail plane: from its root to its tip, the leading edge, the length of its chord, its height and how thick; the tip rounded off
  function wing(s, root, tip, thick, n, uvOf) {
    const st = []; for (let i = 0; i <= n; i++) st.push(i / n * 0.94); for (const k of [0.965, 0.983, 0.995, 1]) st.push(k);
    const at = t => { const e = t > 0.94 ? Math.sqrt(max(0, 1 - sq((t - 0.94) / 0.06))) : 1, c = lerp(root[2], tip[2], t), k = 0.55 + 0.45 * e; return { o: [0, 1, 2].map(i => lerp(root[i === 2 ? 3 : i], tip[i === 2 ? 3 : i], t)), c: c * k, z0: lerp(root[3], tip[3], t) - c * (1 - k) * 0.35, th: thick * c * max(0.02, e) }; };
    const C = Array.from({ length: 15 }, (_, j) => 0.5 - 0.5 * cos(j / 14 * PI)), half = x => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
    for (const f of [1, -1]) sheet(st.map(t => { const a = at(t); return C.map(c => { const h = half(c) * a.th * f; return root[4] ? [s * 0 + h, a.o[1], a.z0 - c * a.c] : [s * a.o[0], a.o[1] + h, a.z0 - c * a.c]; }); }), (i, j) => uvOf(st[i], C[j], f), PAINT, [1, 1, 1], i => { const a = at(st[i]), m = C[7] * a.c; return root[4] ? [0, a.o[1], a.z0 - m] : [s * a.o[0], a.o[1], a.z0 - m]; });
  }
  const sq = x => x * x;
  function surfaces() {
    // (under the wings the words are turned over, so as to be read from below)
    for (const s of [-1, 1]) wing(s, [0.2, -0.16, 1.72, 1.02], [SPAN, -0.10, 0.92, 0.60], 0.135, 16, (t, c, f) => inTex(WING, 0.5 + 0.5 * s * f * lerp(0.2, SPAN, t) / SPAN, c));
    for (const s of [-1, 1]) wing(s, [0.05, 0.10, 0.98, -2.62], [1.5, 0.10, 0.60, -2.86], 0.09, 8, (t, c) => inTex(STAB, t, c));
    wing(1, [0, 0.05, 1.12, -2.45, 1], [0, 1.42, 0.60, -3.02, 1], 0.09, 8, (t, c) => inTex(FIN, 1 - c, 1 - t));
    // its legs
    for (const s of [-1, 1]) {
      const a = [s * 0.26, -0.50, 1.05], b = [s * 1.02, -1.22, 1.0]; sheet([0, 0.5, 1].map(t => Array.from({ length: 9 }, (_, j) => { const q = j / 8 * 2 * PI, c = v3.lerp(a, b, t), w = lerp(0.15, 0.075, t); return [c[0] + 0.02 * cos(q) * s, c[1] + 0.02 * cos(q), c[2] + w * sin(q)]; })), null, GLOSS, NAVY, i => v3.lerp(a, b, i / 2));
      ball([s * 1.03, -1.30, 0.90], [0.10, 0.15, 0.42], GLOSS, GOLD); ball([s * 1.03, -1.42, 1.0], [0.055, 0.15, 0.15], MATTE, DARK, 8, 12);
    }
    ball([0, -0.24, -3.45], [0.035, 0.085, 0.085], MATTE, DARK, 6, 10);
  }
  function glass() { sheet(Array.from({ length: 13 }, (_, i) => Array.from({ length: 17 }, (_, j) => { const a = i / 12 * PI, b = j / 16 * PI, z = cos(a), r = pow(sin(a), 0.8); return [0.37 * r * cos(b), 0.42 + 0.56 * r * sin(b) * (z > 0 ? 1 - 0.25 * z : 1), 0.72 + 0.82 * z]; })), null, GLOSS, [1, 1, 1], [0, 0.42, 0.7]); }

  // ---------------------------------------------------------------- how it is drawn
  const ATT = { attrs: [['pos', 'vec3f'], ['nrm', 'vec3f'], ['uv', 'vec4f'], ['col', 'vec3f']] }, UNI = { X: 'vec4f', Y: 'vec4f', Z: 'vec4f', O: 'vec4f' };
  const PLACE = `let wp: vec3f = M.O.xyz + M.X.xyz * a.pos.x + M.Y.xyz * a.pos.y + M.Z.xyz * a.pos.z; `;
  const VS = `fn vert(a: VIn) -> VOut { var v: VOut; ${PLACE} v.nrm = M.X.xyz * a.nrm.x + M.Y.xyz * a.nrm.y + M.Z.xyz * a.nrm.z; v.uv = a.uv; v.col = a.col; v.wp = wp; v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  // what a polished thing up here shows: the sky over it, the snow under it
  const MIRROR = `fn mirror(q: vec3f) -> vec3f { let s: vec3f = skyLut(normalize(vec3f(q.x, max(q.y, 0.02) + 0.03, q.z))); let g: vec3f = (U.sunCol.rgb * (0.30 * saturate(U.sunDir.y * 2.0)) + U.ambSky.rgb) * vec3f(0.62, 0.66, 0.72); return mix(g, s, smoothstep(-0.16, 0.08, q.y)); }`;
  const FS = `${MIRROR}
  fn frag(v: VOut) -> FOut { var o: FOut;
    let pic: vec3f = tex(tPaint, v.uv.xy).rgb; let toC: vec3f = U.camPos.xyz - v.wp; let E: vec3f = normalize(toC); let L: vec3f = U.sunDir.xyz;
    var N: vec3f = normalize(v.nrm); if (dot(N, E) < 0.0) { N = -N; }
    let paint: f32 = 1.0 - step(0.5, v.uv.z); let shine: f32 = 1.0 - step(1.5, v.uv.z); let alb: vec3f = mix(v.col, pow(pic, vec3f(2.2)), paint);
    let sh: f32 = shadowAt(v.wp + N * 0.05, 0.0014); let ndl: f32 = saturate(dot(N, L));
    let amb: vec3f = U.ambSky.rgb * (0.60 + 0.45 * N.y) + U.ambGnd.rgb * (0.60 - 0.45 * N.y) + twiLight(N);
    var col: vec3f = alb * (U.sunCol.rgb * ndl * sh + amb);
    let H: vec3f = normalize(E + L); let nh: f32 = saturate(dot(N, H)); let fr: f32 = 0.045 + 0.80 * pow(1.0 - saturate(dot(N, E)), 5.0);
    col = mix(col, mirror(reflect(-E, N)), fr * shine); col += U.sunCol.rgb * (shine * sh * step(0.0, dot(N, L)) * (0.10 * pow(nh, 60.0) + 1.6 * pow(nh, 900.0)));
    o.color = vec4f(applyFog(col, v.wp), 1.0); return o; }`;
  const GLASS_FS = `${MIRROR}
  fn frag(v: VOut) -> FOut { var o: FOut; let E: vec3f = normalize(U.camPos.xyz - v.wp); var N: vec3f = normalize(v.nrm); if (dot(N, E) < 0.0) { N = -N; }
    let fr: f32 = 0.06 + 0.75 * pow(1.0 - saturate(dot(N, E)), 4.0); let nh: f32 = saturate(dot(N, normalize(E + U.sunDir.xyz)));
    let col: vec3f = mirror(reflect(-E, N)) * fr + vec3f(0.010, 0.016, 0.026) * U.ambSky.rgb + U.sunCol.rgb * pow(nh, 700.0) * 1.5; let al: f32 = saturate(0.16 + fr); o.color = vec4f(applyFog(col / al, v.wp) * al, al); return o; }`;
  // three blades too quick for the eye: a haze with a paler tip, and three broad shadows of them that creep round
  const PROP_VS = `fn vert(a: VIn) -> VOut { var v: VOut; let p: vec3f = vec3f(${PROP.map(x => x.toFixed(3)).join(', ')}) + vec3f(a.q.x, a.q.y, 0.0) * 1.06; let wp: vec3f = M.O.xyz + M.X.xyz * p.x + M.Y.xyz * p.y + M.Z.xyz * p.z; v.wp = wp; v.k = vec4f(a.q, 0.0, 0.0); v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  const PROP_FS = `fn frag(v: VOut) -> FOut { var o: FOut; let r: f32 = length(v.k.xy); let a: f32 = atan2(v.k.y, v.k.x) - M.O.w; let b: f32 = abs(fract(a * 0.4774648) - 0.5) * 2.0;
    let tip: f32 = smoothstep(0.86, 0.89, r) * (1.0 - smoothstep(0.94, 0.97, r)); let al: f32 = (0.10 + 0.42 * pow(b, 5.0)) * smoothstep(0.14, 0.22, r) * (1.0 - smoothstep(0.96, 1.0, r));
    let col: vec3f = mix(vec3f(0.03), vec3f(0.85, 0.55, 0.06), tip) * (U.sunCol.rgb * 0.4 + U.ambSky.rgb); o.color = vec4f(col * al, al); return o; }`;
  // the smoke: a ribbon turned to the lens, wider and thinner the older it is
  const SMOKE_VS = `fn vert(a: VIn) -> VOut { var v: VOut; let c: vec3f = a.c + M.O.xyz; let e: vec3f = U.camPos.xyz - c; let d: f32 = length(e);
    // (looked at along its length it would be a wall of white: there it thins out)
    let x: vec3f = cross(a.d, e / max(d, 0.01)); let wp: vec3f = c + normalize(x + vec3f(0.0, 1e-4, 0.0)) * (a.k.x * a.k.y); v.wp = wp; v.k = vec4f(a.k.x, a.k.z * smoothstep(2.0, 7.0, d) * smoothstep(0.10, 0.55, length(x)), a.k.w, a.k.y); v.clip = U.viewProj * vec4f(wp, 1.0); return v; }`;
  const SMOKE_FS = `fn frag(v: VOut) -> FOut { var o: FOut; let e: f32 = abs(v.k.x); let n: f32 = vnoise3(vec3f(v.k.z * 0.55, v.k.x * 1.7, v.k.z * 0.13)) * 0.65 + vnoise3(vec3f(v.k.z * 1.7, v.k.x * 4.0, 3.0)) * 0.35;
    let al: f32 = v.k.y * pow(saturate(1.0 - e * e), 1.15) * smoothstep(0.02, 0.62, n + 0.35 * (1.0 - e)); let V0: vec3f = normalize(v.wp - U.camPos.xyz); let f: f32 = 0.55 + 1.1 * hg(dot(V0, U.sunDir.xyz), 0.5);
    let col: vec3f = vec3f(0.95) * (U.sunCol.rgb * 1.0 * f + U.ambSky.rgb * 1.5 + U.ambGnd.rgb * 0.7); o.color = vec4f(applyFog(col, v.wp) * al, al); return o; }`;

  let gfx, ready = false, making = null, vb, ib, n0, n1, qb, qi, sb, si, pic, pBody, pSh, pGlass, pProp, pSmoke; const TR = 110, SV = new Float32Array(TR * 2 * 10), trail = []; let trT = 0, run = 0, spin = 0, inn = 0;
  A.build = () => making || (making = (async () => {
    gfx = App.gfx; V = []; I = []; body(); surfaces(); n0 = I.length; glass(); n1 = I.length - n0; A.tris = I.length / 3;
    vb = gfx.buffer(new Float32Array(V), 'vertex'); ib = gfx.buffer(new Uint32Array(I), 'index'); V = I = null; qb = gfx.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 'vertex'); qi = gfx.buffer(new Uint32Array([0, 1, 2, 2, 1, 3]), 'index');
    const J = []; for (let i = 1; i < TR; i++) { const o = i * 2; J.push(o - 2, o - 1, o, o, o - 1, o + 1); } sb = gfx.buffer(SV, 'vertex', true); si = gfx.buffer(new Uint32Array(J), 'index');
    pic = gfx.texture({ w: TW, h: TH, format: 'rgba8', data: paint(), filter: 'linear', wrap: 'clamp', mips: true }); gfx.genMips(pic);
    const lib = [SL.common, SL.hash, SL.fog], vary = { wp: 'vec3f', nrm: 'vec3f', uv: 'vec4f', col: 'vec3f' }, over = { cull: 'none', blend: 'premul', depthWrite: false, depthFunc: 'lequal' };
    pBody = gfx.pipeline({ name: 'avioneta', lib: [...lib, SL.shadow], cull: 'none', buffers: [ATT], varyings: vary, uniforms: UNI, textures: { tPaint: '2d', tShadow: 'shadow', tSky: '2d' }, vs: VS, fs: FS });
    pSh = gfx.pipeline({ name: 'avionetaSombra', lib: [SL.common], buffers: [ATT], colorFormat: null, cull: 'none', depthBias: 2, depthBiasSlope: 2.5, varyings: {}, uniforms: UNI, textures: {}, fs: null, vs: `fn vert(a: VIn) -> VOut { var v: VOut; ${PLACE} v.clip = U.shadowVP * vec4f(wp, 1.0); return v; }` });
    pGlass = gfx.pipeline(Object.assign({ name: 'avionetaCristal', lib, buffers: [ATT], varyings: vary, uniforms: UNI, textures: { tSky: '2d' }, vs: VS, fs: GLASS_FS }, over));
    pProp = gfx.pipeline(Object.assign({ name: 'avionetaHelice', lib, buffers: [{ attrs: [['q', 'vec2f']] }], varyings: { wp: 'vec3f', k: 'vec4f' }, uniforms: UNI, textures: { tSky: '2d' }, vs: PROP_VS, fs: PROP_FS }, over));
    pSmoke = gfx.pipeline(Object.assign({ name: 'avionetaHumo', lib: [...lib, SL.noise], buffers: [{ attrs: [['c', 'vec3f'], ['d', 'vec3f'], ['k', 'vec4f']] }], varyings: { wp: 'vec3f', k: 'vec4f' }, uniforms: UNI, textures: { tSky: '2d' }, vs: SMOKE_VS, fs: SMOKE_FS }, over));
    for (const p of [pBody, pSh, pGlass, pProp, pSmoke]) if (gfx.finishPipelineAsync) await gfx.finishPipelineAsync(p); else gfx.finishPipeline(p);
    Render.passes.opaque.push(r => { if (A.on) gfx.draw(pBody, { u: frame(r), tex: { tPaint: pic, tShadow: r.shadowTex, tSky: Sky.lut }, vb: [vb], ib, count: n0 }); });
    Render.passes.shadow.push(r => { if (A.on) gfx.draw(pSh, { u: frame(r), vb: [vb], ib, count: n0 }); });
    Render.passes.transparent.push(over_);
    ready = true;
  })().catch(e => console.warn('avioneta', e)));
  const frame = r => ({ X: [...A.X, 0], Y: [...A.Y, 0], Z: [...A.Z, 0], O: [...sub(A.p, r.origin), spin] });
  function over_(r) {
    const tx = { tSky: Sky.lut };
    if (inn > 1) { const o = r.origin; gfx.draw(pSmoke, { u: { X: [0, 0, 0, 0], Y: [0, 0, 0, 0], Z: [0, 0, 0, 0], O: [-o[0], -o[1], -o[2], 0] }, tex: tx, vb: [sb], ib: si, count: (inn - 1) * 6 }); }
    if (!A.on) return; const u = frame(r); gfx.draw(pGlass, { u, tex: tx, vb: [vb], ib, first: n0, count: n1 }); gfx.draw(pProp, { u, tex: tx, vb: [qb], ib: qi, count: 6 });
  }

  // ---------------------------------------------------------------- where it is
  A.turn = () => { const cy = cos(A.yaw), sy = sin(A.yaw), cp = cos(A.pitch), D = [sy * cp, sin(A.pitch), -cy * cp], X0 = [cy, 0, sy], Y0 = cross(X0, D), c = cos(A.roll), s = sin(A.roll); A.Z = D; A.X = sub(mul(X0, c), mul(Y0, s)); A.Y = add(mul(Y0, c), mul(X0, s)); };
  A.at = (x, y, z) => [0, 1, 2].map(i => A.p[i] + A.X[i] * x + A.Y[i] * y + A.Z[i] * z);
  A.start = () => { A.build(); A.on = true; A.alone = 0; trail.length = 0; trT = 0; run = 0; };
  A.stop = () => { A.on = false; trail.length = 0; inn = 0; };
  // (the skier gone, it rolls off to its left, climbs and goes out of sight)
  A.home = dt => {
    const t = A.alone += dt, k = smooth(0.5, 1.5, t); A.roll = damp(A.roll, -1.05 * k + 0.75 * smooth(5, 7, t), 2.2, dt); A.yaw -= 0.42 * k * dt * (1 - 0.8 * smooth(5, 7, t)); A.pitch = damp(A.pitch, 0.16 * k, 1.5, dt); A.v = damp(A.v, 64, 0.8, dt); A.turn();
    for (let i = 0; i < 3; i++) A.p[i] += A.Z[i] * A.v * dt; if (t > 16) A.stop();
  };
  A.smoke = dt => {
    spin += 9 * dt; for (const q of trail) q.t += dt; while (trail.length && trail[0].t > 6) trail.shift();
    if (A.on && (trT -= dt) <= 0) { trT = 0.055; const c = A.at(0, -0.1, TAIL); if (trail.length) run += len(sub(c, trail[trail.length - 1].c)); trail.push({ c, d: A.Z.slice(), t: 0, s: run }); if (trail.length > TR - 1) trail.shift(); }
    inn = 0; const put = (c, d, t, s) => { for (const e of [-1, 1]) SV.set([c[0], c[1] + 0.35 * t * t * 0.1, c[2], d[0], d[1], d[2], e, 0.20 + 1.15 * pow(t, 0.7), 1.0 * exp(-t * 0.34) * (1 - smooth(4, 6, t)) * smooth(-0.02, 0.02, t), s], (inn * 2 + (e > 0 ? 1 : 0)) * 10); inn++; };
    for (const q of trail) put(q.c, q.d, q.t, q.s); if (A.on && trail.length) { const c = A.at(0, -0.1, TAIL); put(c, A.Z, 0, run + len(sub(c, trail[trail.length - 1].c))); } if (ready && inn > 1) gfx.updateBuffer(sb, 0, SV);
  };

  // ---------------------------------------------------------------- how it sounds: the blades' beat and the bark of the engine, higher as it comes and lower as it goes
  let snd = null; const was = { d: 0 };
  function hum(dt) {
    const rig = Sound.rig, ctx = Sound.ctx; if (!rig || !rig.bus || !ctx) return;
    if (!snd && A.on) {
      const g = ctx.createGain(), lp = ctx.createBiquadFilter(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.8; lp.connect(g); g.connect(pan); pan.connect(rig.bus);
      const os = [['sawtooth', 1, 0.30], ['sawtooth', 1.012, 0.24], ['square', 0.5, 0.16], ['sawtooth', 2.01, 0.10]].map(([type, k, v]) => { const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = 96 * k; a.gain.value = v; o.connect(a); a.connect(lp); o.start(); return [o, k]; });
      snd = { g, lp, pan, os, end: 0 }; was.d = 0;
    }
    if (!snd) return; const t = ctx.currentTime, c = Render.cam, q = sub(A.p, c.pos), d = len(q) || 1;
    if (!A.on) { snd.g.gain.setTargetAtTime(0, t, 0.25); if ((snd.end += dt) > 1.5) { for (const [o] of snd.os) o.stop(); snd.pan.disconnect(); snd = null; } return; }
    snd.end = 0; const vr = was.d && dt > 0 ? clamp((d - was.d) / dt, -90, 90) : 0; was.d = d; was.f = damp(was.f == null ? 1 : was.f, 340 / (340 + vr), 8, dt);
    for (const [o, k] of snd.os) o.frequency.setTargetAtTime(96 * k * was.f, t, 0.03); snd.lp.frequency.setTargetAtTime(420 + 2600 / (1 + d / 14), t, 0.05); snd.g.gain.setTargetAtTime(0.34 / (1 + pow(d / 22, 1.6)) * smooth(0, 0.5, A.t), t, 0.05); if (snd.pan.pan) snd.pan.pan.setTargetAtTime(clamp(dot(q, c.right) / d, -1, 1) * 0.7, t, 0.05);
  }
  // (the picture streaks as if all of it stood still (09_post.js, Post.others): told how far the machine went since the last frame, it stays sharp)
  const last = [0, 0, 0]; let had = false; A.blur = { c: [0, 0, 0], r: 3.7, m: [0, 0, 0] };
  App.onTick.push(dt => {
    if (App.ready && !making && R.active && App.gfx) A.build(); A.t = A.on ? A.t + dt : 0; hum(dt);
    const o = Render.origin, b = A.blur, k = Post.others.indexOf(b); if (A.on) { for (let i = 0; i < 3; i++) { b.c[i] = A.p[i] - o[i]; b.m[i] = had ? A.p[i] - last[i] : 0; last[i] = A.p[i]; } if (k < 0) Post.others.push(b); } else if (k >= 0) Post.others.splice(k, 1); had = A.on;
  });
})();
