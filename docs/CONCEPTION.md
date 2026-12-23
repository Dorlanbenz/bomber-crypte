# Bomber Crypte : conception

Suite 3D de BomberBUT et BomberIA. Action-RPG de donjon en temps réel, vue de 3/4, cinq niveaux.

## Ce qui vient des dépôts d'origine

| BomberBUT / BomberIA | Dans Bomber Crypte |
|---|---|
| Bombe avec portée en croix, murs cassables `M` | Bombes communes à tous les héros, explosion en croix, murs fissurés qui cachent des salles secrètes |
| Fantômes qui sortent des prises Ethernet `E` | Prises maudites : elles crachent des fantômes tant qu'on ne les fait pas sauter |
| Upgrades lâchés par les murs et les fantômes | Butin : or, potions, armes, bonus |
| Flood fill de `IA_FLOOD_FILL.py` | Champ de distance recalculé depuis le héros, suivi par tous les ennemis |
| `is_safe_position`, `get_safe_direction` | Carte de danger : les ennemis malins fuient les bombes |
| Cartes texte `C`, `M`, `E`, `P` | Même alphabet dans le générateur, étendu |

## Boucle de jeu

Apparition, exploration du labyrinthe, combats, coffres et salles secrètes, clé du Gardien, portail de sortie, marchand et compétences, niveau suivant. Boss final au niveau 5.

## Règles de combat (issues de la recherche)

- Chaque attaque ennemie est annoncée au sol par une forme fidèle à la zone touchée.
- Esquive courte avec invulnérabilité brève. Esquive parfaite : ralenti et prochain coup critique.
- Parade au bon moment : l'ennemi est sonné, contre-attaque renforcée.
- L'IA de chaque ennemi reste simple, la difficulté vient des mélanges. Peu d'ennemis attaquent en même temps (jetons d'attaque).
- Arrêt sur image de quelques centièmes à l'impact, recul, secousse légère.
- Caméra vers 50 degrés, calme en combat, zoom possible pour un cadrage plus bas.

## Héros

- **Chevalier** : épée et bouclier, blocage tenu, dégâts de zone au contact.
- **Artificier** : l'héritier du Bomberman. Arbalète, bombes améliorées, mines.
- **Mage** : bâton, mana, feu, givre, foudre.

## Niveaux

1. Les Caves de l'IUT (torches, mousse). Gardien : Capitaine squelette.
2. Les Catacombes (vert, brume). Gardien : Fossoyeur.
3. Les Forges (lave). Gardien : Golem de forge.
4. La Bibliothèque noyée (bleu, magie). Gardien : Archiviste.
5. La Salle du Trône (or et noir). Boss : le Roi Fantôme.

## Technique

- TypeScript, Three.js, Vite. Son synthétisé en direct, aucun fichier audio.
- Livraison : un seul `BomberCrypte.exe` qui contient le jeu et l'ouvre dans une fenêtre Chrome ou Edge, sur la carte NVIDIA.
- Cible : GTX 950M en 1080p, résolution adaptée automatiquement pour rester fluide.
- Logique pure (génération, flood fill, statistiques) séparée du rendu et testée avec `node --test`.

## Références

- [Lisibilité des attaques dans Hades II](https://nex-3.com/blog/hades-ii-has-a-legibility-problem/)
- [27 conseils de combat](https://buttondown.com/melodicambient/archive/27-tips-for-future-bumpslash-designers)
- [Cinderwake, action-RPG en Three.js](https://discourse.threejs.org/t/cinderwake-a-survivors-style-arpg-in-the-browser-three-js-webgpu-tsl/96133)
- [Lumières ponctuelles et performances](https://discourse.threejs.org/t/point-lights-and-performance-revisited/49316)

## Ressources, toutes en CC0

- Personnages, armes, petits objets : KayKit, par Kay Lousberg (kaylousberg.com).
- Textures et décors réalistes : Poly Haven (polyhaven.com).

## Ajouts de la nuit (après la version de base)

| Idée | Inspiration | Dans BomberCrypte |
|---|---|---|
| Coffre maudit | Dead Cells | Butin légendaire, mais tout coup subi est triplé jusqu'à 8 victoires |
| Serments | Pacte de Hades | Règles choisies avant de descendre, plus dures, plus d'or et d'expérience |
| Âmes et sanctuaire | Hades, Rogue Legacy | Monnaie gardée entre les parties, améliorations permanentes |
| Salle du damier | Bomberman | Blocs à faire sauter, bonus dessous, sortie au bout |
| Épreuve | Minecraft Dungeons | Vagues chronométrées dans une salle, coffre selon le temps |
| Bombes spéciales | Super Bomberman | Givre, foudre, trou noir, télécommande |
| Prisonnier | Curse of the Dead Gods | À délivrer, donne un compagnon pour l'étage |
| Crypte du jour | Défis quotidiens | Même donjon toute la journée, meilleur temps gardé |
| Boucle sans fin | Risk of Rain | Après le Roi, redescendre plus fort |
| Bestiaire et succès | Hollow Knight | Fiches et objectifs qui rapportent des âmes |
| Le Rival, Bombardier Noir | BomberIA (l'IA adverse) | Il revient aux étages 2, 3 et 4, pose et lance des bombes, fuit les explosions ; battu pour de bon, il combat à tes côtés contre le Roi |
| Pouvoirs d'élite | Diablo III et IV | Protecteur, orageux, ardent, multiple, bombardier, en plus des cinq premiers |
| Salle des sceaux | Zelda | Trois braseros à allumer presque en même temps avec les bombes |
| Avertissement du gardien | Soulslike | Le jeu prévient avant la salle du boss s'il reste des salles à piller |
| Gardiens de rechange | The Binding of Isaac, Hades | Selon le tirage, Mèche-Folle, les jumelles Cendre et Givre, Braséa ou Sire Octet remplacent le gardien habituel. Leurs bombes peuvent être renvoyées |
| Rencontres | FTL, Slay the Spire | Sept personnages ou objets à choix : un professeur qui interroge en informatique, un joueur d'osselets, un squelette stagiaire... |
| Forge | Hades | Au départ des étages 2 à 5 : affûter, retremper ou sublimer son arme |
| Fureur | God of War, Devil May Cry | Jauge remplie par les coups, les parades et les esquives parfaites, puis un pouvoir propre à chaque héros |
| Alliances de reliques | Duos de Hades | Dix paires qui donnent ensemble un effet de plus |
| Présages | Curse of the Dead Gods | Entre deux étages, un marché facultatif : un risque contre une récompense, pour un seul étage |
| Coup de grâce | Doom, Sekiro | Un ennemi sonné et presque mort s'achève d'un coup, et rend un peu de vie |
| Filons | Spelunky | Rochers que seule une bombe ouvre : or, mana ou fer de forge |
| Coffre au sablier | Portes chronométrées de Dead Cells | Épique avant 2 min 30, rare avant 5 min, ordinaire ensuite |
| Autel de sang | Salle du sacrifice d'Isaac | Quatre offrandes de vie, de plus en plus chères et payantes, jamais mortelles |
| Note d'étage | Devil May Cry | De D à S sur la survie, l'exploration, le style et la rapidité, avec des âmes à la clé |
| Mode photo | God of War, Ghost of Tsushima | Caméra libre depuis la pause, interface masquée, sept étalonnages |
| Arène des bombes | BomberBUT, Bomberman | Grille 13 × 11, caisses, bonus, trois adversaires, murs qui tombent en spirale après 55 s, premier à deux manches |
| Défi des gardiens | Panthéon de Hollow Knight | Les neuf gardiens à la suite, une récompense au choix entre deux combats, record gardé |
| Familiers | The Binding of Isaac, Hades II | Mèchelle, Lueur ou Loquet : un seul par partie, cinq niveaux, un par gardien battu |
| Pièges mobiles | Curse of the Dead Gods, Dead Cells | Scies dès l'étage 1, feu dès l'étage 3 ; ils blessent aussi les ennemis |
| Chapardeur | Gobelin au trésor de Diablo III | Fuit, sème des pièces, s'échappe après une vingtaine de secondes |
| Gelée vorace | Slimes de Minecraft et Dragon Quest | Bondit, et se divise en deux gelettes à sa mort ; sa couleur change avec l’étage |
| Tisseuse | Araignées de Don’t Starve et Diablo | Toiles au sol qui freinent de moitié : une esquive les déchire, le feu les brûle |
| Flaques élémentaires | Surfaces de Divinity: Original Sin, éléments de Magicka | Eau + foudre : dégâts et étourdissement. Eau + gel : ennemis figés. Huile + feu : cinq secondes de flammes, qui gagnent les flaques voisines |
| Zéro, gardien secret | Boss cachés de Hollow Knight et Dead Cells | Cinq brins de mèche, un par passage secret, ouvrent un dernier combat après le Roi |
| Coup chargé et coup d’élan | Épée de Zelda, attaque ruée de Hades | Garder l’attaque puis relâcher : environ trois fois les dégâts. Frapper juste après une esquive : moitié plus fort |
| Armes légendaires | Légendaires de Diablo, armes de Dead Cells | Dix armes nommées, une par type, chacune avec un pouvoir qui change la façon de jouer |
| Râtelier | Collections de Hollow Knight et Dead Cells | Chaque légende tenue reste affichée au râtelier ; les dix rapportent des âmes |
| L'écho | Traces de sang de Dark Souls, ombre de Hollow Knight | Le héros tombé laisse un fantôme qui se bat avec son style et garde l'or et l'arme perdus |
