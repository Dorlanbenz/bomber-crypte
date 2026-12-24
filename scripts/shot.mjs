// Captures d'écran sans fenêtre : node scripts/shot.mjs sortie "?l=0" ["?l=1" ...]
import puppeteer from 'puppeteer-core';
const [out, ...urls] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--no-first-run'], defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage(); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') console.log('[' + m.type() + ']', m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('ERREUR', e.message));
let i = 0;
for (const u of urls) {
  await p.goto('http://localhost:5199/' + u); await p.waitForFunction('window.ready', { timeout: 60000 }).catch(() => console.log('pas prêt'));
  console.log(u, JSON.stringify(await p.evaluate(() => { window.step?.(20); const t = performance.now(); let r; for (let k = 0; k < 15; k++) r = window.step?.(1); return { ...r, moy: (performance.now() - t) / 15 }; })));
  await p.screenshot({ path: `${out}${i++}.jpg`, type: 'jpeg', quality: 82 });
}
await b.close();
