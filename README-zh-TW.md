# dsh-fund-research

**輸入六位中國公募基金代碼，取得一份每個數字皆可回溯、缺口明確聲明的封存研究報告。**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0`（已驗證 `v0.4.0-rc.1`） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 社群外掛，與 DeepSeek 官方無關

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **合規與研究邊界聲明：** 本外掛僅針對公開揭露資料進行確定性指標計算與研究整理，**不提供任何投資建議、績效預測或交易下單功能**；所有輸出僅供研究參考。

```sh
dsh plugin --profile web add dsh-fund-research
```

![dsh-fund-research 真實工具結果卡片：DeepSeek Harness Web UI 中 fund_research 展開後的參數與封存報告回溯結果（verified 43 / mismatch 0）](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## 簡介

`dsh-fund-research` 是面向 DeepSeek Harness 的中國公募基金研究外掛：從天天基金與東方財富公開端點禮貌採集資料，所有報酬率、波動度、最大回撤、Sharpe、持倉集中度與風格指標皆由純函式確定性計算；封存前對照 `snapshot.json` 逐數字核查，產生附 SHA-256 清單與「數字回溯表附錄」的版本化 Markdown 報告。當上游來源失敗或欄位缺失時，對應章節明確顯示「資料缺口」，絕不編造數字。

## 快速上手

```sh
# 1. 安裝（三選一；安裝後重啟 profile 生效）
dsh plugin --profile web add dsh-fund-research
# 或 git 通道：dsh plugin --profile web add github:PerryLink/dsh-fund-research
# 或本機 tarball：dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

預設設定即可執行，安裝後直接向 agent 下達指令：

```text
> 用 fund_research 出一份 161725 的研究報告
```

封存目錄結構：

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # 原始擷取資料 + 確定性計算 + 逐源 sha256
├── sources-discovery.json   # 端點清單 + 覆蓋率 + 缺口
├── report.md                # 附 SVG 圖表與數字回溯表附錄之研究報告
└── manifest.json            # 快照/報告雜湊、參數、核查引擎、缺口
```

### 權限、外聯與成本速覽

| 項目 | 說明 |
|---|---|
| **本機權限** | `fs:read`、`fs:write`、`session:read`、`storage:write`、`network:outbound`、`native-code:none`；僅讀寫 `reportRoot` 與 `dsh_fund_research` 儲存域 |
| **模型與上下文** | 指標計算、SVG 圖表與數字回溯皆為確定性程式碼（零模型心算）；`promptSection` 預設關閉 |
| **外部呼叫與費用** | `Free`（免金鑰、免登入採集公開端點，預設 1000ms 間隔 + 12h 快取；`offline: true` 零外聯） |
| **解除安裝** | `dsh plugin --profile web remove dsh-fund-research` |

## 核心能力

- **全鏈路可回溯研究報告（`fund_research`）**：支援單基金 `code` 與多基金隔離 `codes` 扇出，產出概覽、績效拆解、持倉穿透、風格歸因、經理畫像、基準對比、風險與缺口聲明、免責聲明、SVG 圖表及數字回溯表附錄，支援 `asOfDate`、`resume`、`includeComparison`、`includeWalkForward`。
- **跨基金工作台**：`fund_search`（名稱/拼音/代碼檢索）、`fund_snapshot`（輕量快照卡）、`fund_compare`（2–8 檔基金共同截止日對齊比較與前十大共同重倉）、`fund_portfolio`（1–8 檔基金常數權重組合淨值與加權前十大暴露）。
- **確定性核查與唯讀覆核**：優先橋接 `dsh-data-quality`，缺失時降級至 `builtin-fallback`；封存後可派生 `fund-review` 唯讀覆核任務。
- **Web 介面與服務**：可選 `client.js` 提供 5 張工具結果卡片、Plugins 頁即時 volatile 設定開關（`promptSection` / `offline` / `styleQuotes`）與右側欄報告索引；提供唯讀 `ctx.fundResearch` 與 `/fund-research` 指令。

## 工作原理

![dsh-fund-research 四階段管線結構圖](docs/assets/dsh-fund-research-flow-v5-light.svg)

四段式管線（採集 → 快照 → 計算 → 核查封存）嚴格將原始載荷、確定性計算結果與核查結論解耦：每次封存寫入獨立版本目錄且不覆蓋歷史；`.tracking.jsonl` 追加歷史紀錄，`.run-state.json` 支援斷點續跑；`offline: true` 完全復用本機快照零外呼。

## 指令、工具與介面

### 工具與指令清單

| 表面 | 核心參數 | 說明 |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | 產生並封存附數字回溯表附錄的完整研究報告 |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | 輸出並封存輕量基金快照卡 |
| `fund_search` | `query`, `limit?` (1–20) | 依名稱、拼音或代碼檢索公募基金候選 |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | 共同截止日對齊比較與前十大共同重倉聚合 |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | 常數權重組合淨值與加權前十大持倉暴露分析 |
| `/fund-research` | `list \| latest \| headline` | 快速檢視本工作階段封存報告與摘要 |

## 設定

以下為最常用的 7 項設定鍵（`promptSection`、`offline`、`styleQuotes` 支援於 Plugins 頁即時修改無須重載），完整 **15 個設定鍵**見 [docs/configuration.md](docs/configuration.md)。

| 鍵 | 預設值 | 含義 |
|---|---|---|
| `enabled` | `true` | 總開關；`false` 時不掛載任何元件 |
| `promptSection` | `false` | 是否向部署級 system prompt 注入基金研究角色說明 |
| `offline` | `false` | 永不發送網路請求，僅讀取本機快照層 |
| `reportRoot` | `fund-reports` | 報告樹根目錄 |
| `cacheTtlHours` | `12` | 儲存域快照重用視窗（小時） |
| `requestIntervalMs` | `1000` | 出站請求最小間隔（毫秒） |
| `riskFreeRate` | `0.02` | Sharpe 比率使用的年化無風險利率 |

## 安全邊界、權限與已知限制

- **適用範圍**：中國公募基金公開資料收集、確定性績效/持倉指標計算、多基金對齊比較與可稽核研究報告封存。
- **不適用邊界**：不提供投資建議、買賣訊號或交易介面；不建模申贖費/稅費/滑價或盤中即時估值；絕不執行遠端 JavaScript。
- **本機信任邊界**：僅驗證六位數字基金代碼後存取公開端點並落盤於 `reportRoot`。詳見 [PRIVACY.md](PRIVACY.md) 與 [SECURITY.md](SECURITY.md)。
- **已知限制**：上游頁面結構異動時降級為明確「資料缺口」；持倉為季度揭露具滯後性；`asOfDate` 僅截斷淨值序列。

## 相容性

| 維度 | 說明 |
|---|---|
| **宿主版本** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（詳見 [docs/compatibility.md](docs/compatibility.md)） |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **執行平台** | Windows / macOS / Linux |
| **資料來源** | 天天基金 / 東方財富公開端點（免金鑰、免登入） |

## 擴充與進階

- **內建方法論 Skill**：隨包附帶 `fund-research` skill，統一約束指標口徑、缺口呈現與合規表述。
- **背景任務與稽核事件**：`fund_research`、`fund_compare`、`fund_portfolio` 均支援 `background: true`；封存會發出 `fund-research/snapshot` 與 `fund-research/report` 事件。

## FAQ

1. **報告與快照儲存在哪裡？會覆蓋舊版本嗎？**
   每次封存寫入獨立版本目錄 `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/`，絕不覆蓋既有版本。
2. **資料來源異常時會靜默編造數字嗎？**
   不會。解析器會拋出 `SourceParseError` 並在對應章節呈現明確「資料缺口」。
3. **會與其他外掛的工具名或路由衝突嗎？**
   不會。5 個工具皆以 `fund_` 為前綴，無 waterfall 監聽器與 `webServer` 路由。
4. **單次研究開銷大嗎？**
   純函式本機計算零模型心算；12 小時內重用快照，`offline: true` 零外聯。

## 生態與互操作

- 完整 PerryLink 外掛目錄見 [docs/family.md](docs/family.md)。
- 設定與相容性細節見 [docs/configuration.md](docs/configuration.md) 與 [docs/compatibility.md](docs/compatibility.md)。

## 開發與授權

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

參見 [CONTRIBUTING.md](CONTRIBUTING.md)、[SECURITY.md](SECURITY.md)、[PRIVACY.md](PRIVACY.md) 與 [CHANGELOG.md](CHANGELOG.md)。基於 [Apache-2.0](LICENSE) 授權開源。
