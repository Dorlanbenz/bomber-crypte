// Planche de contact : node scripts/grid.mjs sortie.jpg colonnes largeur image1 image2 ...
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
export async function grid(b, out, cols, w, files) {
  const p = await b.newPage(); const h = Math.round(w * 9 / 16);
  await p.setViewport({ width: cols * w, height: Math.ceil(files.length / cols) * h });
  await p.setContent('<body style="margin:0;font-size:0;background:#000">' + files.map(f => `<img style="width:${w}px;height:${h}px" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}">`).join('') + '</body>');
  await p.screenshot({ path: out, type: 'jpeg', quality: 80 }); await p.close();
}
if (process.argv[1].endsWith('grid.mjs')) {
  const [out, c, w, ...f] = process.argv.slice(2); const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }); await grid(b, out, +c, +w, f); await b.close();
}
