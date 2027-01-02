# dsh-fund-research

**6桁の中国公募ファンドコードを入力するだけで、すべての数値がソーススナップショットまで追跡可能で欠損も明示された封印済みリサーチレポートを生成します。**
*Chinese public mutual fund research plugin for DeepSeek Harness: fund search, deterministic metrics, sealed Markdown reports with traceable numbers, aligned comparison, and weighted portfolio analysis.*

DSH `>=0.4.0-rc.1 <0.5.0-0`（検証済み `v0.4.0-rc.1`） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · コミュニティプラグイン（DeepSeek公式ではありません）

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

> **コンプライアンスおよび研究範囲の注記：** 本プラグインは公開データに対する決定論的な指標計算と調査整理のみを行い、**投資助言、リターン予測、売買執行は一切提供しません**。

```sh
dsh plugin --profile web add dsh-fund-research
```

![dsh-fund-research の Web UI ツール結果カード（fund_research 実行結果と verified 43 / mismatch 0 の追跡集計）](docs/assets/dsh-fund-research-tool-card-2026-12-13.png)

## 概要

`dsh-fund-research` は DeepSeek Harness 向けの中国公募投資信託リサーチプラグインです。公開エンドポイントから丁寧にデータを収集し、リターン、ボラティリティ、最大ドローダウン、シャープレシオ、保有集中度、スタイル分類を純粋関数で決定論的に計算します。封印前に `snapshot.json` と照合して全主要数値を検証し、SHA-256 マニフェストと数値トレーサビリティ付録を含むバージョン付き Markdown レポートを出力します。上流データ取得に失敗した場合は数値を捏造せず、明示的なデータ欠損として宣言します。

## クイックスタート

```sh
# 1. インストール（いずれかを選択し、プロファイルを再起動）
dsh plugin --profile web add dsh-fund-research
# git チャネル: dsh plugin --profile web add github:PerryLink/dsh-fund-research
# ローカル tarball: dsh plugin --profile web add ./dsh-fund-research-<version>.tgz
```

デフォルト設定のままエージェントに依頼できます。

```text
> Run fund_research for fund 161725
```

封印ディレクトリ構成：

```text
fund-reports/161725/20260819-153012/
├── snapshot.json            # 抽出生データ + 決定論的指標 + ソース別 sha256
├── sources-discovery.json   # エンドポイント一覧 + カバレッジ + 欠損
├── report.md                # SVG チャートと数値トレーサビリティ付録付きレポート
└── manifest.json            # スナップショット/レポートハッシュ、パラメータ、検証エンジン、欠損
```

### 権限・通信・コスト概要

| 項目 | 内容 |
|---|---|
| **ローカル権限** | `fs:read`, `fs:write`, `session:read`, `storage:write`, `network:outbound`, `native-code:none`（`reportRoot` と `dsh_fund_research` ドメインのみ読み書き） |
| **モデルとコンテキスト** | 指標計算・SVG生成・数値照合はすべてコード実行（LLM 暗算ゼロ）；`promptSection` は既定でオフ |
| **外部通信とコスト** | `Free`（APIキー不要の公開エンドポイント、既定 1000ms 間隔 + 12時間キャッシュ、`offline: true` で完全オフライン） |
| **アンインストール** | `dsh plugin --profile web remove dsh-fund-research` |

## 主な機能

- **追跡可能な封印レポート（`fund_research`）**：単一 `code` および複数ファンド `codes` に対応。概要、パフォーマンス、保有銘柄、スタイル、運用者、ベンチマーク、リスク・欠損宣言、免責事項、SVG チャート、数値トレーサビリティ付録を出力し、`asOfDate`、`resume`、`includeComparison`、`includeWalkForward` をサポート。
- **クロスファンド・ワークベンチ**：`fund_search`（名称・ピンイン・コード検索）、`fund_snapshot`（軽量スナップショットカード）、`fund_compare`（2–8 ファンドの共通基準日比較と上位10共通保有銘柄）、`fund_portfolio`（1–8 ファンドの定数ウェイト組合せ NAV と加重上位10エクスポージャー）。
- **決定論的検証と読み取り専用レビュー**：`dsh-data-quality` を優先連携し、未導入時は `builtin-fallback` へフォールバック。
- **Web カード・サービス・コマンド**：`client.js` による 5 つのツール結果カード、Plugins 画面の即時設定切替（`promptSection` / `offline` / `styleQuotes`）、右サイドバーのレポート索引、`ctx.fundResearch` と `/fund-research`。

## 動作の仕組み

![dsh-fund-research 4段階パイプライン構成図](docs/assets/dsh-fund-research-flow-v5-light.svg)

収集 → スナップショット → 計算 → 検証・封印の 4 段階パイプラインで生データと計算結果・検証結果を分離します。毎回の実行は不変のバージョンディレクトリに保存され、既存レポートを上書きしません。

## コマンド・ツール・UI

| サーフェス | 主な引数 | 説明 |
|---|---|---|
| `fund_research` | `code` / `codes`, `sections?`, `offline?`, `asOfDate?`, `resume?`, `includeComparison?`, `includeWalkForward?`, `background?` | 数値トレーサビリティ付録付きの封印レポートを作成 |
| `fund_snapshot` | `code`, `offline?`, `asOfDate?` | 軽量スナップショットカードを封印出力 |
| `fund_search` | `query`, `limit?` (1–20) | 名称・ピンイン・コードで公募ファンドを検索 |
| `fund_compare` | `codes` (2–8), `window?` (`1y`/`3y`/`all`), `offline?`, `asOfDate?`, `background?` | 共通基準日での横並び比較と共通保有集計 |
| `fund_portfolio` | `holdings` (`[{ code, weight }]`), `window?`, `offline?`, `asOfDate?`, `background?` | 固定ウェイトのポートフォリオ NAV と加重保有分析 |
| `/fund-research` | `list \| latest \| headline` | 現在セッションの封印レポートを素早く参照 |

## 設定

主要な 7 キーを下表に示します。全 **15 キー**の詳細は [docs/configuration.md](docs/configuration.md) を参照してください。

| キー | 既定値 | 説明 |
|---|---|---|
| `enabled` | `true` | プラグイン全体の有効化スイッチ |
| `promptSection` | `false` | system prompt にファンドリサーチ説明を注入するか（既定オフ） |
| `offline` | `false` | 外部通信を一切行わずローカルスナップショットのみ参照 |
| `reportRoot` | `fund-reports` | 封印レポート出力ルートディレクトリ |
| `cacheTtlHours` | `12` | ストレージドメインのスナップショット再利用時間（時間） |
| `requestIntervalMs` | `1000` | 外部リクエスト間の最小待機間隔（ミリ秒） |
| `riskFreeRate` | `0.02` | シャープレシオ算出用の年率無リスク金利 |

## セキュリティ境界・権限・既知の制限

- **適用範囲**：公開ファンド情報の収集、決定論的指標算出、複数ファンド比較、監査可能なレポート封印。
- **非対象（Non-goals）**：投資助言・売買シグナル・取引執行、手数料/税制/スリッページのモデル化、リモート JavaScript の実行は行いません。
- **ローカル信頼境界**：6 桁のファンドコードを検証したうえで公開エンドポイントへアクセスし、`reportRoot` 配下のみに保存します。詳細は [PRIVACY.md](PRIVACY.md) および [SECURITY.md](SECURITY.md) を参照してください。
- **既知の制限**：上流 HTML/JS 構造変更時は明示的なデータ欠損へ降格します。保有銘柄は四半期開示データであり、`asOfDate` は基準価額時系列のみを切り詰めます。

## 互換性

| 項目 | 対応状況 |
|---|---|
| **ホスト** | DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`（詳細は [docs/compatibility.md](docs/compatibility.md)） |
| **Node.js** | `^24.22.3 \|\| >=26.13.1` |
| **プラットフォーム** | Windows / macOS / Linux |
| **データソース** | 天天基金 / 東方財富 公開エンドポイント（キー不要・ログイン不要） |

## 拡張と応用

- **同梱メソッド Skill**：`fund-research` skill により指標定義・欠損表記・免責表現を統一します。
- **バックグラウンドジョブと Cordis イベント**：`background: true` 実行および `fund-research/snapshot`・`fund-research/report` イベント発行に対応します。

## FAQ

1. **レポートやスナップショットはどこに保存されますか？過去分は上書きされますか？**
   `<reportRoot>/<code>/<YYYYMMDD-HHmmss>/` に都度保存され、過去バージョンは上書きされません。
2. **上流データソースが失敗した場合、数値が補完・創作されますか？**
   いいえ。`SourceParseError` として検知し、対象セクションに明示的なデータ欠損を記載します。
3. **他プラグインのツール名やルートと競合しますか？**
   いいえ。5 ツールすべて `fund_` プレフィックスを持ち、`webServer` ルートや waterfall フックは使用しません。
4. **実行負荷は重いですか？**
   計算はローカル純粋関数のみで完結し、12 時間キャッシュと `offline: true` により通信負荷も抑えられます。

## エコシステムと相互運用

- 全プラグイン一覧は [docs/family.md](docs/family.md) を参照してください。
- 詳細設定と互換性は [docs/configuration.md](docs/configuration.md)・[docs/compatibility.md](docs/compatibility.md) を参照してください。

## 開発とライセンス

```sh
pnpm install
pnpm run typecheck && pnpm run typecheck:ci && pnpm run typecheck:checkout
pnpm test && pnpm run build && pnpm run verify:self-contained && pnpm run verify:artifacts
node scripts/check-readme-sync.mjs && pnpm pack
```

[CONTRIBUTING.md](CONTRIBUTING.md)・[SECURITY.md](SECURITY.md)・[PRIVACY.md](PRIVACY.md)・[CHANGELOG.md](CHANGELOG.md) を参照してください。ライセンスは [Apache-2.0](LICENSE) です。
