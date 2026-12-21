/**
 * Deterministic SVG charts for the sealed Markdown report. The files are
 * written under `charts/` next to `report.md`; DSH's file preview resolves
 * their relative paths. Values come only from the sealed snapshot.
 * @module dsh-fund-research/charts
 */
import type { FundSnapshot } from './model.js';
/** One generated chart file. */
export interface ChartArtifact {
    /** Path relative to the report version directory. */
    file: string;
    sha256: string;
    svg: string;
}
/**
 * Build the deterministic chart set for one snapshot. Missing source sections
 * produce explicitly labelled placeholder SVGs rather than invented data.
 * @param snapshot - the sealed fund snapshot.
 * @returns chart files with hashes.
 */
export declare function buildCharts(snapshot: FundSnapshot): ChartArtifact[];
//# sourceMappingURL=charts.d.ts.map