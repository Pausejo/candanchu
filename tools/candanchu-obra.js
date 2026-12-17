// Buildings, pylons and seats of Candanchú, from an OpenStreetMap extract, into src/03xb_candanchu_obra.js (data only, ODbL: docs/candanchu/DATOS.md).
//   curl -o map.osm 'https://api.openstreetmap.org/api/0.6/map?bbox=-0.57,42.74,-0.505,42.79'
//   node tools/candanchu-obra.js map.osm
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), xml = fs.readFileSync(process.argv[2], 'utf8');
const src = fs.readFileSync(path.join(root, 'src/03x_candanchu.js'), 'utf8'), D = JSON.parse(src.slice(src.indexOf('{')).trim().replace(/;$/, ''));
const un = s => s.replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const tags = s => Object.fromEntries([...s.matchAll(/<tag k="([^"]*)" v="([^"]*)"/g)].map(m => [m[1], un(m[2])])), attr = (s, k) => (new RegExp(' ' + k + '="([^"]*)"').exec(s) || [])[1];
const nodes = new Map(), ways = [];
for (const m of xml.matchAll(/<(node|way) ([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>)/g)) {
  const body = m[3] || '', head = ' ' + m[2];
  if (m[1] === 'node') nodes.set(attr(head, 'id'), { x: (+attr(head, 'lon') + 0.5564651) * 81835, z: (42.7716 - attr(head, 'lat')) * 111090 - 14, t: tags(body) });
  else ways.push({ id: attr(head, 'id'), n: [...body.matchAll(/<nd ref="(\d+)"/g)].map(q => q[1]), t: tags(body) });
}
const r1 = v => Math.round(v * 10) / 10;
// lifts, in the order and the direction of CandanchuData.lifts: seats to a carrier, persons an hour, and which points of the line are pylons
const lifts = D.lifts.map(([name, type, line, id]) => {
  const w = ways.find(q => q.id === id); if (!w) throw new Error('sin vía ' + id + ' ' + name);
  const on = line.map(([x, z]) => { let best = 1e9, hit = null; for (const r of w.n) { const n = nodes.get(r), d = Math.hypot(n.x - x, n.z - z); if (d < best) { best = d; hit = n; } } return best < 1 && hit.t.aerialway === 'pylon' ? 1 : 0; });
  return [+w.t['aerialway:occupancy'] || 1, +w.t['aerialway:capacity'] || 700, on.join('')];
});
// buildings within reach of the runs and the lifts; what each is, only as far as it changes how it looks
const lines = [...D.runs.map(r => r[2]), ...D.lifts.map(l => l[2])];
const near = (x, z) => { let m = 1e9; for (const p of lines) for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], dx = p[i][0] - a, dz = p[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a - dx * t, z - b - dz * t)); } return m; };
const houses = [];
for (const w of ways) {
  const b = w.t.building; if (!b || b === 'ruins' || w.t.ruins === 'yes' || w.t.abandoned === 'yes') continue;
  let p = w.n.map(r => nodes.get(r)).filter(Boolean).map(n => [r1(n.x), r1(n.z)]); if (p.length > 1 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop();
  if (p.length < 3) continue;
  let A = 0, cx = 0, cz = 0; p.forEach(([x, z], i) => { const q = p[(i + 1) % p.length]; A += x * q[1] - q[0] * z; cx += x / p.length; cz += z / p.length; }); A /= 2;
  if (near(cx, cz) > 700) continue;
  if (A < 0) p.reverse();
  const name = w.t.name || '', hut = /^Caseta|^Baños/.test(name) || Math.abs(A) < 60, big = /apartments|hotel|residential/.test(b) || /hotel|hostel/.test(w.t.tourism || '') || /^(Edificio|Complejo|Apartamentos)/.test(name);
  const lv = +w.t['building:levels'] || (hut ? 1 : big ? 5 : Math.abs(A) > 260 ? 4 : 2);
  houses.push([name.replace('Debuantes', 'Debutantes'), b === 'roof' ? 'roof' : hut ? 'hut' : big || lv > 3 ? 'block' : 'house', lv, p, w.id]);
}
fs.writeFileSync(path.join(root, 'src/03xb_candanchu_obra.js'), '// Ways © OpenStreetMap contributors, ODbL 1.0. Made by tools/candanchu-obra.js; see docs/candanchu/DATOS.md.\nconst CandanchuObra=' + JSON.stringify({ lifts, houses }) + ';\n');
const G = { type: 'FeatureCollection', features: houses.map(([name, kind, levels, p, id]) => ({ type: 'Feature', properties: { category: 'buildings', name, kind, levels, osm_id: id }, geometry: { type: 'Polygon', coordinates: [[...p, p[0]].map(([x, z]) => [+(x / 81835 - 0.5564651).toFixed(7), +(42.7716 - (z + 14) / 111090).toFixed(7)])] } })) };
fs.writeFileSync(path.join(root, 'docs/candanchu/edificios.geojson'), JSON.stringify(G));
const c = {}; for (const h of houses) c[h[1]] = (c[h[1]] || 0) + 1;
console.log('edificios', houses.length, c, 'postes', lifts.reduce((s, l) => s + [...l[2]].filter(q => q === '1').length, 0)); for (const h of houses) if (h[0]) console.log(' ', h[1], h[2], h[0]);
