# pangaea-evolution

À lire en entier avant toute action. Les règles générales sont dans `~/.agents/REGLES.md` ;
celles de ce fichier priment pour ce projet.

## Le projet

**Pangæa** est un simulateur d'évolution terrestre 2D dans le navigateur (React + TypeScript + Canvas 2D) :
biomes procéduraux (eau, sable, prairie, forêt, désert, toundra, montagne), 4 saisons, cycle jour/nuit,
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
| `PROMPT.md` | Prompt initial, cadrage et prompt amélioré |
| `src/sim/` | Moteur de simulation pure TS (génome, cerveau, terrain, monde, presets) |
| `src/render/` | Rendu Canvas 2D du terrarium et portrait animé |
| `src/components/` | Interface React du laboratoire (HUD, onglets, graphiques, cladogramme) |

## Vérifier son travail

```powershell
npm test
npm run typecheck
npm run build
```

Attendu : tous les tests Vitest passent, zéro erreur TypeScript et build Vite réussi.
Lancement local : `npm run dev`.
