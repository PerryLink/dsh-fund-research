<div align="center">

<img src="https://raw.githubusercontent.com/PerryLink/dsh-fund-research/main/docs/assets/dsh-fund-research-tool-card-2026-12-13.png" width="100%" alt="dsh-fund-research 真实工具结果卡片：DeepSeek Harness Web UI 中 fund_research 工具调用展开后的输入参数与真实输出">

<sub>数字回溯 verified 43 / mismatch 0 / not-found 0 / unverifiable 0；快照卡最新净值 0.5617（2026-08-17）、规模 197.4 亿元、基金经理 侯昊；同一轮还真实调用了 fund_snapshot。</sub>

# dsh-fund-research

当前版本 `0.6.0`。

**输入六位基金代码，拿到一份每个数字都可回溯、缺口显式声明的封存研究报告。**

面向 DeepSeek Harness 的中国公募基金研究插件：从天天基金 / 东方财富公开端点礼貌采集，指标全部由代码确定性计算，报告与源快照一起封存进工作区——仅供研究，不构成投资建议。

最近一次核验：DeepSeek Harness `dsh-v0.3.0-rc.3`（2026-12-16）。

[安装](#三步上手) · [配置](#配置) · [FAQ](#faq) · [简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![DSH](https://img.shields.io/badge/DSH-%E2%89%A50.2.2--0%20%3C0.4.0--0-4B67B4?style=flat-square&labelColor=2B3245)](#兼容性)
[![npm](https://img.shields.io/npm/v/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-fund-research/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%5E24.22.3%20%7C%7C%20%3E%3D26.13.1-339933?style=flat-square&labelColor=2B3245)](#兼容性)

[![Stars](https://img.shields.io/github/stars/PerryLink/dsh-fund-research?style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-fund-research/stargazers)
[![npm downloads](https://img.shields.io/npm/dm/dsh-fund-research?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-fund-research)
[![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-fund-research?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-fund-research?ref=badge)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/PerryLink/dsh-fund-research/badge)](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research)
[![DSH Market](https://img.shields.io/badge/DSH_Market-listed-4B67B4?style=flat-square&labelColor=2B3245)](https://dsh.market/)
[![Gitee](https://img.shields.io/badge/Gitee-mirror-C71D23?style=flat-square&labelColor=2B3245&logo=gitee)](https://gitee.com/perrylink/dsh-fund-research)

```sh
dsh plugin --profile <name> add dsh-fund-research
```

</div>

<sub>社区插件，与 DeepSeek 官方无关。唯一仓库：<https://github.com/PerryLink/dsh-fund-research>（Gitee 为镜像）。</sub>

## 它是什么

README 的 hero 是**真实工具结果截图** `docs/assets/dsh-fund-research-tool-card-2026-12-13.png`：工具的真实输出经 `make-session.mjs` 构造成宿主编校验通过的 v4 会话 fixture，再由隔离 `DSH_HOME` 中的 DSH v0.3.0-rc.1 Web UI 渲染并用 Playwright 截图（2026-12-13；本仓无 `samples/quickstart`，输入是按工具 schema/README 构造的最小合法输入，spec 中标注 `input_constructed: true`；采集管线见 [`00-live/fleet-2026-12-13/assets/toolview-capture/README.md`](https://github.com/PerryLink/deepseek-community-hub/blob/main/00-live/fleet-2026-12-13/assets/toolview-capture/README.md)）。0.6.0 的 Web 卡片由 `client.js` 注册；上图早于这些卡片，作为 rc.1 的真实采集记录保留。程序生成的旧 hero、流程图与演示图保留在 `docs/assets/` 供外链使用。

![dsh-fund-research 终端输出示意渲染](https://raw.githubusercontent.com/PerryLink/dsh-fund-research/main/docs/assets/dsh-fund-research-demo.gif)

*示意动图（Illustrative mockup）：由本仓库真实命令输出渲染的示意帧，不是真实截图。*

给模型一个六位基金代码，`dsh-fund-research` 会采集这只基金的公开数据、跑一套确定性指标、在封存前把每个关键数字对照源快照核查一遍，然后把报告连同快照、采集记录与清单一起写进工作区。报告附录里每个数字都有「数值 ↔ 快照 JSON 路径 ↔ 核查结论」的对应关系——你可以按文档口径从 `raw.*` 重算，反过来审计插件本身。数据源失败或降级时，报告里会出现显式的「数据缺口」声明，插件绝不用编造的数字填坑。纯宿主插件：不交易、不预测、不构成投资建议。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-fund-research/main/docs/assets/dsh-fund-research-flow-v5-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-fund-research/main/docs/assets/dsh-fund-research-flow-v5-light.svg" width="100%" alt="dsh-fund-research 结构图：四级阶梯——① 采集（fund_research 调 pingzhongdata / F10 jjcc / F10 jjjl / push2，1000ms 间隔、重试 2、TTL 12h）→ ② 快照（snapshot.json：raw.* 10 个区块、computed.* 5 组指标、sources.* 逐源 sha256、asOf 与 gaps[]，先封存再核查）→ ③ 计算（performance / holdings / style / manager，纯函数，riskFreeRate 0.02、年化系数 √250）→ ④ 核查与封存（snapshot.json、sources-discovery.json、report.md、manifest.json；verified 5 / mismatch 0）；底部虚线回环把报告每个数字带回 snapshot.json 路径与核查结论；页脚列出封存文件、核查引擎与「缺口显式声明，绝不填数」">
</picture>

## 三步上手

1. **安装**（三选一）：

   ```sh
   # npm 通道（已发布版本）
   dsh plugin --profile web add dsh-fund-research
   # git 通道（最新 main）
   dsh plugin --profile web add github:PerryLink/dsh-fund-research
   # tarball 通道：本仓库 pnpm pack 后
   dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
   ```

   安装后重启 profile 生效（bundle 以重启方式激活）。官方随附的 profile 通过 `dsh-base` 组合存储栈（`dsh-storage` + `dsh-storage-json` + `dsh-storage-domain`）；bundle patch 只挂载插件行。裸 profile 需自行组合存储栈，否则插件无法挂载。

2. **最小配置**（默认可跑；按需覆盖报告根目录与采集策略）：

   ```yaml
   - insert:
       - id: dsh-fund-research
         name: dsh-fund-research
         config:
           offline: false
           reportRoot: fund-reports
           cacheTtlHours: 12
   ```

3. **验证已生效**：对 agent 说一句即可，插件会调用 `fund_research`：

   ```text
   > 用 fund_research 出一份 161725 的研究报告
   ```

   片刻后工作区内出现版本化目录：

   ```text
   fund-reports/161725/20260819-153012/
   ├── snapshot.json            # 原始提取数据 + 确定性计算 + 逐源 sha256
   ├── sources-discovery.json   # 代码生成的端点清单 + 覆盖 + 缺口
   ├── report.md                # 带数字回溯表附录的研究报告
   └── manifest.json            # 快照/报告哈希、参数、核查引擎、缺口
   ```

**卸载**：`dsh plugin --profile web remove dsh-fund-research`（或从 profile patch 删掉该行）。

### 示例

以下为插件真实入口；安装后调用一个即可。

**详细示例** —— 命令：

```sh
fund_research({ code: "161725", sections: ["overview", "disclaimer"] })
```

输出：

```text
招商中证白酒指数(LOF)A（161725）研究报告已封存 — 仅供研究参考，不构成投资建议
版本目录 20261019-124928；报告 fund-reports/161725/20261019-124928/report.md
manifest fund-reports/161725/20261019-124928/manifest.json（报告 sha256 f74b1446d544…）
数字回溯表核查（builtin-fallback）：verified 5 / mismatch 0 / not-found 0 / unverifiable 0
采集方式：快照复用（offline）；章节：overview、disclaimer
```

*Observed from `README.md:99-113,149-161; test/tools.spec.ts:150-171; src/tools/research.ts:121-130`*

**失败分支** —— 输入：

```text
{"code":"161725","asOfDate":"2024-02-30"}
```

输出：

```text
isError=true; error.message=asOfDate must be a real calendar date, got "2024-02-30"
```

*Observed from `plugins/dsh-fund-research/src/sources/snapshot.ts:167 (parseAsOfDate); plugins/dsh-fund-research/README.md:173 (invalid dates fail loudly); exercised through plugins/dsh-fund-research/test/harness.ts`*

**简短示例**：`fund_snapshot`

## 核心能力

`dsh-fund-research` 把一次基金研究拆成「采集 → 计算 → 核查 → 封存」四段，每一步都留下可复核的产物：

- **`fund_research` 工具** —— 输入基金代码，产出版本化 Markdown 研究报告：概览、业绩拆解、持仓穿透、风格归因（简版）、经理画像、同类/指数基准对比、风险与缺口声明、免责声明，以及**数字回溯表附录**——把每个关键数字映射到快照 JSON 路径与核查结论。封存到 `fund-reports/{code}/{YYYYMMDD-HHmmss}/`：`report.md` + `manifest.json` + `snapshot.json`。`background: true` 可作为 `fund-report` 后台任务运行。
- **`fund_snapshot` 工具** —— 轻量快照卡（最新净值、发布口径阶段收益、规模、经理、前三大重仓），封存进该基金当日目录。
- **确定性指标，零模型心算** —— 区间/年化收益、波动率、最大回撤、Sharpe；前 N 大集中度、HHI、行业分布、重仓环比；规模-估值风格分档；经理任期与同类对比。全部是作用于封存快照的纯函数。
- **回溯是第一卖点** —— 封存前，每个关键数字都会对照封存的 `snapshot.json` 核查：安装了 [`dsh-data-quality`](https://github.com/topics/dsh-plugin) 时走该服务，否则走内置同构兜底核查（`builtin-fallback`）。附录表记录 数值 ↔ 路径 ↔ 结论。
- **诚实缺口** —— 数据源失败或降级时，对应章节显式渲染「数据缺口」声明；插件绝不用编造的数字填坑。
- **离线模式** —— `offline: true`（配置或工具参数）下一切从存储域快照层或最新磁盘版本快照读取，零外呼。适合测试与复现。
- **asOf 截点** —— `asOfDate`（ISO `YYYY-MM-DD`）把净值序列截断到该日期（含）之前，并在快照与报告中标注截点；持仓、规模、发布口径收益与经理等其余数据仍为采集日快照，报告会显式声明这一前视口径。非法或未来日期响亮失败。
- **断点续跑** —— `<reportRoot>/.run-state.json` 记录各阶段（快照/报告）进度、时间戳与输入指纹；`resume: true` 从首个未完成阶段继续，复用封存产物，指纹不匹配则拒绝。
- **数据源发现记录** —— 每次采集封存代码生成的 `sources-discovery.json`（端点清单、主/回退源、逐源覆盖与缺口、降级原因），并作为「数据源与缺口声明」并入报告附录。
- **多基金 fan-out** —— `codes` 接受基金代码数组：逐基金独立跑管线、失败隔离（失败项进入汇总缺口），输出汇总卡（code / asOf / seal 哈希 / verdicts / 失败原因）。
- **追踪账本** —— 每次成功封存向 `<reportRoot>/.tracking.jsonl` 确定性追加一行；`includeComparison: true` 时渲染确定性的「与上次对比」章节（净值区间 / 规模 / 前 N 重仓），无上一期记录则声明缺口。
- **只读复核** —— 封存后派生 `fund-review` 只读复核 job（缺口声明完整性、数字回溯表一致性、免责声明）并写回 `review-note.md`；无 jobs 服务时优雅跳过（记录于状态文件）。
- **逐源质量信号** —— 每源携带确定性质量元数据（`requested`/`succeeded`/`fieldsPresent`/`parseWarnings`/`degraded`），呈现在附录并进入工具值，供下游降权（而非硬过滤）低质量源。
- **样本外稳定性摘要** —— `includeWalkForward: true` 追加「样本外稳定性摘要」章节：确定性滚动窗口的收益/夏普符号持续率与均值/标准差，显式标注仅为统计描述、不构成预测。
- **跨基金工作台** —— `fund_search` 用名称、拼音或代码定位候选；`fund_compare` 在共同截止日上对齐 2–8 只基金的同一 `1y`/`3y`/`all` 窗口并聚合前十大共同重仓；`fund_portfolio` 分析用户权重下的常数权重组合 NAV 与加权前十大暴露。对比/组合各自封存版本目录（复制快照 + JSON + 报告 + manifest），逐基金声明失败与缺口。
- **Web 卡片、服务与命令** —— 可选 `client.js` 为五个工具注册带 locale 的 `tool.call.toolview` 卡片；只读 `ctx.fundResearch` 服务提供 `listReports`/`latestSnapshot`/`latestHeadline`；宿主暴露 `commands` 时注册 `/fund-research list|latest|headline`。
- **后台任务、实时设置与报告索引** —— `fund_compare` / `fund_portfolio` 接受 `background: true` 并返回 job handle；Plugins 页的 `dsh-fund-research` 行配置提供 `promptSection` / `offline` / `styleQuotes` 实时开关；右侧栏「基金报告索引」读取 `fundResearch` session projection 并打开封存报告/manifest。
- **确定性图表与更完整的报告数据** —— 封存报告嵌入净值、回撤、规模、资产配置、前十大重仓的 SVG 图表，并展示数据源评价、规模/仓位历史、历任经理与在管基金；所有展示数字仍在回溯附录中。
- **Cordis 审计事件与进度** —— `fund-research/snapshot` 与 `fund-research/report` 通过 Cordis 发出（监听器异常只记 warn，不改变工具结果）。后台 `fund_research` 任务把进度行转给宿主 job handle。
- **方法论 skill** —— 内置 `fund-research` skill 教模型指标口径、缺口处理与合规话术；计算始终在代码里。

### 工具与表面

**`fund_research` 参数**：

| 参数 | 类型 | 说明 |
|---|---|---|
| `code` | string | 六位基金代码，如 `"161725"`（单基金）。与 `codes` 互斥。 |
| `codes` | string[] | 多个六位基金代码：逐基金 fan-out、失败隔离（返回汇总）。与 `code` 互斥。 |
| `sections` | string[] | 渲染章节（`overview`/`performance`/`holdings`/`style`/`manager`/`benchmark`/`risk`/`disclaimer`），默认全部。 |
| `offline` | boolean | 只读快照层（无网络），默认取插件配置。 |
| `asOfDate` | string | ISO 8601 日期（`YYYY-MM-DD`）截点：仅净值序列截断到该日期；持仓、规模、发布口径收益与经理等其余数据为采集日快照。空 = 无截点；未来日期响亮失败。 |
| `resume` | boolean | 从 `.run-state.json` 记录的运行自首个未完成阶段续跑（复用封存产物）；指纹不匹配则拒绝。默认 `false`。 |
| `includeComparison` | boolean | 针对上一期 `.tracking.jsonl` 记录渲染确定性的「与上次对比」章节；证据缺失声明为缺口。默认 `false`。 |
| `includeWalkForward` | boolean | 渲染确定性的「样本外稳定性摘要」章节：滚动窗口收益/夏普符号持续率与均值/标准差。仅为统计描述，不构成预测。默认 `false`。 |
| `background` | boolean | 以 `fund-report` 后台任务运行，返回 `{ kind: "background", jobId }`，默认 `false`。 |

**`fund_snapshot` 参数**：

| 参数 | 类型 | 说明 |
|---|---|---|
| `code`（必填） | string | 六位基金代码。 |
| `offline` | boolean | 只读快照层，默认取插件配置。 |
| `asOfDate` | string | ISO 8601 日期（`YYYY-MM-DD`）截点：仅净值序列截断；持仓、规模、发布口径收益与经理等其余数据为采集日快照。空 = 无截点；未来日期响亮失败。 |

**其余工具**：

- `fund_search` —— `query`（必填：名称、部分名称、拼音或代码）与 `limit`（1–20，默认 10）。返回候选的类型、最新净值/日期、经理、公司及源 SHA-256；非基金建议会被过滤。
- `fund_compare` —— `codes`（2–8 个不同六位代码，必填）、`window`（`1y`/`3y`/`all`，默认 `1y`）、`offline`、`asOfDate`、`background`（默认 false，返回 job id）。返回对齐指标、共同前十大重仓、逐基金失败项与封存的 report/data/manifest 路径。
- `fund_portfolio` —— `holdings`（必填 `[{ code, weight }]`，1–8 只基金，权重为正且合计为 1）、`window`、`offline`、`asOfDate`、`background`（默认 false，返回 job id）。所有输入必须解析成功；不会静默重新归一化。

**报告章节**：概览 · 业绩拆解 · 持仓穿透 · 风格归因（简版） · 经理画像 · 同类/指数基准对比 · 风险与缺口声明 · 免责声明 · 附录：数字回溯表。`report.md` 附录中每个数字都带 `verified` / `mismatch` / `not-found` / `unverifiable` 结论；任何人可用文档化口径从 `raw.*` 重算，对插件本身进行审计。

## 配置

所有键均可选（所示为默认值）；非法值在加载期响亮失败。`cordis.patch.yml` 逐键内联注释。

最常用键：

| Key | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时什么都不挂载。 |
| `promptSection` | `false` | 把简短的基金研究角色说明注册到部署级 system prompt。默认关闭；`true` 会对 profile 内每个 session 生效。 |
| `offline` | `false` | 永不发请求，只读快照层。 |
| `reportRoot` | `fund-reports` | 报告树根目录（工作区相对或绝对路径）。 |
| `cacheTtlHours` | `12` | 存储域快照复用窗口。 |
| `requestIntervalMs` | `1000` | 出站请求最小间隔（礼貌采集）。 |
| `riskFreeRate` | `0.02` | Sharpe 比率使用的年无风险利率。 |

<details>
<summary>完整配置表（15 个键）</summary>

| Key | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时什么都不挂载。 |
| `promptSection` | `false` | 把简短的基金研究角色说明注册到部署级 system prompt。默认关闭；`true` 会对 profile 内每个 session 生效。 |
| `eastmoneyBaseUrl` | `https://fund.eastmoney.com` | 天天基金 pingzhongdata 主机。 |
| `f10BaseUrl` | `https://fundf10.eastmoney.com` | 天天基金 F10 主机（持仓 + 经理页）。 |
| `searchBaseUrl` | `https://fundsuggest.eastmoney.com` | 东方财富基金搜索建议主机（供 `fund_search` 使用）。 |
| `quoteBaseUrl` | `https://push2.eastmoney.com` | 东方财富行情主机（个股估值快照）。 |
| `quoteFallbackBaseUrl` | `https://push2delay.eastmoney.com` | 主行情主机失败时逐股重试的兜底主机（东方财富自有的延时行情主机）；设为 `''` 关闭。 |
| `requestIntervalMs` | `1000` | 出站请求最小间隔（礼貌采集）。 |
| `timeoutMs` | `15000` | 单请求超时。 |
| `retries` | `2` | 单请求重试次数（指数退避）。 |
| `cacheTtlHours` | `12` | 存储域快照复用窗口。 |
| `riskFreeRate` | `0.02` | Sharpe 比率使用的年无风险利率。 |
| `offline` | `false` | 永不发请求，只读快照层。 |
| `reportRoot` | `fund-reports` | 报告树根目录（工作区相对或绝对路径）。 |
| `styleQuotes` | `true` | 为风格归因抓取个股估值快照。 |

</details>

`promptSection`、`offline`、`styleQuotes` 是 volatile 字段：可在 Plugins 页的 `dsh-fund-research` 行配置中即时修改，无需重载 profile。行配置页通过宿主的 profile 编辑器写入；其他字段仍在 `cordis.patch.yml` 中，修改后需要重载。

profile patch 覆盖示例：

```yaml
- insert:
    - id: dsh-fund-research
      name: dsh-fund-research
      config:
        reportRoot: research/funds
        requestIntervalMs: 1500
        offline: false
```

## FAQ

<details>
<summary>报告和快照存在哪？会不会覆盖上一次的结果？</summary>

每次成功封存都写入独立版本目录 `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`，不覆盖旧版本；对比与组合另写 `<reportRoot>/compare/<version>/` 与 `<reportRoot>/portfolio/<version>/`。`.tracking.jsonl` 只做确定性追加，`.run-state.json` 记录续跑状态。同秒并发的新运行通过原子 `mkdir` 抢占不同版本目录；`.run-state.json` 更新使用协作锁与原子重命名（尽力而为、有超时）。存储域 `dsh_fund_research` 只保留每只基金的最新快照（受 `cacheTtlHours` 复用窗口约束）。`reportRoot` 可指向工作区内的相对路径或绝对路径。

</details>

<details>
<summary>数据源挂了或页面改版了会怎样？会静默编数字吗？</summary>

不会。解析器刻意严格：某个源结构漂移时抛出声名字段的 `SourceParseError`，受影响章节降级为显式「数据缺口」；核心 pingzhongdata 块失败则整次运行响亮失败。核查永不阻塞封存——可选的 `dsh-data-quality` 服务缺失或故障时自动降级为内置 `builtin-fallback`，实际使用的引擎会写进 manifest 与报告附录。

</details>

<details>
<summary>会和其他插件抢工具名、服务或事件吗？</summary>

不会。本插件不注册 waterfall 监听器或 `webServer` 前缀；五个工具名独立；可选注册 Web 结果卡片、行设置页、右侧栏报告索引、只读 `fundResearch` 服务、`fundResearch` session projection、`/fund-research` 命令与带类型的 Cordis 事件。可选服务（`jobs`、`skills`、`systemPrompt`、`dataQuality`、`workingDirectory`、`commands`、`settings`、`sessionProjections`）通过 `ctx.get`/`ctx.inject` 发现，未挂载时跳过或降级而不是阻塞挂载；bundle patch 只 `insert` 自己一行。逐条说明见「与其他 DSH 插件的互操作性」。

</details>

<details>
<summary>一次研究要多久？性能开销多大？</summary>

一次 `fund_research` 是若干个受限的 HTTP 请求 + 纯函数计算 + 一次哈希封存。出站受 `requestIntervalMs`（默认 1000ms）节流，单请求 `timeoutMs` 15s、失败重试 `retries` 2 次；12 小时内重跑同一只基金可复用快照（`cacheTtlHours`），`offline: true` 则零外呼、只读已封存数据。计算本身是纯函数，没有模型参与，也不额外调用模型。

</details>

## 安全边界

- 基金代码先校验为恰好六位数字才允许进入路径或 URL；报告根解析在会话工作区内。
- 源载荷在采集时计算 SHA-256；封存 manifest 可检测两次运行之间的上游静默改动。
- 核查永不阻塞封存：可选的 `dsh-data-quality` 服务故障时降级到内置核查器，所用引擎记录在 manifest 与附录中。
- **本地信任边界**：插件用 Node `fs` 只在解析后的报告根下写入，并通过宿主 fetch 实现出站；面向受信任的本地 profile，不声称由 session 沙箱中介或逐请求审批。对比/组合分别写入 `<reportRoot>/compare/` 与 `<reportRoot>/portfolio/`。
- 报告政策见 [SECURITY.md](SECURITY.md)。

## 权限与数据

- **读取**天天基金 / 东方财富公开端点（`fund.eastmoney.com/pingzhongdata/*.js`、`fundf10.eastmoney.com` F10 页面、`push2.eastmoney.com` 行情，以及 `fund_search` 使用的 `fundsuggest.eastmoney.com`），带浏览器 UA 与可配置的礼貌间隔。免 key、免登录、无付费 API、不绕反爬。
- **只写**会话工作区内配置的报告根目录（研究、对比、组合三棵树），以及 `dsh_fund_research` 存储域（每只基金最新快照）。设置页只通过宿主的 profile 编辑器写入三个 volatile 行字段。
- **读取** session 事件日志，仅用于折叠本插件工具调用/结果的 `fundResearch` projection；设置页写入由宿主的 profile 配置编辑器完成。
- **绝不**执行远程 JavaScript（pingzhongdata 块只扫描不执行）、绝不存取凭据、绝不交易。
- 审计记录是 `src/events.ts` 发出的带类型 Cordis 事件（`fund-research/snapshot`、`fund-research/report`）；监听器异常只记 warn，不改变工具结果。旧的 session 事件门控已移除。
- 基金研究角色说明是**可选开启**的（`promptSection: true`）；开启后作用于整个部署：profile 内所有能看到基金工具的 session 都会带上它，包括从未调用过基金工具的 session。

## 已知限制

- **上游结构漂移风险。** 解析器刻意严格：天天基金一旦变更 `var Data_*` 结构或 F10 表布局，受影响源抛出指名字段的 `SourceParseError`，对应章节降级为显式缺口（核心 pingzhongdata 块失败则整次运行响亮失败）。这是有意设计——静默错解析比显式缺口更糟。
- **风格归因是估算口径。** 固定规模分档（≥1000亿 / 300–1000亿 / <300亿）与 PE 分档，外加持仓内五分位——不查询全市场分布。报告中已标注。
- **持仓为季度披露数据**（披露滞后）；F10 页携带最近两个季度。
- **组合分析有明确边界。** `fund_compare` 比较对齐窗口与前十大重叠；`fund_portfolio` 假设常数权重与区间末隐式再平衡，且只使用公开前十大重仓。不建模费用、税费、滑点、完整穿透、PDF 年报或实时盯盘（`fundgz.1234567.com.cn` 实时估值端点已失效，刻意不用）。
- **本地信任的文件系统/网络边界。** 直接 Node `fs` 写入与宿主 fetch 请求不由 session 沙箱中介；只在受信任 profile 安装。Web UI 通过自定义工具结果卡片和报告/manifest 链接呈现本插件产物，而不是逐文件 deliverables 行。
- **设置与报告索引的边界。** 设置页只编辑 volatile 字段。报告索引是工具结果元数据的 per-session projection（不是跨 session 报告库），且只在宿主提供 session-projections 与右侧栏服务时出现。

## 与其他 DSH 插件的互操作性

本插件不注册任何 waterfall 监听器，不接管别人的事件链；它提供五个工具、一个可选 prompt section、一个可选 skill provider、一个存储域、一个只读服务、一个 session projection、可选命令、可选 Web 卡片、一个行设置页、一个右侧栏报告索引与带类型的 Cordis 事件。逐条说明：

- **无工具名冲突。** 只注册 `fund_snapshot`、`fund_research`、`fund_search`、`fund_compare`、`fund_portfolio` 五个带命名空间的工具，不占用内置工具或其他插件的裸名。
- **服务键带命名空间。** 提供只读 `fundResearch` 服务、`fundResearch` session projection 和自己的 `dsh_fund_research` 存储域；`jobs`、`skills`、`systemPrompt`、`dataQuality`、`workingDirectory`、`commands`、`settings`、`sessionProjections` 都是可选查找/注入，未挂载时安静跳过。
- **无 HTTP 路由冲突。** 不注册任何 `webServer` 前缀；可选 Web 客户端通过宿主声明的 slot 注册自己的五个 `tool.call.toolview` 渲染器、`plugins.row.config` 设置页与 `sidebar.right.pane.tab` 报告索引。
- **无 patch 层冲突。** bundle patch 只 `insert` 自己那一行，从不覆写内置行的 `config`。
- **可选依赖是结构契约。** `dsh-data-quality` 通过本地结构接口（`src/verify-bridge.ts`）消费，从不 import 该包；服务故障时降级为内置 `builtin-fallback` 核查器，引擎记录在 manifest 与附录中。
- **存储域隔离。** 快照写进自己的 `dsh_fund_research` 存储域；存储栈由 profile 通过 `dsh-base` 组合，插件不替代、也不改写它。
- **不执行远程代码、不改全局。** pingzhongdata 块只扫描不执行；不 patch 原型、不改写 `process.env`、不替换全局 fetch。

## 兼容性

| 组件 | 版本 |
|---|---|
| DeepSeek Harness | `dsh-v0.3.0-rc.3`（最近核验 2026-12-16）；`engines.dsh`：`>=0.2.2-0 <0.4.0-0`；DSH peer 包范围见 `package.json`。 |
| Node.js | `^24.22.3 \|\| >=26.13.1` |
| 包管理器 | `pnpm@11.7.0` |
| 平台 | Windows / macOS / Linux（宿主插件 + 可选 Web 客户端卡片） |
| 数据源 | 天天基金 / 东方财富公开端点，含基金搜索建议 API（免 key、免登录） |

## 生态与质量

- [Gitee 镜像](https://gitee.com/perrylink/dsh-fund-research)（同步镜像，以 GitHub 为准）
- [dshfind 插件页](https://dshfind.com/plugins/PerryLink/dsh-fund-research)（安装量与排名）
- [OpenSSF Scorecard 报告](https://securityscorecards.dev/viewer/?uri=github.com/PerryLink/dsh-fund-research)（由 [.github/workflows/scorecard.yml](.github/workflows/scorecard.yml) 驱动）
- [dsh-plugin-doctor 验证报告](https://github.com/PerryLink/dsh-plugin-doctor#verified-徽章)
- [DSH Market](https://dsh.market/)（已上架）
- **1024 商店渠道**：先 `npm i -g dsh1024`，再 `dsh1024 plugin --profile web add dsh-fund-research`（计入 [deepseek1024.com](https://deepseek1024.com) 安装排行）
- [生态实测知识库](https://perrylink.github.io/dsh-plugin-guide/)：插件开发指南 · 选型实测数据 · 维护取舍判据

## 开发

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout   # 类型（含 CI 严格档）
pnpm test                                     # 243 个真实接缝测试
pnpm run test:e2e                             # 可选的真网 E2E（LIVE_E2E=1）
pnpm run build && pnpm run verify:artifacts   # tsdown + tsc 声明
pnpm run verify:self-contained                # 无出仓依赖规格
node scripts/check-readme-sync.mjs            # 五语 README 门禁
node scripts/check-endpoints.mjs              # M3 端点存活探测（4 个 eastmoney 主机）
pnpm pack                                     # tarball
```

测试使用来自 0.1.7-rc.2 peers 的真实 `Context`/`SessionStore`/`ToolRuntime`/`LocalJobRegistry`/存储接缝；网络仅在 fetch 边界由保存的真实响应 fixtures（`fixtures/`，基金 161725）替换。用 `.tmp/` 下的采集脚本刷新 fixtures。README 配图由 [`scripts/gen-readme-assets.py`](scripts/gen-readme-assets.py) 程序化生成（Python + Pillow 字体探测，输出浅色/深色双版 SVG），可重复执行。

Topics：`dsh` · `dsh-plugin` · `deepseek-harness` · `cordis` · `fund-research` · `mutual-fund` · `investment-research` · `finance` · `research-report`

## 家族与致谢

本项目是 [PerryLink](https://github.com/PerryLink) 维护的 DeepSeek Harness 插件家族成员（全部 Apache-2.0）。如果这个插件帮到了你，**给个 star**——它不解锁任何功能，但会让下一个人更容易找到它。

- **PerryLink** —— 维护者：采集/指标/报告密封管线、端点存活探测、CI 与发布、五语文档。
- **dsh-fund-research contributors** —— 基础构建的集体署名（插件契约、配置 schema、工具、测试、打包）。
- 暂无外部贡献者——合并的社区 PR/issue 为 0。欢迎通过 `.github/ISSUE_TEMPLATE/` 的表单提 issue，或向 `main` 提交 pull request，即可被列在此处。

<details>
<summary>展开全部插件</summary>

| 插件 | 状态 |
|---|---|
| **[dsh-aqua-input-check](https://github.com/PerryLink/dsh-aqua-input-check)** |  |
| **[dsh-archive-check](https://github.com/PerryLink/dsh-archive-check)** |  |
| **[dsh-auto-review](https://github.com/PerryLink/dsh-auto-review)** |  |
| **[dsh-autotier](https://github.com/PerryLink/dsh-autotier)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-background-agents](https://github.com/PerryLink/dsh-background-agents)** | 🚫 已退役 — 见仓库 README |
| **[dsh-bid-ca-precheck](https://github.com/PerryLink/dsh-bid-ca-precheck)** |  |
| **[dsh-bid-qual-check](https://github.com/PerryLink/dsh-bid-qual-check)** |  |
| **[dsh-budget](https://github.com/PerryLink/dsh-budget)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-cert-mcp](https://github.com/PerryLink/dsh-cert-mcp)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-check-pack](https://github.com/PerryLink/dsh-check-pack)** |  |
| **[dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)** |  |
| **[dsh-claude-move](https://github.com/PerryLink/dsh-claude-move)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-click](https://github.com/PerryLink/dsh-click)** |  |
| **[dsh-clinic](https://github.com/PerryLink/dsh-clinic)** |  |
| **[dsh-codemod](https://github.com/PerryLink/dsh-codemod)** |  |
| **[dsh-community-bench](https://github.com/PerryLink/dsh-community-bench)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-composer-history](https://github.com/PerryLink/dsh-composer-history)** |  |
| **[dsh-contract-stance](https://github.com/PerryLink/dsh-contract-stance)** |  |
| **[dsh-customs-doc-check](https://github.com/PerryLink/dsh-customs-doc-check)** |  |
| **[dsh-data-quality](https://github.com/PerryLink/dsh-data-quality)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-defend](https://github.com/PerryLink/dsh-defend)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-demurrage-ledger](https://github.com/PerryLink/dsh-demurrage-ledger)** |  |
| **[dsh-dida](https://github.com/PerryLink/dsh-dida)** |  |
| **[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck)** |  |
| **[dsh-draw](https://github.com/PerryLink/dsh-draw)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-drill-script-check](https://github.com/PerryLink/dsh-drill-script-check)** |  |
| **[dsh-eia-guide-check](https://github.com/PerryLink/dsh-eia-guide-check)** |  |
| **[dsh-emergency-plan](https://github.com/PerryLink/dsh-emergency-plan)** |  |
| **[dsh-essay-rubric-check](https://github.com/PerryLink/dsh-essay-rubric-check)** |  |
| **[dsh-evidence-check](https://github.com/PerryLink/dsh-evidence-check)** |  |
| **[dsh-export-ctl-check](https://github.com/PerryLink/dsh-export-ctl-check)** |  |
| **[dsh-fast](https://github.com/PerryLink/dsh-fast)** |  |
| **[dsh-fmea-table-check](https://github.com/PerryLink/dsh-fmea-table-check)** |  |
| **[dsh-forecast-penalty](https://github.com/PerryLink/dsh-forecast-penalty)** |  |
| **[dsh-fund-research](https://github.com/PerryLink/dsh-fund-research)** |  |
| **[dsh-github-bot](https://github.com/PerryLink/dsh-github-bot)** |  |
| **[dsh-gongwen-flow-check](https://github.com/PerryLink/dsh-gongwen-flow-check)** |  |
| **[dsh-gongwen-word-check](https://github.com/PerryLink/dsh-gongwen-word-check)** |  |
| **[dsh-guard-plan-qc](https://github.com/PerryLink/dsh-guard-plan-qc)** |  |
| **[dsh-hazchem-check](https://github.com/PerryLink/dsh-hazchem-check)** |  |
| **[dsh-hazplan-check](https://github.com/PerryLink/dsh-hazplan-check)** |  |
| **[dsh-hidden-risk-map](https://github.com/PerryLink/dsh-hidden-risk-map)** |  |
| **[dsh-hs-classify](https://github.com/PerryLink/dsh-hs-classify)** |  |
| **[dsh-icd-rule-check](https://github.com/PerryLink/dsh-icd-rule-check)** |  |
| **[dsh-industry-research](https://github.com/PerryLink/dsh-industry-research)** |  |
| **[dsh-lawcite-adapter](https://github.com/PerryLink/dsh-lawcite-adapter)** |  |
| **[dsh-laya](https://github.com/PerryLink/dsh-laya)** |  |
| **[dsh-lc-doc-check](https://github.com/PerryLink/dsh-lc-doc-check)** |  |
| **[dsh-learning-gap-check](https://github.com/PerryLink/dsh-learning-gap-check)** |  |
| **[dsh-library](https://github.com/PerryLink/dsh-library)** |  |
| **[dsh-local-ai](https://github.com/PerryLink/dsh-local-ai)** |  |
| **[dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)** |  |
| **[dsh-mask](https://github.com/PerryLink/dsh-mask)** |  |
| **[dsh-mcp-panel](https://github.com/PerryLink/dsh-mcp-panel)** |  |
| **[dsh-medrec-qc](https://github.com/PerryLink/dsh-medrec-qc)** |  |
| **[dsh-memento](https://github.com/PerryLink/dsh-memento)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-nsfc-form-check](https://github.com/PerryLink/dsh-nsfc-form-check)** |  |
| **[dsh-nurse-record-check](https://github.com/PerryLink/dsh-nurse-record-check)** |  |
| **[dsh-observe](https://github.com/PerryLink/dsh-observe)** |  |
| **[dsh-origin-rvc-check](https://github.com/PerryLink/dsh-origin-rvc-check)** |  |
| **[dsh-ota-review-check](https://github.com/PerryLink/dsh-ota-review-check)** |  |
| **[dsh-output-styles](https://github.com/PerryLink/dsh-output-styles)** |  |
| **[dsh-paper-doc-adapter](https://github.com/PerryLink/dsh-paper-doc-adapter)** |  |
| **[dsh-param-repair](https://github.com/PerryLink/dsh-param-repair)** |  |
| **[dsh-permission-rules](https://github.com/PerryLink/dsh-permission-rules)** |  |
| **[dsh-permit-report-check](https://github.com/PerryLink/dsh-permit-report-check)** |  |
| **[dsh-phocinae](https://github.com/PerryLink/dsh-phocinae)** |  |
| **[dsh-phone-inbox](https://github.com/PerryLink/dsh-phone-inbox)** |  |
| **[dsh-pipeline-check](https://github.com/PerryLink/dsh-pipeline-check)** |  |
| **[dsh-pleading-draft](https://github.com/PerryLink/dsh-pleading-draft)** |  |
| **[dsh-policy-brief-draft](https://github.com/PerryLink/dsh-policy-brief-draft)** |  |
| **[dsh-power-loss-split](https://github.com/PerryLink/dsh-power-loss-split)** |  |
| **[dsh-power-ticket-check](https://github.com/PerryLink/dsh-power-ticket-check)** |  |
| **[dsh-ppap-check](https://github.com/PerryLink/dsh-ppap-check)** |  |
| **[dsh-primer](https://github.com/PerryLink/dsh-primer)** |  |
| **[dsh-protest-deadline](https://github.com/PerryLink/dsh-protest-deadline)** |  |
| **[dsh-railway-window](https://github.com/PerryLink/dsh-railway-window)** |  |
| **[dsh-reach](https://github.com/PerryLink/dsh-reach)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-repair-order-qc](https://github.com/PerryLink/dsh-repair-order-qc)** |  |
| **[dsh-research-report](https://github.com/PerryLink/dsh-research-report)** |  |
| **[dsh-review-reply-check](https://github.com/PerryLink/dsh-review-reply-check)** |  |
| **[dsh-rulefile-check](https://github.com/PerryLink/dsh-rulefile-check)** |  |
| **[dsh-safety-brief-check](https://github.com/PerryLink/dsh-safety-brief-check)** |  |
| **[dsh-scaffold](https://github.com/PerryLink/dsh-scaffold)** |  |
| **[dsh-score](https://github.com/PerryLink/dsh-score)** | 🧊 已冻结 — 见仓库 README |
| **[dsh-security-pack](https://github.com/PerryLink/dsh-security-pack)** |  |
| **[dsh-session-pin](https://github.com/PerryLink/dsh-session-pin)** | 🚫 已退役 — 见仓库 README |
| **[dsh-session-sync](https://github.com/PerryLink/dsh-session-sync)** |  |
| **[dsh-site-log-check](https://github.com/PerryLink/dsh-site-log-check)** |  |
| **[dsh-soe-decision-check](https://github.com/PerryLink/dsh-soe-decision-check)** |  |
| **[dsh-soilwater-check](https://github.com/PerryLink/dsh-soilwater-check)** |  |
| **[dsh-sop-sync-check](https://github.com/PerryLink/dsh-sop-sync-check)** |  |
| **[dsh-spc-gbt-adapter](https://github.com/PerryLink/dsh-spc-gbt-adapter)** |  |
| **[dsh-talk](https://github.com/PerryLink/dsh-talk)** |  |
| **[dsh-team-rooms](https://github.com/PerryLink/dsh-team-rooms)** | 🚫 已退役 — 见仓库 README |
| **[dsh-tender-extract](https://github.com/PerryLink/dsh-tender-extract)** |  |
| **[dsh-tender-matrix](https://github.com/PerryLink/dsh-tender-matrix)** |  |
| **[dsh-test-drive](https://github.com/PerryLink/dsh-test-drive)** |  |
| **[dsh-warranty-calc](https://github.com/PerryLink/dsh-warranty-calc)** |  |

</details>

## License

[LICENSE](LICENSE)（Apache License 2.0）© 2026 dsh-fund-research contributors

<p align="center"><sub>Apache-2.0 · 社区插件，与 DeepSeek 无关。</sub></p>
