/** Armes légendaires : une par type d'arme, avec un pouvoir qui change la façon de jouer. */
export interface Legend { name: string; text: string; color: number; }
export const LEGENDS: Record<string, Legend> = {
  epee: { name: 'L’Aubépée', text: 'Le troisième coup et le coup chargé lancent un croissant de lumière.', color: 0xffe08a },
  hache: { name: 'Ronge-Os', text: 'Chaque coup sur la même cible frappe 8 % plus fort, jusqu’à +80 %.', color: 0xff7050 },
  espadon: { name: 'La Longue Veille', text: 'Le troisième coup et le coup chargé ouvrent une ligne de trois explosions.', color: 0xff9a40 },
  marteau: { name: 'Le Glas', text: 'Chaque ennemi abattu sonne la cloche : ses voisins sont étourdis.', color: 0xb0a0ff },
  arbalete: { name: 'Murmure', text: 'Le carreau rebondit sur deux autres ennemis.', color: 0x80e0ff },
  canon: { name: 'Mèche-Courte', text: 'L’impact sème trois petites charges qui sautent à leur tour.', color: 0xffb040 },
  dagues: { name: 'Les Deux Sœurs', text: 'Dans le dos : 75 % de dégâts en plus, et une esquive rendue.', color: 0xff80c0 },
  sceptre: { name: 'Racine-Monde', text: 'Un tir sur trois est un grand orbe de gel.', color: 0x70f0c0 },
  baguette: { name: 'La Bavarde', text: 'Toutes les six étincelles, une gerbe de neuf part en éventail.', color: 0xffa0f0 },
  grimoire: { name: 'Chapitre treize', text: 'Chaque ennemi abattu libère deux âmes qui chassent les vivants.', color: 0xb070ff },
};
