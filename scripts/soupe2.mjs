// Règles de la marmite : 21 recettes valides, une seule résurrection, effet perdu au retour. node scripts/soupe2.mjs
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 640, height: 360 } });
const p = await b.newPage(); p.on('pageerror', e => console.log('ERREUR', e.stack.slice(0, 400)));
await p.goto('http://localhost:5199/?hist=8&f=chevalier&lvl=6&q=bas&s=3'); await p.waitForFunction('window.ready', { timeout: 60000 });
console.log(await p.evaluate(async () => {
  const g = window.game, T = g.tale, s = T.story, out = []; g.eng.render = () => {}; const etat = n => out.push(`${n} : vie max ${g.sheet.maxHp}, repas ${s.meal ?? 'aucun'}, zone ${s.zone}`); window.step(200); etat('dehors à jeun');
  // Même chemin que la cuisine : on pose le repas puis on recalcule en changeant de zone.
  s.meal = 'gelee+os'; T.reap(); etat('mangé'); const tour = async z => { T.leaving = false; T.go(z, true); for (let i = 0; i < 40; i++) { window.step(20); await new Promise(r => setTimeout(r, 60)); } };
  await tour('bois'); etat('au bois avec bouillon'); out.push('réanimation 1 : ' + g.revive()); etat('après'); out.push('réanimation 2 : ' + g.revive());
  s.meal = 'gelee+gelee'; T.reap(); await tour('bois'); etat('gelée double'); await tour('lumignon'); etat('retour au village'); await tour('bois'); s.bag.os = 2; const vus = [], ga = g.gain; g.gain = function (...a) { vus.push(a[1]); return ga.apply(this, a); }; await tour('lumignon'); out.push('messages au retour, sac plein : ' + vus.join(' | ')); return out.join('\n'); }));
await b.close();
