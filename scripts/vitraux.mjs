// Planche des vitraux : node scripts/vitraux.mjs sortie.jpg
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio'], defaultViewport: { width: 1500, height: 860 } }); const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message));
await p.goto('http://localhost:5199/?hist=0'); await p.waitForFunction('window.ready', { timeout: 60000 });
await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#000;z-index:9999;display:grid;grid-template-columns:repeat(6,1fr);gap:6px;justify-items:center'; d.innerHTML = ['meches', 'flambeau', 'nuit', 'zero', 'ciel', 'cercle', 'bougie', 'z1', 'z2', 'z11', 'z12', 'z13'].map(x => window.VIT(x).replace('class="vit"', 'class="vit" style="height:420px;margin:0"')).join(''); document.body.append(d); });
await new Promise(r => setTimeout(r, 2500)); await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 88 }); await b.close();
