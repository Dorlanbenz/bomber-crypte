# Bomber Crypte

Un action-RPG en 3D avec une histoire à suivre et des donjons libres, jouable au clavier et à la souris ou à la manette. C'est la suite de BomberBUT et BomberIA : on y pose toujours des bombes qui explosent en croix, mais dans une crypte médiévale en cinq étages, avec des combats à l'épée, à l'arbalète et à la magie.

## Jouer

**En ligne : <https://dorlanbenz.github.io/bomber-crypte/>**, sur PC ou sur téléphone tenu à l'horizontale. La sauvegarde reste dans le navigateur utilisé.

Version Windows : `npm run exe` fabrique `BomberCrypte.exe`, qu'il suffit de double-cliquer. Le jeu s'ouvre dans sa propre fenêtre, sans installation ni connexion. Il lui faut Google Chrome ou Microsoft Edge sur le PC, car il utilise leur moteur d'affichage.

La sauvegarde se range dans `BomberCrypte-donnees`, à côté de l'exécutable. Si tu déplaces le jeu, déplace ce dossier avec lui.

Pour une première partie, commence par **Tutoriel** (sept gestes, environ trois minutes). Tu peux le passer à tout moment.

## Jouer sur téléphone sans Internet

Le plus simple est l'adresse en ligne ci-dessus. Sinon, le PC envoie le jeu au téléphone par le Wi-Fi : les deux doivent être sur le même réseau, et le PC doit rester allumé. Dans le dossier du jeu :

```powershell
npm run tel
```

Ouvre ensuite sur le téléphone l’adresse « Network » affichée (du type `http://192.168.x.x:5199`) et tiens-le à l’horizontale. Si Windows demande une autorisation, accepte pour les réseaux privés seulement. Le pouce gauche déplace le héros, les boutons sont à droite et la visée est automatique. La sauvegarde du téléphone est séparée de celle du PC.

## Commandes

| Action | Clavier et souris | Manette |
|---|---|---|
| Bouger, viser | ZQSD, souris | Stick gauche, stick droit |
| Attaquer | Clic gauche | X |
| Coup chargé (armes de mêlée) | Garder le clic gauche, puis relâcher | Garder X |
| Parer | Clic droit | LB |
| Esquiver | Espace | A |
| Compétences | A, E, R, V | RB, LT, RT, clic du stick droit |
| Bombe, type de bombe | B, G | B, clic du stick gauche |
| Fureur, quand la jauge est pleine | W | LB + RB |
| Étincelle, mode Histoire | 3 ou Y | LB + X |
| Objet de poche, mode Histoire | 4 ou U | LB + Y |
| Potions de vie et de mana | 1, 2 | Croix haut, croix bas |
| Changer d'arme | X | Croix gauche |
| Interagir | F | Y |
| Talents, sac, carte | T, I, M | Croix droite, Select |
| Pause, plein écran | Échap, F11 | Start |

La même liste se retrouve dans le jeu, à l'écran **Commandes**.

Quatre gestes changent tout : frapper dans la foulée d’une esquive porte un coup d’élan, lever la garde juste avant l'impact sonne l'ennemi, esquiver au dernier moment ralentit le temps, et un cercle orange vif au sol veut dire qu'aucune parade n'arrêtera le coup.

## Le mode Histoire : « Le Dernier Zéro »

Un étudiant tombe par la trappe de la salle machine et se réveille dans un autre monde. La déesse du guichet lui accorde la compétence dont personne ne veut : **Étincelle, rang F**, « allume une bougie ». Le cristal de la guilde mesure son mana et affiche 000. Tout le monde l'appelle Zéro. Sauf que dans ce monde, tout ce qui vit a une mèche.

- **Une aventure du niveau 1 à la fin**, avec cinématiques d'ouverture, de chapitre et de conclusion, deux fins au choix, et une suite après la fin.
- **Lumignon**, un village en 3D avec ses habitants, sa forge, ses échanges et sa guilde. Il s'éclaire à mesure que tu aides les gens.
- **Des régions dehors et sous terre** : le Pré aux Gelées, les Caves, le Bois aux Lanternes, les Catacombes, les Forges, la Bibliothèque Noyée, les Landes de Cendre, la Salle du Trône.
- **Une compétence qui grandit**, du rang F au rang S : contagion, moisson, ennemis relevés pour combattre avec toi.
- **Une guilde** qui monte en rang, avec des compagnons, des contrats et des quêtes pour chaque habitant.
- **Un tournoi** contre d'autres aventuriers, la défense du village, des niveaux bonus et un combat caché.
- **La marmite de Braise** : 21 recettes à découvrir, chacune donne un effet pour la mission suivante.
- Quand tu tombes, tu rentres au village et tu gardes ton niveau, ton or et tes objets.

Les donjons libres et les Épreuves restent accessibles à part, depuis le menu.

## Ce qu'il y a dans les donjons

- **Trois héros** : chevalier, artificier, mage. Chacun a ses armes, quatre compétences et ses talents.
- **Cinq étages** générés à chaque partie, chacun avec son décor, ses ennemis et son gardien. Il faut battre le gardien pour ouvrir la sortie. Les gardiens changent d'une partie à l'autre, et le Roi de la crypte attend au cinquième.
- **Un rival**, le Bombardier Noir, qui te retrouve d'étage en étage et joue avec tes propres armes : il pose ses bombes, les lance, et fuit les explosions.
- **Des ennemis qui réagissent** : ils patrouillent, entendent, encerclent, parent, tirent et fuient les bombes. Certains sont des élites, avec dix pouvoirs possibles. La gelée se divise en deux quand elle meurt, la tisseuse jette des toiles qui freinent.
- **Un sol qui réagit** : la foudre électrise les flaques d’eau, le gel les change en glace, une flamme ou une bombe embrase l’huile. Autant attirer les ennemis dedans avant de frapper.
- **Des salles spéciales** : arène, trésor, salle Bomberman à blocs cassables, autel de bénédictions, marchand, pièges, passages secrets derrière les murs fissurés, épreuve du gong contre la montre, sceaux à allumer à la bombe, prisonnier à libérer qui combat ensuite avec toi.
- **Des choix à chaque étage** : présages (un risque contre une récompense), rencontres à plusieurs réponses, forge, autel de sang, coffre au sablier, filons à ouvrir à la bombe.
- **Du spectaculaire** : une fureur propre à chaque héros, des coups de grâce sur les ennemis sonnés, dix alliances secrètes entre reliques, et une note de D à S à la fin de chaque étage.
- **Un familier** à choisir au premier étage : une petite bombe vivante, un feu follet soigneur ou un bébé coffre chercheur d'or. Il gagne un niveau à chaque gardien battu, et il aime les caresses.
- **Des pièges qui blessent tout le monde** : pics, scies sur rail, piliers cracheurs de feu. Attire les ennemis dessus.
- **Le Chapardeur**, un petit voleur aux poches pleines à rattraper avant qu'il ne creuse un passage.
- **Dix armes légendaires** : une par type d’arme, avec un nom et un pouvoir à elle (croissant de lumière, carreaux qui rebondissent, cloche qui étourdit...). Chaque légende tenue rejoint le râtelier (écran Mémoire) et rapporte 10 âmes.
- **Ton écho** : là où ton dernier héros est tombé, son fantôme t'attend, avec l'or perdu et son arme. Bats-le pour les reprendre.
- **Un secret** : chaque passage caché derrière un mur fissuré rapproche d’un combat que le jeu n’annonce pas.
- **Du butin** : armes de raretés différentes avec propriétés, reliques, or, potions, coffres piégés et coffres maudits.
- **Cinq types de bombes** : fer, givre, foudre, vide et grappe.
- **De quoi rejouer** : améliorations permanentes du sanctuaire, serments qui durcissent la partie contre une récompense, crypte du jour, exploits, bestiaire, descente sans fin après la victoire, et le Défi des gardiens, qui enchaîne neuf combats de boss.
- **L’arène des bombes** : la grille de BomberBUT en 3D. Quatre poseurs, des caisses, des bonus, des murs qui se referment, premier à deux manches. Jouable **à deux sur le même clavier** (joueur 2 : flèches et Entrée, ou une manette).
- **Un mode photo** dans la pause : caméra libre et sept étalonnages de couleur.

## Ce qui vient des projets d'origine

| BomberBUT et BomberIA | Bomber Crypte |
|---|---|
| Bombe en croix, murs cassables | Bombes de tous les héros, murs fissurés qui cachent des salles |
| Fantômes qui sortent des prises Ethernet | Prises maudites à faire sauter |
| `IA_FLOOD_FILL.py` | Champ de distance que suivent les ennemis pour rejoindre le héros |
| `is_safe_position`, `get_safe_direction` | Carte de danger : les ennemis malins fuient l'explosion |
| L'IA adverse de BomberIA | Le Bombardier Noir, rival récurrent |
| La partie à quatre sur grille | L'arène des bombes, trois adversaires qui prévoient les réactions en chaîne (`src/core/bomber.ts`) |

## Développer

TypeScript, [Three.js](https://threejs.org) et Vite. Node 24 ou plus récent.

```powershell
npm install
```

```powershell
npm run dev
```

`npm test` vérifie le générateur de donjons, `npm run exe` reconstruit `BomberCrypte.exe`.

| Dossier | Contenu |
|---|---|
| `src/core` | Génération des donjons, hasard reproductible |
| `src/data` | Étages, armes, ennemis, améliorations |
| `src/story` | Mode Histoire : scénario, village, missions, cinématiques |
| `src/game` | Règles : héros, ennemis, combat, objets, compagnon, tutoriel |
| `src/render` | Moteur d'image, décors, effets, animation |
| `src/ui`, `src/audio` | Interface, bruitages synthétisés, lecteur de musiques |
| `launcher` | Lanceur Windows |
| `scripts` | Captures et parties jouées par un robot, pour les tests |

## Crédits

- Personnages, armes et petits objets : [KayKit](https://kaylousberg.com), Kay Lousberg, CC0.
- Personnages, créatures et animaux réalistes : [Grab3D](https://grab3d.com), CC0, en partie générés par IA.
- Animations des habitants : [Quaternius](https://quaternius.com), CC0.
- Textures et décors : [Poly Haven](https://polyhaven.com), CC0.
- Musiques : [PeriTune](https://peritune.com), CC BY 4.0, détail dans [docs/MUSIQUES.md](docs/MUSIQUES.md).
- Icônes : [game-icons.net](https://game-icons.net), Lorc, Delapouite et les autres auteurs du site, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), recolorées.
- Polices : Grenze Gotisch et Grenze, SIL Open Font License.
- Three.js, licence MIT.
