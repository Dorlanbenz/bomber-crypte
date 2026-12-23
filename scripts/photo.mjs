// Mode photo : entre, essaie les rendus, enregistre, ressort. node scripts/photo.mjs [préfixe de captures]
import puppeteer from 'puppeteer-core';
const [pre] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); p.on('console', m => m.type() === 'error' && console.log('console', m.text().slice(0, 300)));
await p.goto('http://localhost:5199/?t=1&h=chevalier&lvl=8&s=101', { waitUntil: 'load' }); await p.waitForFunction(() => ['cine', 'play'].includes(window.game?.state), { timeout: 60000 });
await p.evaluate(() => { const g = window.game; g.god = true; for (let i = 0; i < 900 && g.state === 'cine'; i++) window.step(1, 1 / 30); g.pause(); }); await wait(300);
const shot = async n => { if (pre) { await p.evaluate(() => window.step(40)); await wait(150); await p.screenshot({ path: `${pre}${n}.jpg`, quality: 82 }); } };
await p.click('[data-a="p"]'); await shot('entree');
for (const [l, f] of [['sarcelle', 20], ['argent', 36], ['noir', 62], ['nuit', 36], ['pellicule', 20], ['braise', 36]]) { await p.click(`[data-l="${l}"]`); await p.click(`[data-f="${f}"]`); await shot(l); }
await p.mouse.move(500, 300); await p.mouse.down(); await p.mouse.move(700, 340, { steps: 5 }); await p.mouse.up(); await p.mouse.wheel({ deltaY: -300 }); await shot('tourne');
console.log(JSON.stringify(await p.evaluate(() => { const P = window.game.photo, t = window.game.time; const u = P.save(); return { yaw: P.y, hauteur: P.p, distance: P.d, image: u.length, temps: t }; })));
await p.click('[data-c="keep"]'); await p.click('[data-c="out"]'); await wait(200);
console.log(JSON.stringify(await p.evaluate(() => { const g = window.game; const a = { etat: g.state, photo: !!g.photo, look: g.opt.look, fov: g.eng.camera.fov, barre: document.querySelector('#ui').className }; g.unpause(); return { ...a, apres: g.state }; }))); await shot('jeu');
await b.close();
