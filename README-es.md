# dsh-fund-research

[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)

**Introduce un código de 6 dígitos de un fondo mutuo chino y obtén un informe de investigación sellado donde cada cifra se rastrea hasta su instantánea de origen y las brechas se declaran explícitamente.**
*输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Complemento comunitario, sin afiliación con DeepSeek

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **19,022** (2026-08-19 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-fund-research); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

> **Aviso de investigación y cumplimiento:** Este complemento calcula métricas deterministas sobre datos públicos divulgados de fondos mutuos únicamente con fines de referencia de investigación. **No ofrece asesoramiento de inversión, pronósticos de rentabilidad ni ejecución de operaciones**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![Real tool-result card of dsh-fund-research in DSH Web GUI showing fund_research inputs and the sealed report traceability tally (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Descripción general

`dsh-fund-research` es un complemento de investigación de fondos mutuos públicos chinos para DeepSeek Harness. Consulta de forma respetuosa endpoints públicos de Eastmoney / Tiantian Fund, calcula rendimientos, volatilidad, caída máxima, ratio de Sharpe, concentración de tenencias y cubos de estilo puramente en código determinista, verifica cada número clave contra el `snapshot.json` sellado y escribe un informe Markdown versionado con manifiestos SHA-256 y un apéndice de trazabilidad cifra por cifra. Cuando una fuente externa falla o se degrada, las secciones afectadas declaran explícitamente brechas de datos en lugar de inventar números.

## Inicio rápido

```sh
# 1. Instalar (elige una opción; reinicia el perfil para activar)
dsh plugin --profile web add dsh-fund-research
# o canal git: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# o tarball local: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

Los valores predeterminados funcionan de inmediato. Pide al agente que genere un informe sellado:

```text
> Run fund_research for fund 161725
```

Directorio de salida sellado:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Datos brutos extraídos + métricas deterministas + sha256 por fuente
├── sources-discovery.json   # Inventario de endpoints + cobertura + brechas
├── report.md                # Informe de investigación con gráficos SVG y apéndice de trazabilidad
└── manifest.json            # Hashes de instantánea/informe, parámetros, motor de verificación, brechas
```

> **Consejo:** También disponible en DSH Desktop Market mediante la fuente de catálogo `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Los perfiles básicos deben incluir la pila `dsh-storage`. Desinstala con `dsh plugin --profile web remove dsh-fund-research`.

### Permisos, red y costo de un vistazo

| Elemento | Detalles |
|---|---|
| **Permisos locales** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none`; escribe solo en `reportRoot` y en el dominio de almacenamiento `dsh_fund_research` |
| **Modelo y contexto** | El cálculo de métricas, gráficos SVG y comprobaciones de trazabilidad se ejecutan de forma determinista en código (0 aritmética de LLM); `promptSection` está desactivado por defecto |
| **Llamadas externas y costo** | `Free` (endpoints públicos sin clave de Eastmoney/Tiantian Fund con limitación de 1000 ms y caché TTL de 12 h; cero red cuando `offline: true`) |
| **Desinstalación** | `dsh plugin --profile web remove dsh-fund-research` |

## Capacidades principales

- **Informes sellados trazables (`fund_research`)**: Admite `code` individual y despliegue aislado de múltiples fondos `codes`; genera resumen, rendimiento, tenencias, estilo, gestor, referencia, riesgos/brechas, descargo de responsabilidad, gráficos SVG y apéndice de trazabilidad cifra por cifra, con corte `asOfDate`, `resume`, `includeComparison` e `includeWalkForward`.
- **Mesa de trabajo multifondo**: `fund_search` (búsqueda por nombre/pinyin/código), `fund_snapshot` (tarjeta de instantánea ligera), `fund_compare` (2–8 fondos alineados en una fecha de corte común con top 10 de tenencias comunes) y `fund_portfolio` (NAV de ponderación constante para 1–8 fondos ponderados y exposición ponderada del top 10).
- **Verificación y revisión de solo lectura**: Integra opcionalmente `dsh-data-quality` o recurre a `builtin-fallback`; lanza una tarea opcional de revisión de solo lectura `fund-review` que escribe `review-note.md`.
- **Tarjetas web, servicio y comandos**: `client.js` opcional registra 5 tarjetas de vista de herramienta, ajustes volátiles en vivo (`promptSection` / `offline` / `styleQuotes`) y un índice de informes en la barra lateral derecha; expone `ctx.fundResearch` en solo lectura y `/fund-research`.

## Cómo funciona

![dsh-fund-research four-stage pipeline diagram: polite collection from Eastmoney/Tiantian endpoints, hashed snapshot sealing, pure-function metric calculation, and verified report sealing with traceability loop](docs/assets/dsh-fund-research-flow-v5-light.svg)

El pipeline de cuatro etapas (recopilar → instantánea → calcular → verificar y sellar) separa limpiamente las cargas brutas, las métricas deterministas y los veredictos de verificación. Cada ejecución sella un directorio versionado inmutable sin sobrescribir ejecuciones anteriores; `.tracking.jsonl` añade el historial, `.run-state.json` permite reanudación segura y `offline: true` funciona sin llamadas salientes.

## Comandos, herramientas e interfaz

### Superficie de herramientas y comandos

| Superficie | Argumentos clave | Descripción |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Generar y sellar un informe de investigación Markdown trazable |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Sellar una tarjeta de instantánea ligera (NAV, rendimientos, patrimonio, gestor, 3 principales tenencias) |
| `fund_search` | `query`, `limit?` (1–20) | Buscar fondos mutuos públicos por nombre, pinyin o código |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Comparación de ventana alineada y top 10 de tenencias comunes |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | NAV de cartera de ponderación constante y exposición ponderada del top 10 |
| `/fund-research` | `list \| latest \| headline` | Vista rápida de informes sellados y titulares en la sesión actual |

### Ejemplo de salida

Al llamar a `fund_research({ code: "161725", sections: ["overview", "disclaimer"] })`:

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

Rama de fallo por fecha de calendario inválida `{"code":"161725","asOfDate":"2024-02-30"}`:

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

## Configuración

A continuación se enumeran las 7 claves más comunes (`promptSection`, `offline` y `styleQuotes` son ajustes volátiles en vivo editables en la página de Plugins sin recargar). Consulta [docs/configuration.md](docs/configuration.md) para las **15 claves** y un ejemplo completo de parche.

| Clave | Predeterminado | Significado |
|---|---|---|
| `enabled` | `true` | Interruptor principal; no monta nada cuando es `false` |
| `promptSection` | `false` | Registra una breve sección de rol de investigación de fondos en el prompt del sistema de despliegue (desactivado por defecto) |
| `offline` | `false` | Nunca realiza solicitudes de red; lee solo instantáneas locales |
| `reportRoot` | `fund-reports` | Directorio raíz para los árboles de informes sellados |
| `cacheTtlHours` | `12` | Ventana de reutilización de instantáneas del dominio de almacenamiento en horas |
| `requestIntervalMs` | `1000` | Intervalo mínimo entre solicitudes salientes |
| `riskFreeRate` | `0.02` | Tasa libre de riesgo anualizada utilizada para el ratio de Sharpe |

## Límites de seguridad, permisos y limitaciones

- **Mejor ajuste**: Recopilar divulgaciones públicas de fondos mutuos chinos, calcular métricas deterministas de rendimiento/tenencias, comparar fondos y sellar informes auditables.
- **No objetivos**: Sin asesoramiento de inversión, señales de compra/venta ni negociación; sin modelado de comisiones/impuestos/deslizamiento ni estimaciones intradía en vivo; nunca ejecuta JavaScript remoto (las cargas `pingzhongdata` se analizan estáticamente).
- **Límite de confianza local**: Valida códigos de fondo de 6 dígitos antes de tocar URLs o rutas y escribe solo bajo `reportRoot` usando `fs` directo de Node y fetch del host (destinado a perfiles locales de confianza). Consulta [PRIVACY.md](PRIVACY.md) y [SECURITY.md](SECURITY.md).
- **Limitaciones conocidas**: Los cambios de diseño HTML/JS externos generan brechas explícitas `SourceParseError` en lugar de análisis silenciosamente erróneos; las tenencias son divulgaciones trimestrales; la atribución de estilo usa cubos fijos de capitalización/PE; `asOfDate` trunca únicamente la serie NAV mientras que tenencias/patrimonio/gestor reflejan instantáneas del día de recopilación.

## Compatibilidad

| Dimensión | Estado |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verificado en `v0.4.0-rc.1`; consulta [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (línea de ejecución del host `^24.22.3 \|\| >=26.13.1`) |
| **Plataforma** | Windows / macOS / Linux (Complemento host + tarjetas web opcionales e índice lateral) |
| **Fuentes de datos** | Endpoints públicos de Eastmoney / Tiantian Fund (sin clave, sin inicio de sesión) |

## Extensiones y uso avanzado

- **Habilidad de metodología integrada**: Incluye la habilidad `fund-research` para estandarizar definiciones de métricas, reporte de brechas y redacción de cumplimiento manteniendo todos los cálculos en código.
- **Tareas en segundo plano y eventos Cordis**: `fund_research`, `fund_compare` y `fund_portfolio` aceptan `background: true`; el sellado emite eventos Cordis tipados `fund-research/snapshot` y `fund-research/report`.

## Preguntas frecuentes

1. **¿Dónde se guardan los informes e instantáneas? ¿Sobrescriben versiones anteriores?**
   Cada ejecución se sella en `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/` (`compare/` y `portfolio/` para ejecuciones multifondo) y nunca sobrescribe versiones previas.
2. **¿Qué ocurre si una fuente externa falla o cambia de formato?**
   Los analizadores estrictos lanzan `SourceParseError` y muestran brechas de datos explícitas en las secciones afectadas en lugar de fabricar valores.
3. **¿Entrará en conflicto con herramientas, servicios o rutas de otros complementos?**
   No. Las 5 herramientas tienen el prefijo `fund_` sin hooks en cascada ni prefijos `webServer`, y los servicios opcionales del host se degradan limpiamente cuando faltan.
4. **¿Qué tan pesada es una ejecución de investigación?**
   Toda la matemática se ejecuta localmente con cero aritmética de LLM; las instantáneas se reutilizan durante 12 horas y `offline: true` no realiza llamadas de red.

## Ecosistema e interoperabilidad

- Distribución y guías: [Gitee Mirror](https://gitee.com/perrylink/dsh-fund-research) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-fund-research) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research) · [DSH Market](https://dsh.market/) · [Plugin Guide](https://perrylink.github.io/dsh-plugin-guide/)
- Catálogo completo de los 99 complementos PerryLink: [Plugin Family](docs/family.md).

## Desarrollo y licencia

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && node scripts/check-endpoints.mjs && pnpm pack
```

<!-- automd:footer -->
Consulta [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md) y [CHANGELOG](CHANGELOG.md). Licenciado bajo [Apache-2.0](LICENSE).
<!-- /automd:footer -->
