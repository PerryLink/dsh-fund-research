# dsh-fund-research

**Введите 6-значный код китайского паевого фонда и получите запечатанный исследовательский отчёт, где каждое число прослеживается до исходного снимка, а пробелы в данных объявлены явно.**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0` (проверено `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Плагин сообщества, не аффилирован с DeepSeek

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **Уведомление о соответствии и исследовательском характере:** Плагин выполняет детерминированные расчёты по публичным данным фондов исключительно в исследовательских целях и **не предоставляет инвестиционных рекомендаций, прогнозов доходности или исполнения сделок**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![Карточка инструмента dsh-fund-research в Web UI DSH с запечатанным отчётом и сводкой прослеживаемости (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Обзор

`dsh-fund-research` — плагин DeepSeek Harness для исследования китайских публичных паевых фондов. Он аккуратно собирает публичные данные Eastmoney / Tiantian Fund, детерминированно вычисляет доходность, волатильность, максимальную просадку, коэффициент Шарпа, концентрацию активов и стиль в чистом коде, сверяет каждое ключевое число с `snapshot.json` и формирует версионированный Markdown-отчёт с SHA-256-манифестом и приложением прослеживаемости. При сбое источника соответствующие разделы явно отмечают пробел в данных.

## Быстрый старт

```sh
# 1. Установка (выберите один вариант и перезапустите профиль)
dsh plugin --profile web add dsh-fund-research
# или канал git: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# или локальный архив: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

Настройки по умолчанию работают сразу:

```text
> Run fund_research for fund 161725
```

Структура запечатанного каталога:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Исходные данные + детерминированные метрики + sha256 по источникам
├── sources-discovery.json   # Список источников + покрытие + пробелы
├── report.md                # Отчёт с SVG-графиками и приложением прослеживаемости
└── manifest.json            # Хеши, параметры, движок проверки, пробелы
```

### Права, сеть и стоимость

| Параметр | Описание |
|---|---|
| **Локальные права** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none` (запись только в `reportRoot` и домен `dsh_fund_research`) |
| **Модель и контекст** | Расчёты, SVG-графики и сверка выполняются в коде (0 вычислений моделью); `promptSection` выключен по умолчанию |
| **Внешние вызовы и стоимость** | `Free` (публичные источники без ключей и входа, пауза 1000 мс + кэш 12 ч; `offline: true` — ноль сетевых запросов) |
| **Удаление** | `dsh plugin --profile web remove dsh-fund-research` |

## Основные возможности

- **Прослеживаемые отчёты (`fund_research`)**: одиночный `code` и изолированный мультифондовый `codes` с SVG-графиками, `asOfDate`, `resume`, `includeComparison` и `includeWalkForward`.
- **Мультифондовый набор**: `fund_search` (поиск по названию/пиньинь/коду), `fund_snapshot` (лёгкая карточка снимка), `fund_compare` (выровненное сравнение 2–8 фондов и топ-10 общих активов), `fund_portfolio` (портфель с постоянными весами для 1–8 фондов).
- **Детерминированная проверка и read-only ревью**: интегрируется с `dsh-data-quality` или автоматически использует `builtin-fallback`.
- **Web-карточки, сервис и команда**: `client.js` добавляет 5 карточек инструментов, мгновенные переключатели (`promptSection` / `offline` / `styleQuotes`) и индекс отчётов на боковой панели; доступны `ctx.fundResearch` и `/fund-research`.

## Как это работает

![Четырёхэтапный конвейер dsh-fund-research](docs/assets/dsh-fund-research-flow-v5-light.svg)

Четырёхэтапный конвейер (сбор → снимок → расчёт → проверка и запечатывание) строго разделяет сырые данные, детерминированные вычисления и итоги проверки. Каждый запуск создаёт новый неизменяемый каталог версии без перезаписи истории.

## Команды, инструменты и интерфейс

| Интерфейс | Ключевые параметры | Описание |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Создаёт и запечатывает прослеживаемый отчёт |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Запечатывает краткую карточку снимка |
| `fund_search` | `query`, `limit?` (1–20) | Поиск фондов по названию, пиньинь или коду |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Сравнение на общую дату и общие топ-10 активов |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | СЧА портфеля с постоянными весами и взвешенная экспозиция |
| `/fund-research` | `list \| latest \| headline` | Быстрый просмотр запечатанных отчётов сессии |

## Конфигурация

Ниже приведены 7 основных ключей. Полный список из **15 ключей** см. в [docs/configuration.md](docs/configuration.md).

| Ключ | По умолчанию | Значение |
|---|---|---|
| `enabled` | `true` | Главный переключатель; при `false` ничего не монтируется |
| `promptSection` | `false` | Добавлять ли краткую секцию роли в системный промпт |
| `offline` | `false` | Запретить сетевые запросы и читать только локальные снимки |
| `reportRoot` | `fund-reports` | Корневой каталог запечатанных отчётов |
| `cacheTtlHours` | `12` | Время повторного использования кэша снимков (часы) |
| `requestIntervalMs` | `1000` | Минимальный интервал между внешними запросами (мс) |
| `riskFreeRate` | `0.02` | Годовая безрисковая ставка для коэффициента Шарпа |

## Границы безопасности, права и ограничения

- **Область применения**: сбор публичных данных китайских фондов, детерминированный расчёт метрик, сравнение и запечатывание проверяемых отчётов.
- **Вне области**: нет инвестиционных советов, торговых сигналов, моделирования комиссий/налогов и выполнения удалённого JavaScript.
- **Локальная граница доверия**: проверяет 6-значный код фонда и пишет только в `reportRoot`. Подробнее — в [PRIVACY.md](PRIVACY.md) и [SECURITY.md](SECURITY.md).
- **Ограничения**: изменения разметки источников дают явные пробелы данных; активы раскрываются поквартально; `asOfDate` обрезает только ряд СЧА.

## Совместимость

| Параметр | Статус |
|---|---|
| **Хост** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (подробнее: [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **Платформа** | Windows / macOS / Linux |
| **Источники** | Публичные эндпоинты Eastmoney / Tiantian Fund (без ключей и входа) |

## Расширения и дополнительные возможности

- **Встроенный Skill методологии**: включает `fund-research` skill для единых определений метрик и оговорок соответствия.
- **Фоновые задачи и события Cordis**: поддержка `background: true`, события `fund-research/snapshot` и `fund-research/report`.

## FAQ

1. **Где хранятся отчёты и перезаписываются ли старые версии?**
   В `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`; прежние версии не перезаписываются.
2. **Придумываются ли числа при сбое источника?**
   Нет. Парсеры поднимают `SourceParseError` и выводят явный пробел данных.
3. **Есть ли конфликты с другими плагинами?**
   Нет. Все 5 инструментов имеют префикс `fund_`, без маршрутов `webServer` и waterfall-хуков.
4. **Насколько ресурсоёмок запуск?**
   Все вычисления выполняются локально в коде; 12-часовой кэш и `offline: true` сводят сетевую нагрузку к минимуму.

## Экосистема и совместимость

- Полный каталог плагинов PerryLink: [docs/family.md](docs/family.md).
- Конфигурация и совместимость: [docs/configuration.md](docs/configuration.md) и [docs/compatibility.md](docs/compatibility.md).

## Разработка и лицензия

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

См. [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md) и [CHANGELOG.md](CHANGELOG.md). Лицензия [Apache-2.0](LICENSE).
