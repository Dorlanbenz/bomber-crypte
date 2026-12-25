// Photographie d'avance les portraits des formes simples (téléphone) : public/a/v/*.webp et src/data/visages.ts.
// À relancer quand une apparence change (CAST, FOES, HEROES). usage : npm run build, npm run tel, puis node scripts/visages.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 100000, args: ['--mute-audio', '--use-angle=d3d11', '--force_high_performance_gpu'], defaultViewport: { width: 844, height: 390, isMobile: true, hasTouch: true } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?visages`); await p.waitForFunction('window.visages', { timeout: 80000 });
const v = await p.evaluate(() => window.visages); await b.close(); const l = Object.keys(v).sort(); if (l.length < 20) throw new Error('trop peu de portraits : ' + l.length);
fs.mkdirSync('public/a/v', { recursive: true }); let o = 0; for (const n of l) { const d = Buffer.from(v[n].split(',')[1], 'base64'); o += d.length; fs.writeFileSync(`public/a/v/${n}.webp`, d); }
fs.writeFileSync('src/data/visages.ts', `/** Portraits livrés dans public/a/v, écrits par scripts/visages.mjs. */\nexport const VISAGES = new Set<string>(${JSON.stringify(l).replace(/"/g, "'").replace(/,/g, ', ')});\n`);
const vieux = fs.readdirSync('public/a/v').filter(f => !l.includes(f.replace('.webp', ''))); console.log(l.length, 'portraits,', Math.round(o / 1000), 'ko', vieux.length ? 'à retirer : ' + vieux.join(' ') : '');
