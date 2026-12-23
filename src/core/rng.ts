/** Générateur aléatoire à graine (mulberry32) : une même graine redonne le même donjon. */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Entier entre a et b inclus. */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  range(a: number, b: number): number { return a + this.next() * (b - a); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.next() * l.length)]; }
  shuffle<T>(l: T[]): T[] {
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  /** Tirage pondéré : [[valeur, poids], ...] */
  weighted<T>(l: readonly (readonly [T, number])[]): T {
    let r = this.next() * l.reduce((s, x) => s + x[1], 0);
    for (const [v, w] of l) { r -= w; if (r <= 0) return v; }
    return l[l.length - 1][0];
  }
}
