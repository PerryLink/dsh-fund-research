# dsh-fund-research

**Geben Sie einen 6-stelligen chinesischen Publikumsfonds-Code ein und erhalten Sie einen versiegelten Research-Bericht, in dem jede Kennzahl auf ihren Quell-Snapshot rückverfolgbar ist und Datenlücken explizit ausgewiesen werden.**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0` (verifiziert `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Community-Plugin, nicht mit DeepSeek verbunden

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **Hinweis zu Compliance und Forschungszweck:** Dieses Plugin berechnet deterministische Kennzahlen auf öffentlich zugänglichen Fondsdaten ausschließlich zu Research-Zwecken. Es bietet **keine Anlageberatung, Renditeprognosen oder Orderausführung**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![dsh-fund-research Tool-Ergebniskarte in der DSH Web-UI mit versiegeltem Bericht und Rückverfolgbarkeitsbilanz (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Überblick

`dsh-fund-research` ist ein DeepSeek-Harness-Plugin für das Research chinesischer Publikumsfonds. Es ruft öffentliche Eastmoney-/Tiantian-Fund-Endpunkte rücksichtsvoll ab, berechnet Renditen, Volatilität, maximalen Drawdown, Sharpe Ratio, Positionskonzentration und Stil-Buckets rein deterministisch im Code, prüft jede Schlüsselzahl gegen `snapshot.json` und versiegelt einen versionierten Markdown-Bericht mit SHA-256-Manifest und Rückverfolgbarkeitsanhang. Bei fehlenden Quelldaten werden explizite Datenlücken ausgegeben statt Zahlen zu erfinden.

## Schnellstart

```sh
# 1. Installation (eine Option wählen; Profil anschließend neu starten)
dsh plugin --profile web add dsh-fund-research
# oder Git-Kanal: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# oder lokales Tarball: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

Mit den Standardeinstellungen sofort einsatzbereit:

```text
> Run fund_research for fund 161725
```

Versiegelte Ausgabestruktur:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Rohdaten + deterministische Kennzahlen + sha256 je Quelle
├── sources-discovery.json   # Endpunkt-Inventar + Abdeckung + Lücken
├── report.md                # Research-Bericht mit SVG-Diagrammen & Rückverfolgbarkeitsanhang
└── manifest.json            # Hashes, Parameter, Prüf-Engine, Datenlücken
```

### Berechtigungen, Netzwerk & Kosten auf einen Blick

| Bereich | Details |
|---|---|
| **Lokale Berechtigungen** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none` (schreibt nur unter `reportRoot` und `dsh_fund_research`) |
| **Modell & Kontext** | Kennzahlen, SVG-Diagramme und Prüfungen laufen rein im Code (0 LLM-Rechenarbeit); `promptSection` standardmäßig aus |
| **Externe Aufrufe & Kosten** | `Free` (öffentliche Endpunkte ohne API-Key/Login, 1000 ms Intervall + 12 h Cache; `offline: true` ohne Netzwerk) |
| **Deinstallation** | `dsh plugin --profile web remove dsh-fund-research` |

## Kernfunktionen

- **Rückverfolgbare Berichte (`fund_research`)**: Einzel-`code` und isolierter Multi-Fonds-`codes`-Fan-out mit SVG-Diagrammen, `asOfDate`, `resume`, `includeComparison` und `includeWalkForward`.
- **Fonds-Workbench**: `fund_search` (Name/Pinyin/Code), `fund_snapshot` (kompakte Snapshot-Karte), `fund_compare` (2–8 Fonds auf gemeinsamem Stichtag samt Top-10-Überschneidungen), `fund_portfolio` (konstant gewichtetes Portfolio-NAV und gewichtete Top-10-Exposures für 1–8 Fonds).
- **Deterministische Prüfung & Read-Only-Review**: nutzt optional `dsh-data-quality` oder automatisch `builtin-fallback`.
- **Web-Karten, Service & Befehl**: `client.js` bietet 5 Tool-Karten, Live-Schalter (`promptSection` / `offline` / `styleQuotes`) und einen Seitenleisten-Berichtsindex; stellt `ctx.fundResearch` und `/fund-research` bereit.

## Funktionsweise

![Vierstufige Pipeline von dsh-fund-research](docs/assets/dsh-fund-research-flow-v5-light.svg)

Die vierstufige Pipeline (Erfassung → Snapshot → Berechnung → Prüfung & Versiegelung) trennt Rohdaten, deterministische Berechnungen und Prüfergebnisse strikt. Jeder Lauf schreibt in ein unveränderliches Versionsverzeichnis ohne alte Berichte zu überschreiben.

## Befehle, Tools & Oberfläche

| Oberfläche | Wichtige Parameter | Beschreibung |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Erzeugt und versiegelt einen rückverfolgbaren Research-Bericht |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Versiegelt eine kompakte Snapshot-Karte |
| `fund_search` | `query`, `limit?` (1–20) | Sucht Fonds nach Name, Pinyin oder Code |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Stichtagsgleicher Vergleich und gemeinsame Top-10-Positionen |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | Portfolio-NAV mit konstanten Gewichten und Exposure-Analyse |
| `/fund-research` | `list \| latest \| headline` | Schneller Zugriff auf versiegelte Berichte der Sitzung |

## Konfiguration

Die 7 wichtigsten Schlüssel sind unten aufgeführt. Alle **15 Schlüssel** finden Sie in [docs/configuration.md](docs/configuration.md).

| Schlüssel | Standard | Bedeutung |
|---|---|---|
| `enabled` | `true` | Hauptschalter; mountet bei `false` nichts |
| `promptSection` | `false` | Kurzen Rollenabschnitt in den System-Prompt injizieren |
| `offline` | `false` | Keine Netzwerkanfragen; nur lokale Snapshots lesen |
| `reportRoot` | `fund-reports` | Wurzelverzeichnis für versiegelte Berichte |
| `cacheTtlHours` | `12` | Wiederverwendungsfenster für Snapshots in Stunden |
| `requestIntervalMs` | `1000` | Mindestabstand zwischen ausgehenden Anfragen (ms) |
| `riskFreeRate` | `0.02` | Annualisierter risikofreier Zinssatz für die Sharpe Ratio |

## Sicherheitsgrenzen, Berechtigungen & bekannte Einschränkungen

- **Geeignet für**: Sammlung öffentlicher Fondsdaten, deterministische Kennzahlen, Fondsvergleiche und auditierbare Berichte.
- **Nicht-Ziele**: Keine Anlageberatung, keine Handelssignale, keine Gebühren-/Steuermodellierung, keine Ausführung von Remote-JavaScript.
- **Lokale Vertrauensgrenze**: Validiert 6-stellige Fondscodes und schreibt ausschließlich unter `reportRoot`. Siehe [PRIVACY.md](PRIVACY.md) und [SECURITY.md](SECURITY.md).
- **Bekannte Einschränkungen**: Upstream-Änderungen erzeugen explizite Datenlücken; Bestandsdaten sind Quartalsmeldungen; `asOfDate` schneidet nur die NAV-Reihe ab.

## Kompatibilität

| Dimension | Status |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (siehe [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **Plattform** | Windows / macOS / Linux |
| **Datenquellen** | Öffentliche Eastmoney-/Tiantian-Fund-Endpunkte (ohne Key/Login) |

## Erweiterungen & Fortgeschrittenes

- **Integrierter Methodik-Skill**: liefert den Skill `fund-research` für einheitliche Kennzahlendefinitionen und Compliance-Hinweise.
- **Hintergrundjobs & Cordis-Events**: unterstützt `background: true` sowie die Events `fund-research/snapshot` und `fund-research/report`.

## FAQ

1. **Wo werden Berichte gespeichert und werden alte Versionen überschrieben?**
   Unter `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`; ältere Versionen bleiben unverändert erhalten.
2. **Werden bei Quellenfehlern Zahlen erfunden?**
   Nein. Parser melden `SourceParseError` und kennzeichnen die betroffenen Abschnitte explizit als Datenlücke.
3. **Gibt es Konflikte mit anderen Plugins?**
   Nein. Alle 5 Tools nutzen das Präfix `fund_` ohne `webServer`-Routen oder Waterfall-Hooks.
4. **Wie hoch ist der Ressourcenaufwand?**
   Alle Berechnungen laufen lokal im Code; 12-Stunden-Cache und `offline: true` minimieren bzw. vermeiden Netzwerklast.

## Ökosystem & Interoperabilität

- Vollständiger Katalog der PerryLink-Plugin-Familie: [docs/family.md](docs/family.md).
- Konfiguration und Kompatibilität: [docs/configuration.md](docs/configuration.md) und [docs/compatibility.md](docs/compatibility.md).

## Entwicklung & Lizenz

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

Siehe [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md) und [CHANGELOG.md](CHANGELOG.md). Lizenziert unter [Apache-2.0](LICENSE).
