# dsh-fund-research

**Saisissez un code de fonds commun chinois à 6 chiffres et obtenez un rapport de recherche scellé dont chaque chiffre remonte à son instantané source et où toute lacune est déclarée explicitement.**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0` (vérifié `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin communautaire, non affilié à DeepSeek

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **Avis de conformité et de recherche :** Ce plugin calcule des métriques déterministes sur des données publiques de fonds communs à des fins de recherche uniquement. Il ne fournit **aucun conseil en investissement, aucune prévision de rendement ni aucune exécution d'ordre**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![Carte d'outil dsh-fund-research dans l'interface Web DSH affichant le rapport scellé et le bilan de traçabilité (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Présentation

`dsh-fund-research` est un plugin DeepSeek Harness dédié à l'analyse des fonds communs chinois. Il collecte poliment les points d'accès publics Eastmoney / Tiantian Fund, calcule en code pur les rendements, la volatilité, le drawdown maximal, le ratio de Sharpe, la concentration des positions et les catégories de style, vérifie chaque chiffre clé par rapport au `snapshot.json` scellé et génère un rapport Markdown versionné accompagné d'un manifeste SHA-256 et d'une annexe de traçabilité. En cas d'indisponibilité d'une source, la section concernée déclare explicitement une lacune de données sans jamais inventer de chiffre.

## Démarrage rapide

```sh
# 1. Installer (au choix ; redémarrer le profil pour activer)
dsh plugin --profile web add dsh-fund-research
# ou canal git : dsh plugin --profile web add github:PerryLink/dsh-fund-research
# ou archive locale : dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

La configuration par défaut fonctionne immédiatement :

```text
> Run fund_research for fund 161725
```

Arborescence scellée :

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Données extraites + métriques déterministes + sha256 par source
├── sources-discovery.json   # Inventaire des points d'accès + couverture + lacunes
├── report.md                # Rapport Markdown avec graphiques SVG et annexe de traçabilité
└── manifest.json            # Empreintes, paramètres, moteur de vérification, lacunes
```

### Permissions, réseau et coût en un coup d'œil

| Élément | Détails |
|---|---|
| **Permissions locales** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none` (écriture limitée à `reportRoot` et au domaine `dsh_fund_research`) |
| **Modèle et contexte** | Calculs, graphiques SVG et vérifications exécutés en code pur (0 calcul mental LLM) ; `promptSection` désactivé par défaut |
| **Appels externes et coût** | `Free` (points d'accès publics sans clé ni connexion, cadence 1000 ms + cache 12 h ; zéro réseau si `offline: true`) |
| **Désinstallation** | `dsh plugin --profile web remove dsh-fund-research` |

## Capacités principales

- **Rapports scellés traçables (`fund_research`)** : prend en charge un fonds (`code`) ou plusieurs fonds isolés (`codes`) avec graphiques SVG, `asOfDate`, `resume`, `includeComparison` et `includeWalkForward`.
- **Atelier multi-fonds** : `fund_search` (nom/pinyin/code), `fund_snapshot` (carte instantanée légère), `fund_compare` (comparaison alignée sur 2–8 fonds et top 10 des positions communes), `fund_portfolio` (VL pondérée constante et exposition pondérée pour 1–8 fonds).
- **Vérification déterministe et revue en lecture seule** : s'appuie sur `dsh-data-quality` s'il est installé, sinon bascule sur `builtin-fallback`.
- **Interface Web, service et commande** : `client.js` fournit 5 cartes d'outils, des réglages volatils en direct (`promptSection` / `offline` / `styleQuotes`) et un index latéral des rapports ; expose `ctx.fundResearch` et `/fund-research`.

## Fonctionnement

![Diagramme du pipeline en quatre étapes de dsh-fund-research](docs/assets/dsh-fund-research-flow-v5-light.svg)

Le pipeline en quatre étapes (collecte → instantané → calcul → vérification et scellement) sépare strictement les données brutes, les métriques déterministes et les verdicts. Chaque exécution écrit dans un répertoire versionné immuable sans écraser les versions antérieures.

## Commandes, outils et interface

| Surface | Paramètres clés | Description |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Génère et scelle un rapport Markdown traçable |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Scelle une fiche instantanée légère |
| `fund_search` | `query`, `limit?` (1–20) | Recherche des fonds par nom, pinyin ou code |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Comparaison alignée et positions communes |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | VL de portefeuille à poids constants et exposition pondérée |
| `/fund-research` | `list \| latest \| headline` | Accès rapide aux rapports scellés de la session |

## Configuration

Les 7 clés les plus courantes figurent ci-dessous. Consultez [docs/configuration.md](docs/configuration.md) pour les **15 clés** complètes.

| Clé | Défaut | Signification |
|---|---|---|
| `enabled` | `true` | Interrupteur principal ; ne monte rien si `false` |
| `promptSection` | `false` | Injecter une courte section de rôle dans le prompt système |
| `offline` | `false` | Aucun appel réseau ; lecture exclusive des instantanés locaux |
| `reportRoot` | `fund-reports` | Répertoire racine des rapports scellés |
| `cacheTtlHours` | `12` | Fenêtre de réutilisation du cache d'instantanés (heures) |
| `requestIntervalMs` | `1000` | Intervalle minimal entre requêtes sortantes (ms) |
| `riskFreeRate` | `0.02` | Taux sans risque annualisé pour le ratio de Sharpe |

## Limites de sécurité, permissions et restrictions connues

- **Usage recommandé** : collecte de données publiques de fonds chinois, calculs déterministes et scellement de rapports auditables.
- **Hors périmètre** : aucun conseil financier, signal d'achat/vente, modélisation fiscale ou exécution de JavaScript distant.
- **Frontière locale** : valide les codes à 6 chiffres et écrit uniquement dans `reportRoot`. Voir [PRIVACY.md](PRIVACY.md) et [SECURITY.md](SECURITY.md).
- **Limites connues** : les changements de structure en amont produisent des lacunes explicites ; les positions sont trimestrielles ; `asOfDate` tronque uniquement la série de VL.

## Compatibilité

| Dimension | Statut |
|---|---|
| **Hôte** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (voir [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **Plateforme** | Windows / macOS / Linux |
| **Sources** | Points d'accès publics Eastmoney / Tiantian Fund (sans clé ni connexion) |

## Extensions et fonctions avancées

- **Skill méthodologique intégré** : fournit le skill `fund-research` pour normaliser les définitions et avertissements de conformité.
- **Tâches d'arrière-plan et événements Cordis** : supporte `background: true` et émet `fund-research/snapshot` et `fund-research/report`.

## FAQ

1. **Où sont stockés les rapports et les instantanés ?**
   Dans `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`, sans jamais écraser les versions précédentes.
2. **Des chiffres sont-ils inventés en cas de panne en amont ?**
   Non. Les parseurs lèvent `SourceParseError` et affichent une lacune explicite.
3. **Y a-t-il des conflits avec d'autres plugins ?**
   Non. Les 5 outils utilisent le préfixe `fund_` sans routes `webServer` ni hooks waterfall.
4. **Quel est le coût d'une exécution ?**
   Tous les calculs sont locaux et déterministes ; le cache de 12 h et `offline: true` limitent ou suppriment tout appel réseau.

## Écosystème et interopérabilité

- Catalogue complet de la famille PerryLink : [docs/family.md](docs/family.md).
- Configuration et compatibilité : [docs/configuration.md](docs/configuration.md) et [docs/compatibility.md](docs/compatibility.md).

## Développement et licence

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

Voir [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md) et [CHANGELOG.md](CHANGELOG.md). Licence [Apache-2.0](LICENSE).
