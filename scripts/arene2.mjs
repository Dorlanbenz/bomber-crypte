// Arène à deux sur le même clavier : vraies touches, puis fin de manche. Usage : node scripts/arene2.mjs préfixe
import P from 'puppeteer-core';
const pre = process.argv[2];
const b = await P.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text()));
const wait = ms => new Promise(r => setTimeout(r, ms));
await p.goto('http://localhost:5199/'); await p.waitForSelector('[data-a=arena]', { timeout: 60000 }); await wait(1500);
await p.click('[data-a=arena]'); await wait(400); await p.click('[data-n="2"]'); await wait(700); if (pre) await p.screenshot({ path: pre + '-menu.jpg', type: 'jpeg' });
await p.click('.go');
const has = await p.waitForFunction(() => window.game?.state === 'play' && window.game.arena, { timeout: 60000 }).then(() => true, () => false);
if (!has) { console.log('pas de partie', await p.evaluate(() => [Object.keys(window).filter(k => /game|^g$/.test(k)), window.game?.state])); await b.close(); process.exit(1); }
const st = () => p.evaluate(() => { const g = window.game, A = g.arena; return A.all.map(f => { const o = f.foe ? f.foe.pos ?? f.foe : g.hero.pos ?? g.hero; return { n: f.name, h: f.hearts, x: +(o.x ?? 0).toFixed(2), z: +(o.z ?? 0).toFixed(2), out: f.out }; }); });
const bombs = () => p.evaluate(() => window.game.bombs?.length ?? window.game.combat?.bombs?.length ?? 'inconnu');
console.log('départ', JSON.stringify(await st()));
for (const k of ['ArrowLeft', 'ArrowUp']) { await p.keyboard.down(k); await wait(700); await p.keyboard.up(k); } console.log('après flèches', JSON.stringify(await st()));
await p.keyboard.press('Enter'); await wait(250); console.log('bombes après Entrée', await bombs());
await p.keyboard.down('KeyD'); await wait(700); await p.keyboard.up('KeyD'); console.log('après D', JSON.stringify(await st())); await p.keyboard.press('KeyB'); await wait(250); console.log('bombes après B', await bombs());
if (pre) await p.screenshot({ path: pre + '-jeu.jpg', type: 'jpeg' });
const t0 = Date.now(); let s; do { await wait(1000); s = await p.evaluate(() => window.game.state); } while (s === 'play' && Date.now() - t0 < 170000);
await wait(1800); console.log('fin', s, Math.round((Date.now() - t0) / 1000) + ' s', JSON.stringify(await st())); if (pre) await p.screenshot({ path: pre + '-fin.jpg', type: 'jpeg' });
console.log('erreurs', JSON.stringify(err.slice(0, 5))); await b.close();
