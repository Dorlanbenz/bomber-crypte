// Planche image par image : node scripts/film.mjs sortie.jpg "requête" "JS de préparation (g, I)" pas(images entre vues) nombre [zoom] [colonnes]
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const [out, q, prep, st = '3', n = '12', zoom = '5.5', cols = '6'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 500)));
await p.goto('http://localhost:5199/?' + q); await p.waitForFunction('window.ready', { timeout: 60000 });
const url = await p.evaluate(async (prep, st, n, zoom, cols) => {
  const g = window.game; if (g.state === 'cine') window.step(230); const tick = (0, eval)('((g,h,V)=>{' + prep + '})')(g, g.hero, null) || (() => {});
  const W = 320, H = 300, rows = Math.ceil(n / cols), c = document.createElement('canvas'); c.width = W * cols; c.height = H * rows; const x = c.getContext('2d'), R = g.eng.renderer, el = R.domElement;
  for (let i = 0; i < n; i++) {
    const er = g.eng.render; for (let k = 0; k < st; k++) { tick(i * st + k); if (k < st - 1) g.eng.render = () => {}; else g.eng.render = er; window.step(1); }
    const z = zoom / 14.5, sw = el.width * 0.46 * z * (W / 320), sh = sw * H / W; const v = g.eng.camera.position.clone().set(g.hero.x, 1, g.hero.z).project(g.eng.camera), cx = (v.x + 1) / 2 * el.width, cy = (1 - v.y) / 2 * el.height;
    er.call(g.eng, 0, 0); x.drawImage(el, cx - sw / 2, cy - sh / 2, sw, sh, (i % cols) * W, Math.floor(i / cols) * H, W, H); x.fillStyle = '#fff'; x.font = '16px sans-serif'; x.fillText(String(i * st), (i % cols) * W + 6, Math.floor(i / cols) * H + 18);
  }
  return c.toDataURL('image/jpeg', 0.88);
}, prep, +st, +n, +zoom, +cols);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
