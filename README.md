# dsh-fund-research

[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)

**输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已验证 `v0.4.0-rc.1`，已适配 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 社区插件，与 DeepSeek 官方无关

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**19,022**（2026-08-19 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-08-19:2026-12-21/dsh-fund-research)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

> **合规与研究边界声明：** 本插件仅面向公开披露数据进行确定性指标计算与研究整理，**不提供任何投资建议、业绩预测或交易下单功能**；所有输出仅供研究参考。  
> **隐私双轴声明：** `轴1 执行隔离：Plugin Public-Market-API（采集公开行情端点）` × `轴2 端到端数据边界：Egress: Unknown (Host-Managed)`（会话上下文是否出境取决于 DSH 宿主机所接模型端点，非 `E2E-Airgapped` 自证）。

```sh
dsh plugin --profile web add dsh-fund-research
```

![dsh-fund-research 真实工具结果卡片：DeepSeek Harness Web UI 中 fund_research 展开后的参数与招商中证白酒指数(LOF)A 封存报告回溯结果（verified 43 / mismatch 0）](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)


### 装完后第一句试试

> 用 fund_research 出一份 161725 的研究报告，输出可回溯指标与数据缺口声明。

## 简介

`dsh-fund-research` 是面向 DeepSeek Harness 的中国公募基金研究插件：从天天基金与东方财富公开端点礼貌采集数据，全部收益、波动、最大回撤、Sharpe、持仓集中度与风格指标由纯函数确定性计算，封存前对照 `snapshot.json` 逐数字核查并生成带 SHA-256 清单与「数字回溯表附录」的版本化 Markdown 报告。当上游源失败或字段缺失时，对应章节显式渲染「数据缺口」，绝不编造数字。

## 快速上手

```sh
# 1. 安装（三选一；安装后重启 profile 生效）
dsh plugin --profile web add dsh-fund-research
# 或 git 通道：dsh plugin --profile web add github:PerryLink/dsh-fund-research
# 或 tarball：dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

默认配置即可运行；安装后直接对 agent 说一句即可产出版本化报告目录：

```text
> 用 fund_research 出一份 161725 的研究报告
```

封存目录示例：

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # 原始提取数据 + 确定性计算 + 逐源 sha256
├── sources-discovery.json   # 端点清单 + 覆盖 + 缺口
├── report.md                # 带 SVG 图表与数字回溯表附录的研究报告
└── manifest.json            # 快照/报告哈希、参数、核查引擎、缺口
```

> **提示：** 也可在 DSH Desktop 内置市场中添加目录源 `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` 浏览安装。裸 profile 需组合 `dsh-storage` 存储栈。卸载执行 `dsh plugin --profile web remove dsh-fund-research`。

### 权限、外联与成本速览

| 项目 | 说明 |
|---|---|
| **本地权限** | `fs:read`、`fs:write`、`session:read`、`storage:write`、`network:outbound`、`native-code:none`；仅读写 `reportRoot` 与 `dsh_fund_research` 存储域 |
| **模型与上下文** | 指标计算、图表生成与数字回溯均为确定性代码（0 模型心算）；`promptSection` 默认关闭 |
| **外部调用与费用** | `Free`（免 key、免登录采集天天基金/东方财富公开端点，默认 1000ms 礼貌间隔 + 12h 缓存；`offline: true` 零外联） |
| **卸载命令** | `dsh plugin --profile web remove dsh-fund-research` |

## 核心能力

- **全链路可回溯研究报告（`fund_research`）**：支持单基金 `code` 与多基金隔离 fan-out `codes`；产出概览、业绩拆解、持仓穿透、风格归因（简版）、经理画像、基准对比、风险与缺口声明、免责声明及**数字回溯表附录**，嵌入净值/回撤/规模/资产配置/前十大重仓 SVG 图表，支持 `asOfDate` 截点、`resume` 断点续跑、`includeComparison` 环比与 `includeWalkForward` 样本外稳定性摘要。
- **跨基金工作台**：`fund_search`（名称/拼音/代码检索）、`fund_snapshot`（轻量快照卡）、`fund_compare`（2–8 只基金共同截止日对齐比较与前十大共同重仓）、`fund_portfolio`（1–8 只基金给定权重组合 NAV 与加权前十大暴露）。
- **确定性核查与只读复核**：优先桥接 `dsh-data-quality`，缺失时自动降级内置 `builtin-fallback`；封存后可派生 `fund-review` 只读复核 job 写回 `review-note.md`。
- **Web 界面与服务**：可选 `client.js` 提供 5 个工具结果卡片、Plugins 页实时 volatile 设置开关（`promptSection` / `offline` / `styleQuotes`）与右侧栏「基金报告索引」；提供只读 `ctx.fundResearch` 服务与 `/fund-research` 命令。

## 工作原理

![dsh-fund-research 结构图：四级阶梯依次完成天天基金与东方财富公开端点采集、snapshot.json 封存与逐源 sha256 校验、纯函数指标计算、以及带数字回溯附录的 report.md 与 manifest.json 封存](docs/assets/dsh-fund-research-flow-v5-light.svg)

四段式管线（采集 → 快照 → 计算 → 核查封存）严格把原始载荷、确定性计算结果与核查结论解耦：每次封存写入独立版本目录且不覆盖历史；`.tracking.jsonl` 追加历史记录，`.run-state.json` 支持断点续跑；`offline: true` 下完全复用本地快照零外呼。

## 命令、工具与界面

### 工具与命令清单

| 表面 | 核心参数 | 说明 |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | 生成并封存带数字回溯表附录的完整研究报告 |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | 输出并封存轻量基金快照卡（净值、收益、规模、经理、前三大重仓） |
| `fund_search` | `query`, `limit?` (1–20) | 按名称、拼音或代码检索公募基金候选 |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | 共同截止日对齐比较与前十大共同重仓聚合 |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | 常数权重组合净值与加权前十大持仓暴露分析 |
| `/fund-research` | `list \| latest \| headline` | 快捷查看本会话封存报告与摘要 |

### 调用示例

调用 `fund_research({ code: "161725", sections: ["overview", "disclaimer"] })` 输出：

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

非法日期失败分支 `{"code":"161725","asOfDate":"2024-02-30"}` 输出：

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

## 配置

以下为最常用的 7 项配置键（其中 `promptSection`、`offline`、`styleQuotes` 支持在 Plugins 页即时修改无需重载），全部 **15 个配置键**与 `cordis.patch.yml` 示例见 [完整配置参考](docs/configuration.md)。

| 键 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时不挂载任何组件 |
| `promptSection` | `false` | 是否向部署级 system prompt 注入基金研究角色说明（默认关闭） |
| `offline` | `false` | 永不发网络请求，仅读本地快照层 |
| `reportRoot` | `fund-reports` | 报告树根目录（工作区相对或绝对路径） |
| `cacheTtlHours` | `12` | 存储域快照复用窗口（小时） |
| `requestIntervalMs` | `1000` | 出站请求最小间隔（礼貌采集） |
| `riskFreeRate` | `0.02` | Sharpe 比率使用的年化无风险利率 |

## 安全边界、权限与已知限制

- **适用范围**：适合中国公募基金公开数据收集、确定性绩效/持仓指标计算、多基金对齐比较与可审计研究报告封存。
- **不适用边界（Non-goals）**：不提供投资建议、买卖信号或交易接口；不建模申赎费用/税费/滑点或实时盘中估值；绝不执行远程 JavaScript（pingzhongdata 仅静态扫描解析）。
- **本地信任边界**：仅校验六位数字基金代码后访问公开端点并在 `reportRoot` 下落盘；直接 Node `fs` 与宿主 fetch 面向受信任本地 profile。详见 [PRIVACY.md](PRIVACY.md) 与 [SECURITY.md](SECURITY.md)。
- **已知限制**：上游页面结构漂移时受影响章节显式降级为「数据缺口」；持仓为季度披露数据存在滞后；风格归因采用固定规模与 PE 分档估算口径；`asOfDate` 仅截断净值序列，持仓/规模/经理仍为采集日快照并在报告中声明。

## 兼容性

| 维度 | 说明 |
|---|---|
| **宿主版本** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（已于 `v0.4.0-rc.1` 验证，已适配 `0.4.1-alpha.1` PTC 默认模式；详见 [docs/compatibility.md](docs/compatibility.md)） |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **运行平台** | Windows / macOS / Linux（宿主插件 + 可选 Web 卡片与右侧栏索引） |
| **数据源** | 天天基金 / 东方财富公开端点（免 key、免登录） |

## 扩展与进阶

- **内置方法论 Skill**：随包附带 `fund-research` skill，统一约束模型的指标口径、缺口呈现与合规表述，数值计算始终留在代码中完成。
- **后台任务与审计事件**：`fund_research`、`fund_compare`、`fund_portfolio` 均支持 `background: true` 返回 job handle；封存动作通过 Cordis 发出 `fund-research/snapshot` 与 `fund-research/report` 审计事件。

## FAQ

1. **报告和快照存在哪？会覆盖旧结果吗？**
   每次封存写入独立版本目录 `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`（对比/组合分存 `compare/` 与 `portfolio/`），绝不覆盖旧版。
2. **数据源故障或页面改版时会静默编数字吗？**
   不会。解析器严格校验字段，异常源抛出 `SourceParseError` 并在对应章节渲染显式「数据缺口」。
3. **会和其他插件抢工具名、服务或路由吗？**
   不会。5 个工具均带 `fund_` 前缀，无 waterfall 监听器与 `webServer` 路由，所有可选服务按需发现、未挂载时优雅降级。
4. **一次研究开销大吗？**
   纯函数本地计算零模型心算；12 小时内同基金复用快照，`offline: true` 零外呼。

## 生态与互操作

- 社区分发与文档：[Gitee 镜像](https://gitee.com/perrylink/dsh-fund-research) · [dshfind 插件页](https://dshfind.com/plugins/PerryLink/dsh-fund-research) · [OpenSSF Scorecard](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research) · [DSH Market](https://dsh.market/) · [生态实测知识库](https://perrylink.github.io/dsh-plugin-guide/)
- PerryLink 全部 99 个插件目录见 [插件家族列表](docs/family.md)。

## 开发与许可证

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && node scripts/check-endpoints.mjs && pnpm pack
```

<!-- automd:footer -->
参见 [CONTRIBUTING](CONTRIBUTING.md)、[SECURITY](SECURITY.md)、[PRIVACY](PRIVACY.md) 与 [CHANGELOG](CHANGELOG.md)。基于 [Apache-2.0](LICENSE) 协议开源。
<!-- /automd:footer -->
