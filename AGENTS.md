# pangaea-evolution

À lire en entier avant toute action. Les règles générales sont dans `~/.agents/REGLES.md` ;
celles de ce fichier priment pour ce projet.

## Le projet

**Pangæa** est un simulateur d'évolution terrestre 2D dans le navigateur (React + TypeScript + Canvas 2D) :
biomes procéduraux (eau, rivage, prairie, forêt, désert, toundra, montagne), 4 saisons, cycle jour/nuit,
génétique avec compromis réalistes, cerveaux neuronaux récurrents évolutifs, spéciation automatique avec
cladogramme interactif, outils pinceau et catastrophes.

## Règles du projet

- Interface, documentation et messages de commit en français.
- Architecture pure dans `src/sim/` (zéro dépendance React ou DOM, testable sous Node avec Vitest).
- Rendu Canvas 2D performant sans `shadowBlur` coûteux dans `src/render/`.
- Toujours ajouter les fichiers explicitement à Git (`git add <fichiers>`), jamais `git add -A` ni `git add .`.

## Carte des fichiers

| Fichier ou dossier | Rôle |
|---|---|
| `index.html` | Point d'entrée HTML (`lang="fr"`) |
| `package.json` | Dépendances et scripts (`dev`, `build`, `test`, `typecheck`) |
| `tsconfig.json`, `vite.config.ts`, `vitest.config.ts` | Configuration TypeScript, Vite et Vitest |
| `PROMPT.md` | Prompt initial, cadrage utilisateur et prompt amélioré |
| `README.md` | Présentation du simulateur et guide d'utilisation |
| `.github/workflows/deploy.yml` | CI tests/build et déploiement automatique sur GitHub Pages |
| `src/sim/types.ts` | Types du génome, phénotype, cerveau, terrain, espèces et snapshots |
| `src/sim/rng.ts` | PRNG déterministe `SeededRng`, bruit `fbm2D` et utilitaires |
| `src/sim/spatialHash.ts` | Grille spatiale réutilisable pour requêtes de proximité |
| `src/sim/genome.ts` | Compromis énergétiques/trophiques, mutations, crossover, noms latins |
| `src/sim/brain.ts` | Réseau neuronal récurrent (16 entrées, couche cachée mutable, 6 sorties) |
| `src/sim/terrain.ts` | Grilles `96×60` (biomes, élévation, température, fertilité, toxines, phéromones) |
| `src/sim/presets.ts` | 5 scénarios préconfigurés et lignées fondatrices |
| `src/sim/world.ts` | Boucle écologique complète, outils pinceau, catastrophes et JSON |
| `src/sim/__tests__/` | Tests unitaires Vitest (`genome.test.ts`, `brain.test.ts`, `world.test.ts`) |
| `src/render/creatureDraw.ts` | Dessin procédural partagé des créatures et cônes de vision |
| `src/render/canvasRenderer.ts` | Rendu terrain lissé, flore, faune, calques et effets |
| `src/render/creaturePortrait.ts` | Rendu portrait animé dans l'inspecteur |
| `src/components/TopBar.tsx` | Barre supérieure (scénarios, vitesse, KPIs, export/import, mode Zen) |
| `src/components/ToolDock.tsx` | Dock des pinceaux, calques d'observation et catastrophes |
| `src/components/SidePanel.tsx` | Conteneur pliable des 4 onglets du laboratoire |
| `src/components/InspectorTab.tsx` | Portrait, jauges, visualiseur neuronal SVG en direct et traits |
| `src/components/EcologyTab.tsx` | Graphiques SVG des populations, traits moyens et diversité |
| `src/components/PhylogenyTab.tsx` | Cladogramme interactif, espèces vivantes et journal écologique |
| `src/components/EnvironmentTab.tsx` | Paramètres évolutifs en direct, cycles et chocs évolutifs |
| `src/App.tsx`, `src/main.tsx`, `src/styles.css` | Boucle 60 FPS, caméra, raccourcis et thème verre dépoli |

## Vérifier son travail

```powershell
npm test
npm run typecheck
npm run build
```

Attendu : tous les tests Vitest passent, zéro erreur TypeScript et build Vite réussi.
Lancement local : `npm run dev`.
