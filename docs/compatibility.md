# Compatibility

Declared compatibility for this plugin, quoted verbatim from `package.json`.
This file keeps no separate version matrix of its own.

## Host (`@deepseek-ai/dsh`) and Node

- `engines.dsh`: `>=0.2.2-0 <0.4.0-0`
- `engines.node`: `^24.22.3 || >=26.13.1`
- `peerDependencies` for DSH packages (grouped by identical range):
  - `>=0.1.2-rc.1 <0.2.0 || >=0.1.5-alpha.1 <0.2.0 || >=0.1.6-0 <0.2.0 || >=0.1.7-0 <0.2.0 || >=0.2.0-0 <0.4.0-0 || >=0.2.1-0 <0.4.0-0 || >=0.2.2-0 <0.4.0-0 || >=0.2.3-0 <0.4.0-0 || >=0.3.0-0 <0.4.0-0` — `@deepseek-ai/dsh-session`, `@deepseek-ai/dsh-skill-filesystem`, `@deepseek-ai/dsh-storage`, `@deepseek-ai/dsh-storage-domain`, `@deepseek-ai/dsh-storage-json`, `@deepseek-ai/dsh-tools`
- Other peers (not DSH releases): `@deepseek-ai/cordis` `^4.0.5 || ~4.2.0-alpha.3`, `@deepseek-ai/schemastery` `^3.18.5-alpha.1 || ~3.20.0-alpha.3`

## Client / host shape

- `dsh.client`: present (`platform: web`; injects `locale`, `ui-plugin-manager`, `ui-sidebar-right`, `ui-slots`, `ui-tool`); `./client` export points at the plain-JS `client.js`.
- `client.js` registers locale-aware `tool.call.toolview` cards for `fund_research`, `fund_snapshot`, `fund_search`, `fund_compare`, and `fund_portfolio`; it is shipped as-is, not built into `lib/`.
- `client.js` also registers the `plugins.row.config` settings page (`dsh-fund-research#dsh-fund-research`) and the `sidebar.right.pane.tab` report index (`dsh-fund-research/reports`) when the host exposes those slots. Its client-manifest inject list orders `ui-plugin-manager` and `ui-sidebar-right` alongside locale/ui-slots/ui-tool.
- Host-side surfaces: five tools with `fund-report` / `fund-compare` / `fund-portfolio` background jobs, the read-only `ctx.fundResearch` service, `/fund-research list|latest|headline` when `commands` is present, the `fundResearch` session projection when `sessionProjections` is present, and typed Cordis events `fund-research/snapshot` / `fund-research/report`.
- Live settings: `promptSection`, `offline`, and `styleQuotes` are volatile Config fields; the row settings page writes them through the host profile editor, and the plugin suppresses the generic settings form with `settings.configure({ auto: false })`.

## Upgrade policy

- Minor follows the host: this plugin minor tracks the DSH minor line it targets.
- Patch = fixes: patch releases fix bugs/docs and never change the declared host ranges.
- Widening or narrowing a host range ships as a plugin minor.

## Verification

- Last verified against DeepSeek Harness `0.3.0-rc.3` (2026-12-16); the compatibility workflow also covers `0.2.2-rc.5` and `0.2.3-alpha.4`.
- The 0.3.0-rc.3 development baseline uses Cordis `4.2.1`, Cordis loader/include `1.2.1`, and Schemastery `3.20.1`.
- `pnpm install`
- `pnpm run check` — aggregate gate, declared in `package.json`.
- `pnpm test` — `vitest run`

## Known limitations

- Local-trust filesystem/network boundary: the plugin uses Node `fs` and host fetch directly; it does not claim session-sandbox mediation or per-request approval.
- Compare/portfolio analysis is deterministic but bounded: aligned common-window metrics, published top-10 holdings, constant-weight portfolio with implicit interval rebalancing; no fees, taxes, slippage, or full look-through.
- Fresh-run version directories are claimed atomically and `.run-state.json` updates use a cooperative lock plus atomic rename; the lock is best-effort with a bounded timeout and stale reclamation.
- The settings page edits only volatile fields; other keys stay in `cordis.patch.yml`. The report index is a per-session projection of tool-result metadata, not a cross-session database, and requires the host's session-projection and right-sidebar surfaces.
- No CI matrix tests every release admitted by the declared ranges.
