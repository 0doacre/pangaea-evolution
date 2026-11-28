# Pangæa — Simulateur d'Évolution Terrestre 2D

**Pangæa** est un simulateur d'écosystème évolutif terrestre en temps réel dans le navigateur (TypeScript, React, Canvas 2D), inspiré des modèles d'évolution artificielle et des principes d'écologie Darwinienne.

**[Jouer en ligne sur GitHub Pages](https://0doacre.github.io/pangaea-evolution/)**

## Aperçu des mécanismes

- **Terrarium multi-biomes et saisons** : carte `2400 × 1500` générée procéduralement (*Eau*, *Rivage*, *Prairie*, *Forêt*, *Désert*, *Toundra*, *Montagne*) avec cycle **jour / nuit**, **4 saisons** (*Printemps → Été → Automne → Hiver* avec front de neige dynamique), flore typée par biome (herbes fleuries, buissons à baies, arbres, cactus, lichens) et décomposition des carcasses en humus fertile.
- **Génétique & compromis biologiques stricts** :
  - **Métabolisme allométrique** croissant avec la taille, l'armure, les muscles, la vision, les glandes venimeuses et la complexité neuronale.
  - **Spécialisation trophique** pénalisant les généralistes (*Herbivore*, *Carnivore*, *Omnivore*, *Charognard*).
  - **Compromis amphibie & thermorégulation** : pattes palmées + nage rapide vs vitesse terrestre, et manteau de fourrure épais pour les lignées polaires.
  - **Stratégie r / K & reproduction** : reproduction asexuée ou sexuée (crossover génétique et neuronal), taux de mutation lui-même évolutif.
- **Cerveaux neuronaux évolutifs** : réseau de neurones récurrent à topologie mutable (16 capteurs directionnels/environnementaux → 2 à 8 interneurones → 6 commandes motrices/comportementales) visualisable en direct dans l'inspecteur.
- **Spéciation & cladogramme interactif** : détection automatique des nouvelles espèces par distance génétique, génération de noms binomiaux latins uniques (*Sylvacervus velox*, *Veloraptor ferox*, *Nivipellis pilosa*...) et arbre phylogénétique cliquable.
- **Laboratoire & 5 scénarios** : *Pangée Originelle*, *Archipel de Darwin* (spéciation insulaire), *Course aux Armements*, *Désert & Oasis* et *Hiver Éternel*.
- **Pinceaux & catastrophes** : Semer, Mutagène, Toxine, Montagne, Eau, Prairie, ainsi qu'*Astéroïde* (onde de choc, cratère et hiver d'impact), *Glaciation*, *Radiation* et *Floraison*.

## Raccourcis clavier

| Touche | Action |
|---|---|
| `Espace` | Lecture / Pause |
| `1` – `4` | Vitesse `1×`, `2×`, `5×`, `10×` |
| `V` | Afficher / masquer les cônes de vision |
| `F` | Suivre la créature sélectionnée (ou recentrer la caméra) |
| `H` | Activer / quitter le mode Zen |
| `Échap` | Revenir à l'outil Inspecter / désélectionner |

## Développement local

```bash
npm install
npm run dev
```

Tests et vérification :

```bash
npm test
npm run typecheck
npm run build
```

## Stack technique

- **Moteur de simulation** : TypeScript pur (sans dépendance DOM), grille spatiale et grilles terrain `Float32Array`
- **Rendu** : Canvas 2D haute fluidité (ombrage topographique lissé, morphologie procédurale animée)
- **Interface** : React 19, Vite 7, Lucide Icons, SVG interactifs (cerveau neuronal, graphiques, cladogramme)
- **Tests** : Vitest 4
