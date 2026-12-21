/**
 * Compact, deterministic headline of one fund snapshot. The headline is the
 * bounded structured form of the snapshot returned to programmatic callers
 * (PTC / host services) and to the browser card; the full evidence remains the
 * sealed `snapshot.json` and `report.md`.
 * @module dsh-fund-research/headline
 */
/** Sample at most `max` evenly spaced NAV points, preserving both ends. */
function sampleNav(points, max = 48) {
    if (points.length <= max)
        return points.map(point => ({ t: point.t, nav: point.nav }));
    const sampled = [];
    const step = (points.length - 1) / (max - 1);
    for (let index = 0; index < max; index++) {
        const point = points[Math.round(index * step)];
        if (point !== undefined)
            sampled.push({ t: point.t, nav: point.nav });
    }
    return sampled;
}
/** Project a snapshot into its bounded structured headline. */
export function headlineOf(snapshot) {
    const lastScale = snapshot.raw.scaleHistory.values.at(-1) ?? null;
    const allocationDates = snapshot.raw.assetAllocation.dates;
    const lastAllocation = allocationDates.length - 1;
    const latestAllocationDate = lastAllocation >= 0 ? allocationDates[lastAllocation] : undefined;
    const latestAllocation = latestAllocationDate === undefined
        ? null
        : {
            date: latestAllocationDate,
            stockPct: snapshot.raw.assetAllocation.stockPct[lastAllocation] ?? 0,
            bondPct: snapshot.raw.assetAllocation.bondPct[lastAllocation] ?? 0,
            cashPct: snapshot.raw.assetAllocation.cashPct[lastAllocation] ?? 0,
        };
    const metrics = snapshot.computed;
    const holdings = metrics.holdings === null || snapshot.raw.holdings === null
        ? null
        : {
            top3Pct: metrics.holdings.top3Pct,
            top10Pct: metrics.holdings.top10Pct,
            hhi: metrics.holdings.hhi,
            top: snapshot.raw.holdings.rows.map(row => ({ code: row.code, name: row.name, navPct: row.navPct })),
        };
    const style = metrics.style === null
        ? null
        : {
            sizeDistribution: Object.entries(metrics.style.sizeDistribution)
                .map(([label, pct]) => ({ label, pct }))
                .sort((a, b) => b.pct - a.pct),
            valueDistribution: Object.entries(metrics.style.valueDistribution)
                .map(([label, pct]) => ({ label, pct }))
                .sort((a, b) => b.pct - a.pct),
            coverage: metrics.style.coverage,
        };
    return {
        code: snapshot.code,
        name: snapshot.name,
        asOfDate: snapshot.asOf ?? null,
        latestNav: metrics.performance.latestNav,
        latestDate: metrics.performance.latestDate,
        windows: metrics.performance.windows.map(window => ({
            label: window.label,
            periodReturnPct: window.periodReturnPct,
            annualizedReturnPct: window.annualizedReturnPct,
            volatilityPct: window.volatilityPct,
            maxDrawdownPct: window.maxDrawdownPct,
            sharpe: window.sharpe,
        })),
        holdings,
        style,
        manager: {
            name: snapshot.raw.manager.name,
            tenureStart: metrics.manager.tenureStart,
            tenureReturnPct: metrics.manager.tenureReturnPct,
            managedFundCount: metrics.manager.managedFundCount,
            beatPeerCount: metrics.manager.beatPeerCount,
        },
        benchmark: metrics.benchmark.rows.map(row => ({
            label: row.label,
            valuePct: row.valuePct,
            fundPct: row.fundPct,
            excessPct: row.excessPct,
        })),
        latestScaleYi: lastScale,
        assetAllocation: latestAllocation,
        sparkline: sampleNav(snapshot.raw.navTrend),
    };
}
//# sourceMappingURL=headline.js.map