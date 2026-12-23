/** Équilibre d'un boss : une jauge que les coups vident. Vide, il s'ouvre un court instant, puis se relève, résiste, et devient plus dur à renverser. */
export const BALANCE = [
  { share: 0.11, grow: 1.12, open: 2.8, hold: 4.5 },
  { share: 0.13, grow: 1.22, open: 2.6, hold: 5.5 },
  { share: 0.145, grow: 1.35, open: 2.2, hold: 6.5 },
] as const;

export class Balance {
  /** Ce qu'il reste, de 0 à 1. */
  left = 1; falls = 0; open = 0; hold = 0; private weight: number; private rule: (typeof BALANCE)[number];
  /** `weight` : 1 pour un boss moyen, plus pour les massifs. `diff` : 0 Novice, 1 Normal, 2 Cauchemar. */
  constructor(weight: number, diff: number) { this.weight = weight; this.rule = BALANCE[diff] ?? BALANCE[1]; }
  /** Part de sa vie qu'il faut lui retirer pour le renverser cette fois-ci. */
  get cost(): number { return this.rule.share * this.weight * this.rule.grow ** this.falls; }
  get steady(): boolean { return this.open > 0 || this.hold > 0; }
  /** `hp` : part de vie retirée. `jolt` : secousse directe, en part de jauge. Renvoie la durée d'ouverture s'il tombe, 0 sinon. */
  hit(hp: number, jolt = 0): number {
    if (this.steady) return 0; this.left -= hp / this.cost + jolt / this.rule.grow ** this.falls; if (this.left > 0) return 0;
    this.left = 0; this.falls++; this.open = this.rule.open; return this.open;
  }
  /** Avance le temps. Vrai à l'instant où il se relève. */
  tick(dt: number): boolean {
    if (this.open > 0) { this.open -= dt; if (this.open > 0) return false; this.open = 0; this.hold = this.rule.hold; return true; }
    if (this.hold > 0) { this.hold = Math.max(0, this.hold - dt); this.left = 1 - this.hold / this.rule.hold; } return false;
  }
}
