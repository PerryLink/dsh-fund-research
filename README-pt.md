# dsh-fund-research

[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)

**Informe um código de 6 dígitos de um fundo mútuo chinês e receba um relatório de pesquisa selado onde cada número remete ao snapshot de origem e lacunas são declaradas explicitamente.**
*输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `v0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin comunitário, sem afiliação com a DeepSeek

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **19,022** (2026-08-19 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-fund-research); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

> **Aviso de pesquisa e conformidade:** Este plugin calcula métricas determinísticas sobre dados públicos divulgados de fundos mútuos apenas para referência de pesquisa. Ele **não fornece consultoria de investimentos, previsões de retorno nem execução de ordens**.

```sh
dsh plugin --profile web add dsh-fund-research
```

![Real tool-result card of dsh-fund-research in DSH Web GUI showing fund_research inputs and the sealed report traceability tally (verified 43 / mismatch 0)](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## Visão geral

`dsh-fund-research` é um plugin de pesquisa de fundos mútuos públicos chineses para o DeepSeek Harness. Ele consulta educadamente endpoints públicos da Eastmoney / Tiantian Fund, calcula retornos, volatilidade, drawdown máximo, índice de Sharpe, concentração de carteira e faixas de estilo puramente em código determinístico, verifica cada número-chave contra o `snapshot.json` selado e grava um relatório Markdown versionado com manifestos SHA-256 e um apêndice de rastreabilidade número a número. Sempre que uma fonte externa falha ou degrada, as seções afetadas declaram lacunas de dados explícitas em vez de fabricar números.

## Início rápido

```sh
# 1. Instalar (escolha uma opção; reinicie o perfil para ativar)
dsh plugin --profile web add dsh-fund-research
# ou canal git: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# ou tarball local: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

Os padrões funcionam imediatamente. Peça ao agente para gerar um relatório selado:

```text
> Run fund_research for fund 161725
```

Diretório de saída selado:

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # Dados brutos extraídos + métricas determinísticas + sha256 por fonte
├── sources-discovery.json   # Inventário de endpoints + cobertura + lacunas
├── report.md                # Relatório de pesquisa com gráficos SVG e apêndice de rastreabilidade
└── manifest.json            # Hashes do snapshot/relatório, parâmetros, motor de verificação, lacunas
```

> **Dica:** Também disponível no DSH Desktop Market pela fonte de catálogo `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json`. Perfis mínimos devem compor a pilha `dsh-storage`. Remova com `dsh plugin --profile web remove dsh-fund-research`.

### Permissões, rede e custo em resumo

| Item | Detalhes |
|---|---|
| **Permissões locais** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none`; grava apenas em `reportRoot` e no domínio de armazenamento `dsh_fund_research` |
| **Modelo e contexto** | Cálculo de métricas, gráficos SVG e verificações de rastreabilidade rodam deterministicamente em código (0 aritmética de LLM); `promptSection` é desativado por padrão |
| **Chamadas externas e custo** | `Free` (endpoints públicos sem chave da Eastmoney/Tiantian Fund com limite de 1000ms e cache TTL de 12h; zero rede quando `offline: true`) |
| **Desinstalação** | `dsh plugin --profile web remove dsh-fund-research` |

## Capacidades principais

- **Relatórios selados rastreáveis (`fund_research`)**: Suporta `code` único e distribuição isolada de múltiplos fundos `codes`; renderiza visão geral, desempenho, carteira, estilo, gestor, benchmark, risco/lacunas, aviso legal, gráficos SVG e apêndice de rastreabilidade por número, com corte `asOfDate`, `resume`, `includeComparison` e `includeWalkForward`.
- **Bancada multifundos**: `fund_search` (busca por nome/pinyin/código), `fund_snapshot` (cartão de snapshot leve), `fund_compare` (2–8 fundos alinhados em data de corte comum com top 10 ativos em comum) e `fund_portfolio` (NAV de peso constante para 1–8 fundos ponderados e exposição ponderada do top 10).
- **Verificação e revisão somente leitura**: Conecta opcionalmente `dsh-data-quality` ou recorre a `builtin-fallback`; inicia uma tarefa opcional de revisão somente leitura `fund-review` que grava `review-note.md`.
- **Cartões Web, serviço e comandos**: `client.js` opcional registra 5 cartões de ferramenta, configurações voláteis ao vivo (`promptSection` / `offline` / `styleQuotes`) e um índice de relatórios na barra lateral direita; expõe `ctx.fundResearch` somente leitura e `/fund-research`.

## Como funciona

![dsh-fund-research four-stage pipeline diagram: polite collection from Eastmoney/Tiantian endpoints, hashed snapshot sealing, pure-function metric calculation, and verified report sealing with traceability loop](docs/assets/dsh-fund-research-flow-v5-light.svg)

O pipeline em quatro estágios (coletar → snapshot → calcular → verificar e selar) separa claramente payloads brutos, métricas determinísticas e vereditos de verificação. Cada execução sela em um diretório versionado imutável sem sobrescrever execuções anteriores; `.tracking.jsonl` acrescenta histórico, `.run-state.json` permite retomada segura e `offline: true` executa sem chamadas de saída.

## Comandos, ferramentas e interface

### Superfície de ferramentas e comandos

| Superfície | Argumentos principais | Descrição |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | Gerar e selar um relatório de pesquisa Markdown rastreável |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | Selar um cartão de snapshot leve (NAV, retornos, patrimônio, gestor, 3 maiores posições) |
| `fund_search` | `query`, `limit?` (1–20) | Pesquisar fundos mútuos públicos por nome, pinyin ou código |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | Comparação de janela alinhada e top 10 posições em comum |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | NAV de carteira de peso constante e exposição ponderada do top 10 |
| `/fund-research` | `list \| latest \| headline` | Visualização rápida de relatórios selados e destaques na sessão atual |

### Exemplo de saída

Ao chamar `fund_research({ code: "161725", sections: ["overview", "disclaimer"] })`:

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

Ramo de falha para data de calendário inválida `{"code":"161725","asOfDate":"2024-02-30"}`:

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

## Configuração

As 7 chaves mais comuns estão listadas abaixo (`promptSection`, `offline` e `styleQuotes` são configurações voláteis ao vivo editáveis na página Plugins sem recarregar). Consulte [docs/configuration.md](docs/configuration.md) para todas as **15 chaves** e um exemplo completo de patch.

| Chave | Padrão | Significado |
|---|---|---|
| `enabled` | `true` | Chave principal; não monta nada quando `false` |
| `promptSection` | `false` | Registra uma breve seção de papel de pesquisa de fundos no prompt de sistema da implantação (desativado por padrão) |
| `offline` | `false` | Nunca faz requisições de rede; lê apenas snapshots locais |
| `reportRoot` | `fund-reports` | Diretório raiz para árvores de relatórios selados |
| `cacheTtlHours` | `12` | Janela de reutilização de snapshot do domínio de armazenamento em horas |
| `requestIntervalMs` | `1000` | Intervalo mínimo entre requisições de saída |
| `riskFreeRate` | `0.02` | Taxa livre de risco anualizada usada para o índice de Sharpe |

## Limites de segurança, permissões e limitações

- **Melhor uso**: Coletar divulgações públicas de fundos mútuos chineses, calcular métricas determinísticas de desempenho/carteira, comparar fundos e selar relatórios auditáveis.
- **Não objetivos**: Sem consultoria de investimento, sinais de compra/venda ou negociação; sem modelagem de taxas/impostos/slippage ou estimativas intradiárias ao vivo; nunca executa JavaScript remoto (payloads `pingzhongdata` são analisados estaticamente).
- **Limite de confiança local**: Valida códigos de fundo de 6 dígitos antes de tocar URLs ou caminhos e grava apenas sob `reportRoot` usando `fs` direto do Node e fetch do host (destinado a perfis locais confiáveis). Consulte [PRIVACY.md](PRIVACY.md) e [SECURITY.md](SECURITY.md).
- **Limitações conhecidas**: Mudanças de layout HTML/JS externas disparam lacunas explícitas `SourceParseError` em vez de análise silenciosamente incorreta; posições são divulgações trimestrais; atribuição de estilo usa faixas fixas de valor de mercado/PL; `asOfDate` trunca apenas a série NAV enquanto posições/patrimônio/gestor refletem snapshots do dia da coleta.

## Compatibilidade

| Dimensão | Status |
|---|---|
| **Host** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (verificado em `v0.4.0-rc.1`; consulte [docs/compatibility.md](docs/compatibility.md)) |
| **Node.js** | `>=24.9.0 <25 || >=26.13.1` (linha de execução do host `^24.22.3 \|\| >=26.13.1`) |
| **Plataforma** | Windows / macOS / Linux (Plugin host + cartões Web opcionais e índice lateral) |
| **Fontes de dados** | Endpoints públicos Eastmoney / Tiantian Fund (sem chave, sem login) |

## Extensões e uso avançado

- **Habilidade de metodologia integrada**: Inclui a habilidade `fund-research` para padronizar definições de métricas, relato de lacunas e redação de conformidade mantendo toda a matemática em código.
- **Tarefas em segundo plano e eventos Cordis**: `fund_research`, `fund_compare` e `fund_portfolio` aceitam `background: true`; o selamento emite eventos Cordis tipados `fund-research/snapshot` e `fund-research/report`.

## Perguntas frequentes

1. **Onde relatórios e snapshots são armazenados? Execuções sobrescrevem versões anteriores?**
   Cada execução sela em `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/` (`compare/` e `portfolio/` para execuções multifundos) e nunca sobrescreve versões anteriores.
2. **O que acontece se uma fonte externa falhar ou mudar de formato?**
   Parsers estritos levantam `SourceParseError` e exibem lacunas de dados explícitas nas seções afetadas em vez de inventar valores.
3. **Haverá conflito com ferramentas, serviços ou rotas de outros plugins?**
   Não. Todas as 5 ferramentas têm prefixo `fund_` com zero hooks em cascata ou prefixos `webServer`, e serviços opcionais do host degradam suavemente quando ausentes.
4. **Quão pesada é uma execução de pesquisa?**
   Toda a matemática roda localmente com zero aritmética de LLM; snapshots são reutilizados por 12 horas e `offline: true` faz zero chamadas de rede.

## Ecossistema e interoperabilidade

- Distribuição e guias: [Gitee Mirror](https://gitee.com/perrylink/dsh-fund-research) · [dshfind](https://dshfind.com/plugins/PerryLink/dsh-fund-research) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research) · [DSH Market](https://dsh.market/) · [Plugin Guide](https://perrylink.github.io/dsh-plugin-guide/)
- Catálogo completo de todos os 99 plugins PerryLink: [Plugin Family](docs/family.md).

## Desenvolvimento e licença

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && node scripts/check-endpoints.mjs && pnpm pack
```

<!-- automd:footer -->
Veja [CONTRIBUTING](CONTRIBUTING.md), [SECURITY](SECURITY.md), [PRIVACY](PRIVACY.md) e [CHANGELOG](CHANGELOG.md). Licenciado sob [Apache-2.0](LICENSE).
<!-- /automd:footer -->
