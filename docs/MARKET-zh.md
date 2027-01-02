# 基金研究（`dsh-fund-research`）

**输入六位中国公募基金代码，获得一份每个数字都可回溯至源快照、缺口显式声明的封存研究报告。**

## 解决什么问题

- **指标口径不统一、模型心算易出错**：收益、年化波动、最大回撤、Sharpe、持仓集中度与风格分档全部由纯函数确定性计算，零模型心算。
- **数字出处难核对**：封存前对照 `snapshot.json` 逐数字复算，输出带 SHA-256 清单与「数字回溯表附录」的版本化报告目录，绝不覆盖历史记录。
- **上游缺口被静默填补**：当公开端点失败或字段缺失时，对应章节显式渲染「数据缺口」，不编造任何数值。

## 核心工具与界面

- `fund_research`：单基金或隔离多基金研究报告封存，内置净值/回撤/规模/资产配置/前十大重仓 SVG 图表，支持 `asOfDate`、`resume`、`includeComparison`、`includeWalkForward`、`background`。
- `fund_snapshot`：轻量基金快照卡（净值、收益、规模、经理、前三大重仓）。
- `fund_search`：按名称、拼音或代码检索中国公募基金。
- `fund_compare`：2–8 只基金共同截止日对齐比较与前十大共同重仓聚合。
- `fund_portfolio`：1–8 只基金给定权重组合净值与加权前十大持仓暴露分析。
- `/fund-research` 与 Web 卡片：右侧栏「基金报告索引」、5 个工具结果卡片及 Plugins 页实时 volatile 设置开关（`promptSection` / `offline` / `styleQuotes`）。

## 快速安装

```sh
dsh plugin --profile web add dsh-fund-research
```

安装后重启 profile，对 agent 说：

> 用 fund_research 出一份 161725 的研究报告，输出可回溯指标与数据缺口声明。

## 权限、安全边界与已知限制

- **合规与研究边界**：仅面向公开披露数据进行确定性指标计算与研究整理，**不提供投资建议、业绩预测或交易下单**。
- **本地权限与外联**：仅读写 `reportRoot` 与 `dsh_fund_research` 存储域；免 key 礼貌采集天天基金/东方财富公开端点（默认 1000ms 间隔 + 12h 缓存），`offline: true` 下零外联；绝不执行远程 JavaScript。
- **已知限制**：持仓为季度披露数据存在滞后；风格归因采用固定规模与 PE 分档估算口径；`asOfDate` 仅截断净值序列，持仓/规模/经理为采集日快照并在报告中显式声明。
