// Panneaux : crédits des musiques, marchand (achat d'un objet de poche). node scripts/panneaux.mjs dossier
import puppeteer from 'puppeteer-core'; const dir = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.stack.slice(0, 400)));
await p.goto('http://localhost:5199/?t=1&h=chevalier&lvl=6&d=1&s=5&q=bas'); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log(await p.evaluate(() => { const g = window.game; window.step(430); g.run.gold = 900; g.things.make('merchant', g.hero.x + 1.5, g.hero.z, 0, 0); const t = window.T0 = g.things.list.filter(x => x.offers).pop(); g.panel('shop', t); return document.querySelector('.panel')?.innerText.replace(/\n+/g, ' | ').slice(0, 700); }));
await p.screenshot({ path: dir + '/0.jpg', type: 'jpeg', quality: 75 });
console.log(await p.evaluate(() => { const g = window.game, B = () => [...document.querySelectorAll('.panel button')], avant = [g.run.gold, g.pouch.list.length]; const i = window.T0.offers.findIndex(o => /seul usage/.test(o.text)); document.querySelector('[data-o="' + i + '"]')?.click(); return JSON.stringify({ i, avant, apres: [g.run.gold, g.pouch.list.length], sac: g.pouch.list }); }));
await p.evaluate(() => { const g = window.game; g.ui.music(() => {}); }); await p.screenshot({ path: dir + '/1.jpg', type: 'jpeg', quality: 75 }); await b.close();
