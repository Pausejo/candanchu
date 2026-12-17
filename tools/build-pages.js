// What GitHub Pages serves, in dist/pages/: the game as one page, the pictures of the other mountains that it loads when they are chosen, and the licence.
//   node tools/build-pages.js            (builds dist/ first)
// dist/index.html is made for a host that puts its own document round it; here it is given one, or browsers would draw it in their old way.
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist'), out = path.join(dist, 'pages');
require('child_process').execFileSync(process.execPath, [path.join(root, 'build.js')], { stdio: 'inherit' });
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'assets'), { recursive: true });
const page = fs.readFileSync(path.join(dist, 'index.html'), 'utf8'), full = fs.statSync(path.join(dist, 'dev.html')).size;
// (build.js goes on without esbuild and leaves the page at its full size: good enough at home, not to be published without anybody noticing)
if (Buffer.byteLength(page) > full * 0.97) throw new Error('dist/index.html was not squeezed: esbuild did not run');
// (the icon of the tab: the badge on the aeroplane's tail, two summits before the sun)
const icon = '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#101c3d"/><circle cx="16" cy="15" r="11" fill="#f8b414"/><path d="M3 26 11 12l5 8 5-11 9 17z" fill="#d4152c" stroke="#f6f7f9" stroke-width="1.4" stroke-linejoin="round"/><path d="m11 12-2.6 4.6 2.2-.9 1.5 1.3 1.6-.8zM21 9l-2.9 6.2 2.4-1.2 1.4 1.6 2.4-.9z" fill="#f6f7f9"/></svg>') + '">\n';
fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html>\n<html lang="en">\n' + icon + page + '\n</html>\n');
const pics = fs.readdirSync(path.join(dist, 'assets')); for (const f of pics) fs.copyFileSync(path.join(dist, 'assets', f), path.join(out, 'assets', f));
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(out, 'LICENSE.txt'));
console.log('dist/pages', (Buffer.byteLength(page) / 1048576).toFixed(1) + ' MB and', pics.length, 'pictures');
