# dsh-fund-research 完整配置参考

所有键均可选（下表为默认值），非法值在加载期响亮失败。`promptSection`、`offline`、`styleQuotes` 为 volatile 字段，可在 Plugins 页的 `dsh-fund-research` 行配置中即时修改，无需重载 profile；其余字段在 `cordis.patch.yml` 修改后需重载。

## 全部 15 个配置键

| 键 | 默认值 | 含义 |
|---|---|---|
| `enabled` | `true` | 总开关；`false` 时什么都不挂载 |
| `promptSection` | `false` | 将简短基金研究角色说明注册到部署级 system prompt（默认关闭） |
| `eastmoneyBaseUrl` | `https://fund.eastmoney.com` | 天天基金 pingzhongdata 主机 |
| `f10BaseUrl` | `https://fundf10.eastmoney.com` | 天天基金 F10 主机（持仓 + 经理页） |
| `searchBaseUrl` | `https://fundsuggest.eastmoney.com` | 东方财富基金搜索建议主机（供 `fund_search` 使用） |
| `quoteBaseUrl` | `https://push2.eastmoney.com` | 东方财富行情主机（个股估值快照） |
| `quoteFallbackBaseUrl` | `https://push2delay.eastmoney.com` | 主行情主机失败时逐股重试的延时兜底主机；设为 `''` 关闭 |
| `requestIntervalMs` | `1000` | 出站请求最小间隔（礼貌采集） |
| `timeoutMs` | `15000` | 单请求超时（ms） |
| `retries` | `2` | 单请求重试次数（指数退避） |
| `cacheTtlHours` | `12` | 存储域快照复用窗口（小时） |
| `riskFreeRate` | `0.02` | Sharpe 比率使用的年无风险利率 |
| `offline` | `false` | 永不发网络请求，只读本地快照层 |
| `reportRoot` | `fund-reports` | 报告树根目录（工作区相对或绝对路径） |
| `styleQuotes` | `true` | 为风格归因抓取个股估值快照 |

## Profile Patch 覆盖示例

```yaml
- insert:
    - id: dsh-fund-research
      name: dsh-fund-research
      config:
        reportRoot: research/funds
        requestIntervalMs: 1500
        offline: false
```
