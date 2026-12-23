// Captures du titre et des menus : node scripts/menu.mjs préfixe
import puppeteer from 'puppeteer-core';
const pre = process.argv[2]; const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--mute-audio'], defaultViewport: { width: 1280, height: 720 } });
const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; }); p.on('pageerror', e => console.log('ERREUR', e.message));
await p.goto('http://localhost:5199/'); await p.waitForFunction("window.game?.state === 'title'", { timeout: 60000 }); await new Promise(r => setTimeout(r, 2500));
const cap = n => p.screenshot({ path: `${pre}-${n}.jpg`, type: 'jpeg', quality: 80 }); await cap('titre');
for (const a of ['duel', 'day', 'arena', 'sanc', 'mem', 'opt', 'keys']) { const sub = { duel: 'trials', day: 'trials', arena: 'trials', keys: 'learn' }[a], top = await p.$('nav [data-a=top]'); if (top) await top.click(); if (sub) await p.click(`nav [data-a=${sub}]`); await p.click(`nav [data-a=${a}]`); await new Promise(r => setTimeout(r, 900)); await cap(a); await p.evaluate(() => { (document.querySelector('.screen .back') ?? [...document.querySelectorAll('.screen button')].at(-1)).click(); }); await new Promise(r => setTimeout(r, 400)); }
await b.close();
