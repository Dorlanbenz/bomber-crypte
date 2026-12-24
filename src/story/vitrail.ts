/** Vitraux des cartons de l'histoire : des éclats de verre autour d'un foyer, puis des figures cernées de plomb. */
import { Rng } from '../core/rng.ts';

export type Plate = 'meches' | 'flambeau' | 'nuit' | 'zero' | 'ciel' | 'bougie' | 'cercle' | `z${number}`;

const W = 300, H = 400, OGIVE = `M14 ${H - 10}V170Q14 66 150 10Q286 66 286 170V${H - 10}Z`;
const mix = (a: string, b: string, k: number): string => { const p = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, '0')).join(''); };

/** Le fond : anneaux d'éclats autour du foyer, du plus chaud au plus froid. `out` éteint le verre. */
function glass(seed: number, cx: number, cy: number, cols: string[], rays = 16): string {
  const r = new Rng(seed), R = [0, 34, 66, 104, 150, 206, 280, 380], P: [number, number][][] = R.map((d, i) => Array.from({ length: rays }, (_, k) => { const a = (k + (i % 2 ? 0.5 : 0) + r.range(-0.2, 0.2)) / rays * Math.PI * 2, q = d * r.range(0.92, 1.08); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; })); let s = '';
  const f = (n: number) => n.toFixed(1);
  for (let i = 1; i < R.length; i++) for (let k = 0; k < rays; k++) {
    const o = i % 2 ? 0 : 1, a = P[i - 1], b = P[i], n = (k + 1) % rays, base = mix(cols[Math.min(cols.length - 1, i - 1)], cols[Math.min(cols.length - 1, i)], r.next()), c = mix(base, r.chance(0.5) ? '#000000' : '#ffffff', r.range(0, 0.16));
    const q = i === 1 ? [[cx, cy], b[k], b[n]] : [a[k], b[k], b[n], a[n]]; void o; s += `<path d="M${q.map(v => f(v[0]) + ' ' + f(v[1])).join('L')}Z" fill="${c}" style="animation-delay:${f(i * 0.11 + r.next() * 0.25)}s"/>`;
  }
  return `<g class="gl">${s}</g>`;
}
const flame = (x: number, y: number, k = 1, lit = true): string => lit ? `<g class="fl" style="transform-origin:${x}px ${y}px"><path d="M${x} ${y - 34 * k}Q${x + 17 * k} ${y - 12 * k} ${x + 9 * k} ${y - 2 * k}Q${x} ${y + 5 * k} ${x - 9 * k} ${y - 2 * k}Q${x - 15 * k} ${y - 13 * k} ${x} ${y - 34 * k}Z" fill="#ffb030"/><path d="M${x} ${y - 19 * k}Q${x + 7 * k} ${y - 7 * k} ${x} ${y}Q${x - 7 * k} ${y - 7 * k} ${x} ${y - 19 * k}Z" fill="#fff4c0" stroke="none"/></g>` : `<path d="M${x} ${y}q4 -9 -2 -16t3 -14" fill="none" stroke="#6a6478" stroke-width="2.4"/>`;
const candle = (x: number, y: number, h: number, w: number, lit = true, col = '#f0e2c0'): string => `<path d="M${x - w} ${y}V${y - h}Q${x - w * 0.4} ${y - h - w * 0.5} ${x + w * 0.2} ${y - h}T${x + w} ${y - h + 2}V${y}Z" fill="${lit ? col : '#4a4658'}"/><path d="M${x - w * 0.5} ${y - h}v${h * 0.42}M${x + w * 0.45} ${y - h}v${h * 0.24}" stroke-width="2"/><path d="M${x} ${y - h - 1}v-7" stroke-width="3"/>${flame(x, y - h - 7, w / 11, lit)}`;
/** Une silhouette encapuchonnée : `sit` l'assied, les genoux contre elle. */
const folk = (x: number, y: number, k: number, col: string, sit = false): string => `<g transform="translate(${x} ${y}) scale(${k})">${sit ? `<path d="M-19 0Q-22 -26 -8 -32H8Q15 -28 17 -17Q27 -14 26 0Z" fill="${col}"/><path d="M8 -14L22 -20L26 0" fill="none"/>` : `<path d="M-15 0Q-18 -30 -8 -40H8Q18 -30 15 0Z" fill="${col}"/><path d="M0 -38V0" fill="none" stroke-width="2"/>`}<path d="M0 ${sit ? -60 : -70}Q17 ${sit ? -52 : -62} 13 ${sit ? -34 : -42}Q0 ${sit ? -26 : -34} -13 ${sit ? -34 : -42}Q-17 ${sit ? -52 : -62} 0 ${sit ? -60 : -70}Z" fill="${mix(col, '#000000', 0.18)}"/><circle cx="0" cy="${sit ? -40 : -48}" r="8" fill="#f6d8b0"/></g>`;
const roofs = (y: number, c = '#2a2338'): string => { let s = ''; for (const [x, h, w] of [[26, 34, 24], [70, 52, 22], [112, 30, 26], [156, 66, 18], [196, 36, 26], [240, 50, 24], [276, 32, 22]]) s += `<path d="M${x - w} ${H}V${y - h * 0.4}L${x} ${y - h - 16}L${x + w} ${y - h * 0.4}V${H}Z" fill="${c}"/><rect x="${x - 5}" y="${y - h * 0.3}" width="10" height="13" fill="${h % 4 ? '#ffc860' : '#51486a'}" stroke-width="2"/>`; return s; };

const WARM = ['#fff2b8', '#ffd060', '#f5a03a', '#d8602e', '#96324a', '#4a2a60', '#2a2350'], COLD = ['#4a4a70', '#3a3c66', '#30335a', '#282a4e', '#222344', '#1c1c3a', '#18182f'], DUSK = ['#ffe6a0', '#f0a050', '#c0604a', '#70406a', '#3c3468', '#2a2a58', '#1e2148'], SKY = ['#ffffff', '#fff0b0', '#ffd878', '#8cc8d8', '#4a8ab8', '#2f5c98', '#27427a'];

function draw(p: Plate): string {
  if (p[0] === 'z' && p !== 'zero') {
    const n = +p.slice(1); let s = glass(40 + n, 150, 196, n === 13 ? WARM : n > 10 ? COLD : DUSK);
    for (let i = 1; i <= 13; i++) { const a = -Math.PI / 2 + (i - 7) / 13 * Math.PI * 1.72, x = 150 + Math.cos(a) * 106, y = 214 + Math.sin(a) * 118, me = i === n; if (me) s += `<circle cx="${x.toFixed(1)}" cy="${(y - 12).toFixed(1)}" r="25" fill="#ffd87a" class="nim"/>`; s += candle(+x.toFixed(1), +y.toFixed(1) + 6, i === 13 ? 26 : 8 + (i * 7) % 13, 7.5, i === 13 || (me && n < 11)); }
    return s + `<circle cx="150" cy="222" r="56" fill="${n === 11 ? '#20203a' : '#e8c070'}"/>` + folk(150, 268, 1.24, n === 13 ? '#c0452e' : n === 12 ? '#8a6a20' : n === 11 ? '#3c3a6a' : '#6a7a9a') + (n === 12 ? '<path d="M132 192l4 -17l8 9l6 -13l6 13l8 -9l4 17Z" fill="#ffd040"/>' : '');
  }
  if (p === 'meches') { let s = glass(3, 150, 190, DUSK); for (const [x, h, c] of [[58, 48, '#d8b0a0'], [104, 74, '#c8d8b8'], [150, 40, '#f0e2c0'], [198, 84, '#b8c0e0'], [244, 56, '#e0c088']] as const) s += candle(x, 330, h, 17, true, c); return s + `<path d="M0 330H300V400H0Z" fill="#4a3040"/>` + folk(150, 392, 0.86, '#c0452e'); }
  if (p === 'flambeau') return glass(9, 150, 150, WARM) + `<path d="M136 372L126 206H174L164 372Z" fill="#7a4c2c"/><path d="M112 206Q150 226 188 206L180 184H120Z" fill="#c8963c"/>` + flame(150, 182, 3.1) + folk(62, 384, 1.3, '#c0452e') + folk(238, 384, 1.3, '#3f6ab8');
  if (p === 'nuit') return glass(17, 150, 128, COLD) + `<circle cx="150" cy="128" r="50" fill="#0c0b16"/><path d="M118 100L144 122L136 146L166 158M144 122L176 108" fill="none" stroke="#ff8a3a" stroke-width="3"/>` + roofs(330) + flame(150, 386, 0.9);
  if (p === 'zero') return glass(23, 150, 190, WARM) + `<path fill-rule="evenodd" d="M150 88C216 88 232 140 232 200S216 312 150 312S68 260 68 200S84 88 150 88ZM150 130C122 130 112 160 112 200S122 270 150 270S188 240 188 200S178 130 150 130Z" fill="#f0e2c0"/>` + flame(150, 246, 2.5) + roofs(398, '#3a2434');
  if (p === 'ciel') { let s = glass(31, 150, 104, SKY); for (let i = 0; i < 9; i++) { const y = 388 - i * 25, w = 84 - i * 7.6, x = 150 + Math.sin(i * 0.9) * 22; s += `<path d="M${(x - w).toFixed(1)} ${y}h${(w * 2).toFixed(1)}l-7 -20h${(14 - w * 2).toFixed(1)}Z" fill="${mix('#c8a878', '#fff6dc', i / 9)}"/>`; } return s + candle(150, 164, 42, 20) + folk(152, 372, 0.7, '#c0452e'); }
  if (p === 'cercle') { let s = glass(51, 150, 190, SKY); const N = 14; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 - Math.PI / 2, x = 150 + Math.cos(a) * 104, y = 200 + Math.sin(a) * 116; s += folk(+x.toFixed(1), +(y + 26).toFixed(1), 0.62, ['#c0452e', '#3f6ab8', '#4f8a4a', '#8a5aa8', '#c8963c', '#4a8a96', '#a84a6a'][i % 7]) + flame(+x.toFixed(1), +(y - 20).toFixed(1), 0.62); } return s + `<circle cx="150" cy="196" r="44" fill="#fff2b8"/>` + flame(150, 218, 1.7); }
  return glass(1, 150, 150, WARM, 20) + `<path d="M86 400V268Q104 250 126 262T176 258T214 268V400Z" fill="#f0e2c0"/><path d="M104 264v52M190 264v34M150 260v24" stroke-width="3"/><path d="M150 40C204 104 220 158 198 214Q176 256 150 256T102 214C80 158 96 104 150 40Z" fill="#ff9a2a" class="nim"/><path d="M150 96C184 142 192 180 178 220Q166 246 150 246T122 220C108 180 116 142 150 96Z" fill="#ffe79a" stroke="none"/>` + folk(150, 250, 1.35, '#5a3a4a', true);
}
/** L'image complète, prête à poser dans un carton. */
export const vitrail = (p: Plate): string => `<svg class="vit" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><clipPath id="og"><path d="${OGIVE}"/></clipPath></defs><g clip-path="url(#og)" stroke="#0a0810" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${draw(p)}</g><path d="${OGIVE}" fill="none" stroke="#1a1420" stroke-width="13"/><path d="${OGIVE}" fill="none" stroke="#6a5a48" stroke-width="4"/></svg>`;
