// The map in the corner while skiing: the snow round the skier, laid back in perspective and turned the way the lens looks, see-through, with
// the runs, the lifts, the buildings and the place marked to fly to. Only over the resort. A click on it opens the whole sheet.
if (!Par.W) (() => {
  const R = Resort, D = CandanchuData, G = Game, { hypot, min, max, sin, cos, atan2, PI } = Math;
  const host = document.getElementById('cand-hud'), app = document.getElementById('app'), style = document.createElement('style'), box = document.createElement('div');
  style.textContent = `
  #app { --mini: clamp(190px, 40vmin, 330px); }
  #app:not(.desk) { --mini: clamp(140px, 36vmin, 200px); }
  #cand-mini { position: absolute; left: var(--gl); bottom: var(--gb); width: var(--mini); height: calc(var(--mini) * .62); overflow: hidden; border-radius: 12px; pointer-events: auto; cursor: pointer;
    background: rgba(7, 16, 24, .24); box-shadow: inset 0 0 0 1px rgba(244, 247, 251, .20), 0 4px 22px rgba(5, 8, 13, .28); opacity: .9; transition: opacity .3s ease; }
  #cand-mini:hover { opacity: 1; }
  #cand-mini canvas { position: absolute; pointer-events: none; }
  #cand-mini .flat { -webkit-mask-image: linear-gradient(to bottom, transparent 1.3%, #000 47.2%); mask-image: linear-gradient(to bottom, transparent 1.3%, #000 47.2%); }
  #app.cand-mini.desk #hud .spd { left: calc(var(--gl) + var(--mini) + 22px); }
  #app:not(.desk) #cand-mini { bottom: auto; top: calc(var(--gt) + var(--spd) * .9 + 34px); }
  #app.cand-mini:not(.desk) #hint { top: calc(var(--gt) + var(--spd) * .9 + 42px + var(--mini) * .62); }
  #app.daycard #cand-mini { opacity: .3; }
  #app.photo #cand-hud { visibility: hidden; }`;
  box.id = 'cand-mini'; box.setAttribute('role', 'button'); box.setAttribute('aria-label', 'Abrir el plano'); box.innerHTML = '<canvas class="flat"></canvas><canvas class="top"></canvas>';
  host.append(style, box); box.onclick = () => document.getElementById('cand-map').click();
  const [flat, top] = box.querySelectorAll('canvas'), g = flat.getContext('2d'), t = top.getContext('2d');

  // the lie of the land in the dark, lit from one side, a contour every fifty metres: 4 m to a pixel, made once
  const X0 = -2900, Z0 = -3250, STEP = 4, NW = 960, NH = 1090; let relief = null, asked = false;
  function makeRelief() {
    const c = document.createElement('canvas'); c.width = NW; c.height = NH; const q = c.getContext('2d'), im = q.createImageData(NW, NH), d = im.data;
    for (let j = 0, k = 0; j < NH; j++) for (let i = 0; i < NW; i++, k += 4) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, y = R.altitude(x, z), s = clamp((y - R.altitude(x - 8, z - 8)) * 5, -46, 60), line = y % 50 < 1.4 ? 26 : 0;
      d[k] = 62 + s * 0.8 + line; d[k + 1] = 84 + s * 0.9 + line; d[k + 2] = 102 + s + line; d[k + 3] = 100;
    }
    q.putImageData(im, 0, 0); relief = c;
  }
  const trace = p => { const q = new Path2D(); p.forEach(([x, z], i) => i ? q.lineTo(x, z) : q.moveTo(x, z)); return q; };
  // (p: the line; x z, r: the circle it lies in, to leave out what is not near)
  const thing = (line, more) => { const X = line.map(q => q[0]), Z = line.map(q => q[1]), a = min(...X), b = max(...X), c = min(...Z), d = max(...Z); return { p: trace(line), x: (a + b) / 2, z: (c + d) / 2, r: hypot(b - a, d - c) / 2, ...more }; };
  const runs = D.runs.map(r => thing(r[2], { r0: r, c: r[1] === 'advanced' ? '#0c1218' : R.kinds[r[1]].color })), lifts = D.lifts.map(l => thing(l[2], { base: l[2][0] })), village = new Path2D();
  for (const h of CandanchuObra.houses) { h[3].forEach(([x, z], i) => i ? village.lineTo(x, z) : village.moveTo(x, z)); village.closePath(); }

  // the sheet is a canvas laid back by the page itself; what stands upright on it (arrow, marks) is put through the same sum here
  // (WIDE, TALL: how large that canvas is, in widths and heights of the box, and UP: how far down it the skier stands. Laid back, the box shows 1.55 of it across, 1.61 ahead and 0.35 behind)
  const LEAN = 46 * PI / 180, DEEP = 2.1, WIDE = 1.6, TALL = 2.0, UP = 1.64; let nets = null, w = 0, h = 0, dpr = 1, span = 190, clock = 0;
  function fit() {
    const bw = box.clientWidth, bh = box.clientHeight, r = min(devicePixelRatio || 1, 2); if (!bw || bw === w && bh === h && r === dpr) return !!bw; w = bw; h = bh; dpr = r;
    const cw = w * WIDE, ch = h * TALL, ox = cw / 2, oy = h * UP; flat.width = cw * r; flat.height = ch * r; top.width = w * r; top.height = h * r;
    flat.style.cssText = `width:${cw}px;height:${ch}px;left:${w / 2 - ox}px;top:${h * 0.72 - oy}px;transform-origin:${ox}px ${oy}px;transform:perspective(${h * DEEP}px) rotateX(${LEAN}rad)`; top.style.cssText = `width:${w}px;height:${h}px;left:0;top:0`;
    return true;
  }
  function draw(dt) {
    if (!fit()) return;
    const s = G.s, p = s.p, f = Render.cam.fwd, sp = hypot(s.v[0], s.v[2]), yaw = atan2(f[0], -f[2]);
    span = damp(span, R.flying ? 430 + min(500, max(0, s.e || 0)) * 0.5 : lerp(150, 290, smooth(3, 28, sp)), 1.2, dt);      // (half the width of what it shows, in metres)
    const k = w / 2 / span, c = cos(yaw), n = sin(yaw), q = dpr * k, ox = w * WIDE / 2 * dpr, oy = h * UP * dpr, m = v => v / k;
    const A = c * q, B = n * q; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, flat.width, flat.height); g.setTransform(A, -B, B, A, ox - p[0] * A - p[2] * B, oy + p[0] * B - p[2] * A);
    const reach = 2.6 * span + m(12), close = o => hypot(o.x - p[0], o.z - p[2]) < o.r + reach, here = runs.filter(close);          // (the corner of the box farthest from the skier is 2.6 times `span` away)
    if (relief) g.drawImage(relief, X0, Z0, NW * STEP, NH * STEP);
    g.lineJoin = g.lineCap = 'round'; g.fillStyle = 'rgba(226,232,238,.75)'; g.fill(village);
    const tg = R.target; if (tg) { const r = runs.find(q => q.r0 === tg.run); g.lineWidth = m(11); g.strokeStyle = '#ff8a3d'; g.stroke(r.p); }
    g.lineWidth = m(6.2); g.strokeStyle = 'rgba(240,246,250,.85)'; for (const r of here) g.stroke(r.p);
    g.lineWidth = m(3.8); for (const r of here) { g.strokeStyle = r.c; g.stroke(r.p); }
    g.setLineDash([m(5), m(5)]); g.lineCap = 'butt'; g.lineWidth = m(1.6); g.strokeStyle = 'rgba(10,18,26,.9)'; for (const l of lifts) if (close(l)) g.stroke(l.p); g.setLineDash([]);
    nets = nets || (R.nets || []).map(l => thing(l)); g.lineWidth = m(2); g.strokeStyle = '#ff7a2e'; for (const q of nets) if (close(q)) g.stroke(q.p);
    if (tg && R.flying) { g.setLineDash([m(7), m(6)]); g.lineWidth = m(2.4); g.strokeStyle = '#ffb27a'; g.beginPath(); g.moveTo(p[0], p[2]); g.lineTo(tg.x, tg.z); g.stroke(); g.setLineDash([]); }
    // upright things. at(x, z): where that place falls in the box
    const at = (x, z) => { const a = ((x - p[0]) * c + (z - p[2]) * n) * k, b = (-(x - p[0]) * n + (z - p[2]) * c) * k, e = h * DEEP / max(h * 0.2, h * DEEP - b * sin(LEAN)); return [w / 2 + a * e, h * 0.72 + b * cos(LEAN) * e]; };
    const held = (q, r) => { const u = q[0] - w / 2, v = q[1] - h * 0.72, e = min(1, (w / 2 - r) / (Math.abs(u) || 1e-6), v < 0 ? (h * 0.72 - r) / -v : (h * 0.28 - r) / (v || 1e-6)); return [w / 2 + u * e, h * 0.72 + v * e, e < 1]; };
    t.setTransform(dpr, 0, 0, dpr, 0, 0); t.clearRect(0, 0, w, h); t.textAlign = 'center'; t.textBaseline = 'middle';
    for (const l of lifts) { const [x, y] = at(...l.base); if (x < 6 || x > w - 6 || y < h * 0.16 || y > h - 6) continue; t.fillStyle = 'rgba(10,20,30,.88)'; t.beginPath(); t.arc(x, y, 6.5, 0, 7); t.fill(); t.fillStyle = '#fff'; t.beginPath(); t.moveTo(x, y - 3.6); t.lineTo(x + 3.2, y + 2.4); t.lineTo(x - 3.2, y + 2.4); t.fill(); }
    if (tg) { const [x, y] = held(at(tg.x, tg.z), 11); t.fillStyle = '#ff6a1f'; t.strokeStyle = '#fff'; t.lineWidth = 2; t.beginPath(); t.moveTo(x, y - 7.5); t.lineTo(x + 7.5, y); t.lineTo(x, y + 7.5); t.lineTo(x - 7.5, y); t.closePath(); t.fill(); t.stroke(); }
    { const [x, y] = held(at(p[0] + R.north[0] * 4000, p[2] + R.north[1] * 4000), 11); t.fillStyle = 'rgba(10,20,30,.82)'; t.beginPath(); t.arc(x, y, 8, 0, 7); t.fill(); t.fillStyle = '#fff'; t.font = '700 10px system-ui'; t.fillText('N', x, y + 0.5); }
    const e = G.root.fwd, turn = atan2(e[0], -e[2]) - yaw; t.save(); t.translate(w / 2, h * 0.72); t.scale(1, 0.86); t.rotate(turn); t.beginPath(); t.moveTo(0, -10.5); t.lineTo(7.6, 8); t.lineTo(0, 4.2); t.lineTo(-7.6, 8); t.closePath(); t.lineJoin = 'round'; t.lineWidth = 3.4; t.strokeStyle = 'rgba(8,16,24,.9)'; t.stroke(); t.fillStyle = '#fff'; t.fill(); t.restore();
  }
  App.onTick.push((dt, drawn) => {
    if (!asked && App.ready && R.active) { asked = true; Kit.later(makeRelief); }
    const on = !host.hidden && !R.mapOpen(); app.classList.toggle('cand-mini', !host.hidden); box.style.visibility = on ? '' : 'hidden';
    if (on && drawn && (clock += dt) > 1 / 32) { draw(clock); clock = 0; }          // (thirty times a second are plenty)
  });
})();
