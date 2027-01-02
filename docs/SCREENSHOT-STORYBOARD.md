# `dsh-fund-research` 截图分镜（Screenshot Storyboard）

> 既有实拍资产 `docs/assets/dsh-fund-research-tool-card-2026-12-13.png` 与流程图 `docs/assets/dsh-fund-research-flow-v5-light.svg` 保留不动；本分镜用于后续 1440×900 市场三图补拍或复拍核对。

## 图 1：主工具卡片与数字回溯核验（Hero）
- **目标画面**：DSH Web UI 会话页中调用 `fund_research({ code: "161725" })` 后展开的工具结果卡片。
- **必含信息**：版本目录路径、报告与 `manifest.json` 的 SHA-256 摘要、`verified / mismatch / not-found / unverifiable` 核查计数，以及「仅供研究参考，不构成投资建议」边界声明。
- **脱敏要求**：使用公开基金代码（如 `161725`），隐藏宿主机用户名与绝对盘符路径。

## 图 2：多基金对齐比较与组合暴露（Workbench）
- **目标画面**：调用 `fund_compare` 或 `fund_portfolio` 后的 Web 结果卡片，展示共同截止日对齐收益率、最大回撤对比及前十大共同重仓列表。
- **必含信息**：共同截止日期、窗口标识（`1y`/`3y`/`all`）与权重校验提示。

## 图 3：右侧栏报告索引与实时设置开关（Sidebar & Settings）
- **目标画面**：右侧栏「基金报告索引」或 Plugins 页中 `dsh-fund-research` 的实时 volatile 设置项（`promptSection`、`offline`、`styleQuotes`）。
- **必含信息**：`offline` 零外联开关与已封存报告版本列表。
