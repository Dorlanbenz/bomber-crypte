// Décors de l'arène, puis pause, retour au titre et partie normale. Usage : node scripts/arene3.mjs préfixe
import P from 'puppeteer-core';
const pre = process.argv[2];
const b = await P.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
const wait = ms => new Promise(r => setTimeout(r, ms)), play = () => p.waitForFunction(() => window.game.state === 'play', { timeout: 60000 });
const lum = () => p.evaluate(() => { const g = window.game; return { yaw: g.yaw, soleil: +g.eng.sun.intensity.toFixed(2), ciel: +g.eng.hemi.intensity.toFixed(2), arene: !!g.arena, duo: g.input.duo, bombs: document.querySelector('.bombs') !== null, L: g.L ?? g.run?.level }; });
await p.goto('http://localhost:5199/'); await p.waitForSelector('[data-a=arena]', { timeout: 60000 }); await wait(1000);
await p.evaluate(() => { window.game.startArena('mage', 1, true); }); await play(); await wait(900);
for (let i = 1; i < 5; i++) { await p.evaluate(i => { const g = window.game; g.run.arena.round = i; g.run.level = [0, 2, 3, 1, 4][i]; void g.level(); }, i); await wait(400); await play(); await wait(1600); await p.screenshot({ path: `${pre}-r${i}.jpg`, type: 'jpeg' }); console.log('manche', i + 1, JSON.stringify(await lum())); }
for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape', { delay: 60 }); await wait(700); console.log('Échap', await p.evaluate(() => window.game.state)); } console.log('pause', await p.evaluate(() => window.game.state)); await p.screenshot({ path: `${pre}-pause.jpg`, type: 'jpeg' });
await p.evaluate(() => window.game.title()); await wait(2500); console.log('titre', JSON.stringify(await lum()));
await p.evaluate(() => { const g = window.game; (g.start ?? g.newRun).call(g, 'chevalier', 1); }).catch(e => console.log('départ', e.message.slice(0, 120))); await wait(6000); await p.keyboard.press('Space'); await wait(1500); console.log('partie', await p.evaluate(() => window.game.state), JSON.stringify(await lum())); await p.screenshot({ path: `${pre}-normal.jpg`, type: 'jpeg' });
console.log('erreurs', JSON.stringify(err.slice(0, 5))); await b.close();
