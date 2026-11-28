# Prompts — Pangæa

## Prompt initial

> Crée moi sur Github un simulateur d'évolution le plus riche que tu arrives en un seul prompt avec des visuels attractifs. Améliore ce prompt avant de te lancer.

## Cadrage choisi par l'utilisateur

- **Direction visuelle** : Terrarium terrestre 2D — biomes (eau, prairie, désert, neige), flore et faune terrestre.
- **Cœur de simulation** : Écosystème complet — génome riche, cerveaux neuronaux évolutifs, organes procéduraux et spéciation.
- **Fonctionnalités prioritaires** :
  - Cladogramme phylogénétique interactif et noms latins automatiques.
  - Outils pinceau (nourrir, mutagène, toxine, montagne, eau, prairie) et catastrophes (astéroïde, ère glaciaire, radiation, floraison).
  - Visualiseur de cerveau neuronal en direct et suivi caméra microscopique.
- **Publication** : Dépôt public sur `0doacre` + déploiement automatique GitHub Pages.

## Prompt amélioré retenu

Crée et publie sur GitHub (`0doacre/pangaea-evolution`, public + déploiement automatique GitHub Pages) une application web en français, fluide à 60 FPS, simulant un **terrarium terrestre 2D vivant** :
- **Biomes, saisons & cycle de la matière** : carte procédurale multi-biomes (eau/rivières, plages, prairies, forêts, déserts, toundra/neige et montagnes infranchissables), 4 saisons visuelles, cycle jour/nuit, flore typée par biome et recyclage des carcasses en humus fertile.
- **Génétique & faune procédurale** : créatures terrestres dessinées selon leur génome (corps articulé, 4 ou 6 pattes animées à la marche, nageoires amphibies, fourrure, carapace, mandibules, motifs toxiques, yeux orientés, croissance juvénile -> adulte, ombres portées) avec compromis stricts (allométrie, spécialisation Herbivore / Carnivore / Omnivore / Charognard, tolérance thermique, aptitude amphibie, stratégie r/K, reproduction asexuée ou sexuée avec crossover, taux de mutation évolutif).
- **Cerveaux neuronaux évolutifs** : réseau récurrent à poids et topologie mutables (16 entrées sensorielles -> couche cachée mutable -> 6 sorties motrices) avec visualiseur de cerveau en direct et suivi caméra microscopique.
- **Spéciation & phylogénie** : détection automatique des espèces par distance génétique, noms binomiaux latins automatiques et cladogramme phylogénétique interactif avec surlignage d'espèces sur la carte.
- **Laboratoire & 5 scénarios** : *Pangée*, *Archipel de Darwin*, *Course aux Armements*, *Désert & Oasis*, *Hiver Éternel* ; pinceaux directs, catastrophes, 6 calques visuels, graphiques temps réel, export/import JSON, tests Vitest et vérification visuelle en navigateur.
