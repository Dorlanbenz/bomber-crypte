// Évalue une expression dans le jeu : node scripts/probe.mjs "t=2&h=artificier&bot" secondes "expression JS (g = jeu)" [capture.jpg]
import puppeteer from 'puppeteer-core';
const [q, sec, expr, shot] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', (e.stack ?? e.message).slice(0, 500)));
await p.goto('http://localhost:5199/?' + q); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log(await p.evaluate((s, x) => { const g = window.game; if (g.state === 'cine') window.step(230); const er = g.eng.render; g.eng.render = () => {}; if (s > 0) window.step(s * 60); g.eng.render = er; const r = (0, eval)('(g=>{' + x + '})')(g); window.step(2); return typeof r === 'string' ? r : JSON.stringify(r); }, +sec, expr));
if (shot) { await new Promise(r => setTimeout(r, 700)); await p.screenshot({ path: shot, type: 'jpeg', quality: 85 }); } await b.close();
