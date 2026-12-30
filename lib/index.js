import path, { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import z from "@deepseek-ai/schemastery";
import { createHash } from "node:crypto";
import z$1, { z as z$2 } from "zod";
import { defineDomain, domainTable } from "@deepseek-ai/dsh-storage-domain";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { appendFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { setTimeout as setTimeout$1 } from "node:timers/promises";
import { Service } from "@deepseek-ai/cordis";
// src/config.ts
/**
* Config schema and resolution for `dsh-fund-research`. Every tunable is a
* validated {@link Config} field changeable from cordis.yml — data-source base
* URLs, polite-collection pacing, retry budget, snapshot TTL, the risk-free
* rate, offline mode, and the report root — so no deployment-varying choice is
* hardcoded. The resolution step validates bounds so misconfiguration fails
* loud at mount.
* @module dsh-fund-research/config
*/
/** Schemastery schema: the loader validates and fills defaults before `apply`. */
const Config = z.object({
	enabled: z.boolean().default(true),
	promptSection: z.boolean().default(false).volatile(),
	eastmoneyBaseUrl: z.string().default("https://fund.eastmoney.com"),
	f10BaseUrl: z.string().default("https://fundf10.eastmoney.com"),
	quoteBaseUrl: z.string().default("https://push2.eastmoney.com"),
	searchBaseUrl: z.string().default("https://fundsuggest.eastmoney.com"),
	quoteFallbackBaseUrl: z.string().default("https://push2delay.eastmoney.com"),
	requestIntervalMs: z.number().default(1e3),
	timeoutMs: z.number().default(15e3),
	retries: z.number().default(2),
	cacheTtlHours: z.number().default(12),
	riskFreeRate: z.number().default(.02),
	offline: z.boolean().default(false).volatile(),
	reportRoot: z.string().default("fund-reports"),
	styleQuotes: z.boolean().default(true).volatile()
});
/** Resolve a possibly-live boolean into a getter that always reads the current value. */
function liveBoolean(field, fallback) {
	if (field === void 0) return () => fallback;
	if (typeof field === "boolean") return () => field;
	return () => field.get();
}
/** Throw unless `value` is a positive safe integer. */
function assertPositiveInt(name, value) {
	if (!Number.isSafeInteger(value) || value <= 0) throw new TypeError(`${name} must be a positive safe integer, got ${String(value)}`);
}
/** Throw unless `value` is a non-negative safe integer. */
function assertNonNegativeInt(name, value) {
	if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(`${name} must be a non-negative safe integer, got ${String(value)}`);
}
/** Throw unless `value` is a finite number in `[min, max]`. */
function assertFiniteRange(name, value, min, max) {
	if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new TypeError(`${name} must be a finite number in [${min}, ${max}], got ${String(value)}`);
}
/** Throw unless `value` is a non-empty http(s) URL without a trailing slash. */
function assertBaseUrl(name, value) {
	if (!/^https?:\/\/[^/\s]+(?:\/[^/\s]+)*$/u.test(value)) throw new TypeError(`${name} must be an http(s) base URL without a trailing slash, got ${JSON.stringify(value)}`);
}
/**
* Validate raw values and fill explicit defaults. Invalid bounds throw here —
* misconfiguration fails loud at mount even without the Schemastery loader.
* @param config - raw (possibly partial) plugin config.
* @returns the fully resolved config.
*/
function resolveConfig(config = {}) {
	const eastmoneyBaseUrl = config.eastmoneyBaseUrl ?? "https://fund.eastmoney.com";
	const f10BaseUrl = config.f10BaseUrl ?? "https://fundf10.eastmoney.com";
	const quoteBaseUrl = config.quoteBaseUrl ?? "https://push2.eastmoney.com";
	const searchBaseUrl = config.searchBaseUrl ?? "https://fundsuggest.eastmoney.com";
	const quoteFallbackBaseUrl = config.quoteFallbackBaseUrl ?? "https://push2delay.eastmoney.com";
	assertBaseUrl("eastmoneyBaseUrl", eastmoneyBaseUrl);
	assertBaseUrl("f10BaseUrl", f10BaseUrl);
	assertBaseUrl("quoteBaseUrl", quoteBaseUrl);
	assertBaseUrl("searchBaseUrl", searchBaseUrl);
	if (quoteFallbackBaseUrl !== "") assertBaseUrl("quoteFallbackBaseUrl", quoteFallbackBaseUrl);
	const requestIntervalMs = config.requestIntervalMs ?? 1e3;
	assertNonNegativeInt("requestIntervalMs", requestIntervalMs);
	const timeoutMs = config.timeoutMs ?? 15e3;
	assertPositiveInt("timeoutMs", timeoutMs);
	const retries = config.retries ?? 2;
	assertNonNegativeInt("retries", retries);
	const cacheTtlHours = config.cacheTtlHours ?? 12;
	assertPositiveInt("cacheTtlHours", cacheTtlHours);
	const riskFreeRate = config.riskFreeRate ?? .02;
	assertFiniteRange("riskFreeRate", riskFreeRate, 0, .2);
	const reportRoot = config.reportRoot ?? "fund-reports";
	if (typeof reportRoot !== "string" || reportRoot.trim() === "") throw new TypeError(`reportRoot must be a non-empty path, got ${JSON.stringify(reportRoot)}`);
	const promptSection = liveBoolean(config.promptSection, false);
	const offline = liveBoolean(config.offline, false);
	const styleQuotes = liveBoolean(config.styleQuotes, true);
	return {
		enabled: config.enabled ?? true,
		get promptSection() {
			return promptSection();
		},
		eastmoneyBaseUrl,
		f10BaseUrl,
		quoteBaseUrl,
		searchBaseUrl,
		quoteFallbackBaseUrl,
		requestIntervalMs,
		timeoutMs,
		retries,
		cacheTtlHours,
		riskFreeRate,
		get offline() {
			return offline();
		},
		reportRoot: reportRoot.trim(),
		get styleQuotes() {
			return styleQuotes();
		}
	};
}
// src/sources/eastmoney.ts
/**
* Tiantian Fund (Eastmoney) public data source: polite HTTP collection plus
* strict parsers for the `pingzhongdata` JS assignment block, the F10 holdings
* (`jjcc`) and manager (`jjjl`) pages, and the push2 per-stock quote endpoint.
* Parsers extract `var Data_*` assignments with a depth-aware scanner — remote
* code is never evaluated — and fail loud naming the source and the field when
* the upstream structure drifts.
* @module dsh-fund-research/sources/eastmoney
*/
/** Browser identity required by the Tiantian Fund endpoints. */
const COLLECTOR_HEADERS = {
	"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
	Referer: "https://fund.eastmoney.com/"
};
/** A fetch failure that names the URL and the attempt budget. */
var SourceFetchError = class extends Error {
	url;
	constructor(url, message) {
		super(`source fetch failed for ${url}: ${message}`);
		this.url = url;
		this.name = "SourceFetchError";
	}
};
/** A parser failure that names the source document and the missing/drifted field. */
var SourceParseError = class extends Error {
	source;
	field;
	constructor(source, field, message) {
		super(`${source}: field ${field}: ${message}`);
		this.source = source;
		this.field = field;
		this.name = "SourceParseError";
	}
};
/** SHA-256 (hex) of one text payload. */
function sha256Of(text) {
	return createHash("sha256").update(text, "utf8").digest("hex");
}
/**
* Rate-limited fetch with timeout and exponential-backoff retries. The pacing
* clock is module-level so every caller shares one polite schedule.
*/
var PoliteFetcher = class {
	policy;
	fetchImpl;
	nextSlotAt = 0;
	slotQueue = Promise.resolve();
	/** Reserve the next outbound slot, serializing concurrent callers. */
	reserveSlot() {
		const reservation = this.slotQueue.then(async () => {
			const wait = this.nextSlotAt - Date.now();
			if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
			this.nextSlotAt = Date.now() + this.policy.requestIntervalMs;
		});
		this.slotQueue = reservation.catch(() => void 0);
		return reservation;
	}
	/**
	* @param policy - pacing, timeout, and retry budget.
	* @param fetchImpl - fetch implementation (tests inject a stub).
	*/
	constructor(policy, fetchImpl = fetch) {
		this.policy = policy;
		this.fetchImpl = fetchImpl;
	}
	/**
	* Fetch one URL as UTF-8 text, waiting out the shared pacing slot first.
	* @param url - the URL to fetch.
	* @param referer - the Referer header the endpoint expects.
	* @param signal - caller cancellation.
	* @returns the response text.
	*/
	async fetchText(url, referer, signal) {
		let lastError;
		for (let attempt = 0; attempt <= this.policy.retries; attempt++) {
			if (signal?.aborted === true) throw new SourceFetchError(url, "cancelled by caller");
			if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1e3 * 2 ** (attempt - 1)));
			try {
				await this.reserveSlot();
				const timeoutSignal = AbortSignal.timeout(this.policy.timeoutMs);
				const scoped = signal === void 0 ? void 0 : new AbortController();
				const onCallerAbort = scoped ? () => scoped.abort(signal?.reason) : void 0;
				const onTimeoutAbort = scoped ? () => scoped.abort(timeoutSignal.reason) : void 0;
				if (scoped && signal && onCallerAbort && onTimeoutAbort) {
					if (signal.aborted) scoped.abort(signal.reason);
					else if (timeoutSignal.aborted) scoped.abort(timeoutSignal.reason);
					else {
						signal.addEventListener("abort", onCallerAbort, { once: true });
						timeoutSignal.addEventListener("abort", onTimeoutAbort, { once: true });
					}
				}
				const combined = scoped ? scoped.signal : timeoutSignal;
				try {
					const response = await this.fetchImpl(url, {
						headers: {
							...COLLECTOR_HEADERS,
							Referer: referer
						},
						signal: combined
					});
					if (!response.ok) throw new SourceFetchError(url, `HTTP ${response.status}`);
					return Buffer.from(await response.arrayBuffer()).toString("utf8");
				} finally {
					if (onCallerAbort) signal?.removeEventListener("abort", onCallerAbort);
					if (onTimeoutAbort) timeoutSignal.removeEventListener("abort", onTimeoutAbort);
				}
			} catch (error) {
				lastError = error;
				if (error instanceof SourceFetchError && /cancelled/u.test(error.message)) throw error;
			}
		}
		const detail = lastError instanceof Error ? lastError.message : String(lastError);
		throw new SourceFetchError(url, `exhausted ${this.policy.retries + 1} attempt(s): ${detail}`);
	}
};
/**
* Extract the right-hand side of one `var NAME = ...;` assignment with a
* depth-aware, string-aware scan. Never evaluates remote code.
* @param src - the pingzhongdata payload text.
* @param name - the variable name.
* @returns the raw assignment text, or `null` when absent.
*/
function extractVar(src, name) {
	const start = src.indexOf(`var ${name}`);
	if (start === -1) return null;
	const after = start + `var ${name}`.length;
	const eq = src.indexOf("=", after);
	if (eq === -1 || eq > after + 8) return null;
	let depth = 0;
	let inString = false;
	let quote = "";
	for (let i = eq + 1; i < src.length; i++) {
		const ch = src[i];
		if (inString) {
			if (ch === "\\") i++;
			else if (ch === quote) inString = false;
			continue;
		}
		if (ch === "\"" || ch === "'") {
			inString = true;
			quote = ch;
			continue;
		}
		if (ch === "[" || ch === "{") depth++;
		else if (ch === "]" || ch === "}") depth--;
		else if (ch === ";" && depth === 0) return src.slice(eq + 1, i).trim();
	}
	return null;
}
/** Parse one extracted assignment as JSON, failing loud with source and field. */
function parseJsonVar(source, field, raw) {
	if (raw === null) throw new SourceParseError(source, field, "assignment not found (upstream structure drift?)");
	try {
		return JSON.parse(raw);
	} catch (error) {
		throw new SourceParseError(source, field, `not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
	}
}
/** Parse a required string-valued assignment (e.g. `var syl_1n = "5.58";`). */
function parseStringVar(source, field, raw) {
	const value = parseJsonVar(source, field, raw);
	if (typeof value !== "string") throw new SourceParseError(source, field, `expected a string, got ${typeof value}`);
	return value;
}
/**
* Parse the pingzhongdata payload into the raw snapshot sections.
* @param text - the full `pingzhongdata/{code}.js` response text.
* @param code - the fund code (used in error messages).
* @returns the raw sections this source owns.
*/
function parsePingzhongdata(text, code) {
	const source = `pingzhongdata(${code})`;
	const name = parseStringVar(source, "fS_name", extractVar(text, "fS_name"));
	const fees = {
		sourceRate: parseStringVar(source, "fund_sourceRate", extractVar(text, "fund_sourceRate")),
		rate: parseStringVar(source, "fund_Rate", extractVar(text, "fund_Rate")),
		minSubscription: parseStringVar(source, "fund_minsg", extractVar(text, "fund_minsg"))
	};
	const returns = {
		month1: parseStringVar(source, "syl_1y", extractVar(text, "syl_1y")),
		month3: parseStringVar(source, "syl_3y", extractVar(text, "syl_3y")),
		month6: parseStringVar(source, "syl_6y", extractVar(text, "syl_6y")),
		year1: parseStringVar(source, "syl_1n", extractVar(text, "syl_1n"))
	};
	const navRaw = parseJsonVar(source, "Data_netWorthTrend", extractVar(text, "Data_netWorthTrend"));
	if (!Array.isArray(navRaw) || navRaw.length === 0) throw new SourceParseError(source, "Data_netWorthTrend", "expected a non-empty array");
	const navTrend = navRaw.map((point) => ({
		t: point.x,
		nav: point.y,
		dailyReturn: typeof point.equityReturn === "number" ? point.equityReturn : 0
	}));
	const first = parseJsonVar(source, "Data_currentFundManager", extractVar(text, "Data_currentFundManager"))[0];
	if (first === void 0) throw new SourceParseError(source, "Data_currentFundManager", "no current manager entry");
	const manager = {
		name: first.name,
		star: first.star,
		workTime: first.workTime,
		fundSize: first.fundSize,
		powerAvr: first.power.avr,
		powerCategories: first.power.categories,
		powerData: first.power.data,
		powerAsOf: first.power.jzrq,
		profitCategories: first.profit.categories,
		profitValues: first.profit.series[0]?.data.map((entry) => entry.y) ?? [],
		profitAsOf: first.profit.jzrq
	};
	const evaluation = parseJsonVar(source, "Data_performanceEvaluation", extractVar(text, "Data_performanceEvaluation"));
	const performanceEvaluation = {
		avr: evaluation.avr,
		categories: evaluation.categories,
		data: evaluation.data
	};
	const scale = parseJsonVar(source, "Data_fluctuationScale", extractVar(text, "Data_fluctuationScale"));
	const scaleHistory = {
		dates: scale.categories,
		values: scale.series.map((entry) => entry.y)
	};
	const allocation = parseJsonVar(source, "Data_assetAllocation", extractVar(text, "Data_assetAllocation"));
	const seriesOf = (label) => {
		const found = allocation.series.find((entry) => entry.name === label);
		if (found === void 0) throw new SourceParseError(source, "Data_assetAllocation", `series ${label} not found`);
		return found.data;
	};
	return {
		name,
		fees,
		returns,
		navTrend,
		manager,
		performanceEvaluation,
		scaleHistory,
		assetAllocation: {
			dates: allocation.categories,
			stockPct: seriesOf("股票占净比"),
			bondPct: seriesOf("债券占净比"),
			cashPct: seriesOf("现金占净比"),
			netAsset: seriesOf("净资产")
		}
	};
}
/** Strip HTML tags and collapse whitespace; decode the entities these pages use. */
function htmlText(fragment) {
	return fragment.replace(/<[^>]+>/gu, " ").replace(/&nbsp;/gu, " ").replace(/&amp;/gu, "&").replace(/\s+/gu, " ").trim();
}
/** Parse the percent text of a holdings/tenure cell ("17.28%") into a number. */
function parsePercent(text, source, field) {
	const match = /^(-?\d+(?:\.\d+)?)%$/u.exec(text.trim());
	if (match === null) throw new SourceParseError(source, field, `expected a percent cell, got ${JSON.stringify(text)}`);
	return Number(match[1]);
}
/** Parse a comma-grouped number cell ("540,874.95"). */
function parseGroupedNumber(text, source, field) {
	const cleaned = text.trim().replace(/,/gu, "");
	if (!/^-?\d+(?:\.\d+)?$/u.test(cleaned)) throw new SourceParseError(source, field, `expected a number cell, got ${JSON.stringify(text)}`);
	return Number(cleaned);
}
/**
* Parse the F10 `jjcc` holdings payload (`var apidata={ content:"..." }`).
* The embedded HTML carries one section per quarter; the first is current.
* @param text - the full response text.
* @param code - the fund code (used in error messages).
* @returns current and previous-quarter top holdings.
*/
function parseHoldingsPage(text, code) {
	const source = `f10-jjcc(${code})`;
	const contentMatch = /content:"([\s\S]*?)",arryear/u.exec(text);
	if (contentMatch === null || contentMatch[1] === void 0) throw new SourceParseError(source, "content", "apidata content string not found (upstream structure drift?)");
	const boxes = contentMatch[1].replace(/\\'/gu, "'").replace(/\\"/gu, "\"").replace(/\\\//gu, "/").split(/<h4 class='t'>/u).slice(1);
	if (boxes.length === 0) throw new SourceParseError(source, "sections", "no quarterly holdings section found");
	const parseBox = (box) => {
		const headerEnd = box.indexOf("</h4>");
		const header = htmlText(headerEnd === -1 ? box.slice(0, 400) : box.slice(0, headerEnd));
		const dateMatch = /(\d{4}-\d{2}-\d{2})/u.exec(header);
		if (dateMatch === null || dateMatch[1] === void 0) throw new SourceParseError(source, "asOf", `no 截止至 date in section header ${JSON.stringify(header.slice(0, 80))}`);
		const theadMatch = /<thead>([\s\S]*?)<\/thead>/u.exec(box);
		if (theadMatch === null || theadMatch[1] === void 0) throw new SourceParseError(source, "thead", "holdings table header not found");
		const headCells = [...theadMatch[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gu)].map((cell) => htmlText(cell[1] ?? ""));
		const columnOf = (label) => {
			const index = headCells.findIndex((cell) => cell.includes(label));
			if (index === -1) throw new SourceParseError(source, "thead", `column ${label} not found in ${JSON.stringify(headCells)}`);
			return index;
		};
		const codeCol = columnOf("股票代码");
		const nameCol = columnOf("股票名称");
		const pctCol = columnOf("占净值");
		const sharesCol = columnOf("持股数");
		const valueCol = columnOf("持仓市值");
		const rows = [];
		for (const rowMatch of box.matchAll(/<tr>([\s\S]*?)<\/tr>/gu)) {
			const cells = [...rowMatch[1]?.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gu) ?? []].map((cell) => cell[1] ?? "");
			if (cells.length < headCells.length) continue;
			const rank = Number(htmlText(cells[0] ?? ""));
			if (!Number.isSafeInteger(rank) || rank <= 0) continue;
			rows.push({
				rank,
				code: htmlText(cells[codeCol] ?? ""),
				name: htmlText(cells[nameCol] ?? ""),
				navPct: parsePercent(htmlText(cells[pctCol] ?? ""), source, `row ${rank} navPct`),
				shares10k: parseGroupedNumber(htmlText(cells[sharesCol] ?? ""), source, `row ${rank} shares`),
				marketValue10k: parseGroupedNumber(htmlText(cells[valueCol] ?? ""), source, `row ${rank} marketValue`)
			});
		}
		rows.sort((a, b) => a.rank - b.rank);
		return {
			asOf: dateMatch[1],
			rows
		};
	};
	const current = parseBox(boxes[0] ?? "");
	if (current.rows.length === 0) throw new SourceParseError(source, "rows", "current-quarter holdings table is empty");
	let previous = null;
	if (boxes.length > 1) try {
		previous = parseBox(boxes[1] ?? "");
	} catch {
		previous = null;
	}
	return {
		asOf: current.asOf,
		rows: current.rows,
		previousAsOf: previous?.asOf ?? null,
		previousRows: previous?.rows ?? []
	};
}
/** Parse one F10 manager-page table into rows of plain-text cells. */
function tableRows(tableHtml) {
	const rows = [];
	for (const rowMatch of tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gu)) {
		const cells = [...rowMatch[1]?.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gu) ?? []].map((cell) => htmlText(cell[1] ?? ""));
		if (cells.length > 0) rows.push(cells);
	}
	return rows;
}
/** Split manager-name cells that contain several linked names. */
function splitManagers(cell) {
	return cell.split(/\s+/u).map((name) => name.trim()).filter((name) => name !== "");
}
/**
* Parse the F10 `jjjl` manager page: the tenure table (历任基金经理) and the
* incumbent's managed-funds table (历任基金).
* @param text - the full HTML page.
* @param code - the fund code (used in error messages).
* @returns tenure rows (newest first) and managed-fund rows.
*/
function parseManagerPage(text, code) {
	const source = `f10-jjjl(${code})`;
	const tables = [...text.matchAll(/<table[\s\S]*?<\/table>/gu)].map((match) => match[0]);
	const tenureTable = tables.find((table) => table.includes("任职期间") && table.includes("任职回报"));
	if (tenureTable === void 0) throw new SourceParseError(source, "tenures", "历任基金经理 table not found");
	const managedTable = tables.find((table) => table.includes("任职天数") && table.includes("同类排名"));
	const tenures = [];
	for (const cells of tableRows(tenureTable).slice(1)) {
		if (cells.length < 5) continue;
		const [start, end, managersCell, durationText, returnCell] = cells;
		if (start === void 0 || !/^\d{4}-\d{2}-\d{2}$/u.test(start)) continue;
		tenures.push({
			start,
			end: end === "至今" || end === void 0 || end === "" ? null : end,
			managers: splitManagers(managersCell ?? ""),
			durationText: durationText ?? "",
			returnPct: parsePercent(returnCell ?? "", source, `tenure ${start} returnPct`)
		});
	}
	if (tenures.length === 0) throw new SourceParseError(source, "tenures", "no tenure rows parsed");
	const managedFunds = [];
	if (managedTable !== void 0) for (const cells of tableRows(managedTable).slice(1)) {
		if (cells.length < 9) continue;
		const [fundCode, fundName, fundType, start, end, durationText, returnCell, peerAvgCell, rankCell] = cells;
		if (fundCode === void 0 || !/^\d{6}$/u.test(fundCode)) continue;
		const rankParts = (rankCell ?? "").split(/[|/]/u).map((part) => part.trim()).filter((part) => part !== "");
		managedFunds.push({
			code: fundCode,
			name: fundName ?? "",
			fundType: fundType ?? "",
			start: start ?? "",
			end: end === "至今" || end === void 0 || end === "" ? null : end,
			durationText: durationText ?? "",
			returnPct: parsePercent(returnCell ?? "", source, `managed ${fundCode} returnPct`),
			peerAvgPct: parsePercent(peerAvgCell ?? "", source, `managed ${fundCode} peerAvgPct`),
			peerRank: Number(rankParts[0] ?? NaN),
			peerTotal: Number(rankParts[1] ?? NaN)
		});
	}
	return {
		tenures,
		managedFunds
	};
}
/**
* Parse one push2 quote response into a {@link StockQuote}. PE/PB are
* published scaled by 100 and are descaled here.
* @param text - the response text.
* @param secid - the requested secid (used in error messages).
* @returns the quote.
*/
function parseQuote(text, secid) {
	const source = `push2-quote(${secid})`;
	let json;
	try {
		json = JSON.parse(text);
	} catch (error) {
		throw new SourceParseError(source, "body", `not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
	}
	const data = json.data;
	if (json.rc !== 0 || data === void 0 || typeof data.f116 !== "number") throw new SourceParseError(source, "data", `quote payload missing market cap (rc=${String(json.rc)})`);
	if (typeof data.f162 !== "number" || typeof data.f167 !== "number") throw new SourceParseError(source, "data", "quote payload missing PE/PB fields");
	return {
		code: data.f57 ?? secid.split(".")[1] ?? secid,
		name: data.f58 ?? "",
		totalMarketCap: data.f116,
		peDynamic: data.f162 / 100,
		pb: data.f167 / 100
	};
}
/** Build the endpoint set for one fund code from configured base URLs. */
function sourceUrls(bases, code) {
	return {
		pingzhongdata: `${bases.eastmoneyBaseUrl}/pingzhongdata/${code}.js`,
		holdings: `${bases.f10BaseUrl}/FundArchivesDatas.aspx?type=jjcc&code=${code}&topline=10&year=&month=`,
		managerHistory: `${bases.f10BaseUrl}/jjjl_${code}.html`,
		quoteReferer: "https://quote.eastmoney.com/",
		quoteBase: bases.quoteBaseUrl,
		quoteFallbackBase: bases.quoteFallbackBaseUrl ?? ""
	};
}
/** Provenance helper: build a successful {@link SourceProvenance}. */
function provenanceOk(url, rawText, fetchedAt) {
	return {
		url,
		sha256: sha256Of(rawText),
		fetchedAt,
		ok: true
	};
}
/** Provenance helper: build a failed {@link SourceProvenance}. */
function provenanceFail(url, error, fetchedAt) {
	return {
		url,
		sha256: "",
		fetchedAt,
		ok: false,
		error: error instanceof Error ? error.message : String(error)
	};
}
/** The quote endpoint URL for one secid. */
function quoteUrl(quoteBase, secid) {
	return `${quoteBase}/api/qt/stock/get?secid=${secid}&fields=f57,f58,f116,f117,f162,f167`;
}
/** Build the Eastmoney fund-search suggestion URL for one query. */
function searchUrl(searchBaseUrl, query) {
	return `${searchBaseUrl}/FundSearch/api/FundSearchAPI.ashx?m=1&key=${encodeURIComponent(query)}`;
}
/**
* Parse one fund-search suggestion response. Only six-digit fund records
* (`CATEGORYDESC === '基金'`) are admitted; index or stock suggestions the
* endpoint interleaves are skipped. Malformed or error payloads fail loud.
* @param text - response body.
* @returns fund suggestions in source order.
*/
function parseSearchPage(text) {
	const source = "fundSearch";
	let parsed;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		throw new SourceParseError(source, "body", `not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
	}
	if (parsed === null || Array.isArray(parsed) || typeof parsed !== "object") throw new SourceParseError(source, "body", "response is not an object");
	const record = parsed;
	if (record.ErrCode !== void 0 && record.ErrCode !== 0) throw new SourceParseError(source, "ErrCode", `source returned ${String(record.ErrCode)}${typeof record.ErrMsg === "string" ? ` (${record.ErrMsg})` : ""}`);
	if (!Array.isArray(record.Datas)) throw new SourceParseError(source, "Datas", "suggestion array is missing");
	const seen = /* @__PURE__ */ new Set();
	const hits = [];
	for (const item of record.Datas) {
		if (item === null || typeof item !== "object") continue;
		const entry = item;
		if (entry.CATEGORYDESC !== "基金") continue;
		if (typeof entry.CODE !== "string" || !/^\d{6}$/u.test(entry.CODE)) continue;
		if (typeof entry.NAME !== "string" || entry.NAME.trim() === "") continue;
		if (seen.has(entry.CODE)) continue;
		seen.add(entry.CODE);
		const info = entry.FundBaseInfo !== null && typeof entry.FundBaseInfo === "object" ? entry.FundBaseInfo : null;
		hits.push({
			code: entry.CODE,
			name: entry.NAME.trim(),
			type: typeof info?.FTYPE === "string" ? info.FTYPE : "",
			pinyin: typeof entry.JP === "string" && entry.JP !== "" ? entry.JP : null,
			manager: typeof info?.JJJL === "string" && info.JJJL !== "" ? info.JJJL : null,
			company: typeof info?.JJGS === "string" && info.JJGS !== "" ? info.JJGS : null,
			latestNav: typeof info?.DWJZ === "number" && Number.isFinite(info.DWJZ) ? info.DWJZ : null,
			latestDate: typeof info?.FSRQ === "string" && info.FSRQ !== "" ? info.FSRQ : null
		});
	}
	return hits;
}
/** Collect one error into the per-stock failure text. */
function errorText(error) {
	return error instanceof Error ? error.message : String(error);
}
/**
* Acquire one fund from every configured source, collecting raw sections and
* per-source provenance. The pingzhongdata block is required — its failure
* aborts the acquisition loudly; the F10/quote layers degrade into declared
* gaps instead.
* @param fetcher - the shared polite fetcher.
* @param urls - endpoint set for the fund.
* @param code - six-digit fund code.
* @param options.styleQuotes - whether to fetch per-stock valuation quotes.
* @param options.stockSecids - secids (`1.600519`) to quote; defaults to the holdings rows.
* @param options.signal - caller cancellation.
* @returns the collected raw sections plus provenance and gap labels.
*/
async function collectFund(fetcher, urls, code, options) {
	const fetchedAt = Date.now();
	const gaps = [];
	const coreText = await fetcher.fetchText(urls.pingzhongdata, "https://fund.eastmoney.com/", options.signal);
	const core = parsePingzhongdata(coreText, code);
	const coreProv = provenanceOk(urls.pingzhongdata, coreText, fetchedAt);
	let holdings = null;
	let holdingsProv;
	try {
		const text = await fetcher.fetchText(urls.holdings, "https://fundf10.eastmoney.com/", options.signal);
		holdings = parseHoldingsPage(text, code);
		holdingsProv = provenanceOk(urls.holdings, text, fetchedAt);
	} catch (error) {
		holdingsProv = provenanceFail(urls.holdings, error, fetchedAt);
		gaps.push("holdings");
	}
	let managerHistory = null;
	let managerProv;
	try {
		const text = await fetcher.fetchText(urls.managerHistory, "https://fundf10.eastmoney.com/", options.signal);
		managerHistory = parseManagerPage(text, code);
		managerProv = provenanceOk(urls.managerHistory, text, fetchedAt);
	} catch (error) {
		managerProv = provenanceFail(urls.managerHistory, error, fetchedAt);
		gaps.push("managerHistory");
	}
	let quotes = null;
	let quotesProv;
	let quoteFallbackUsed = false;
	let quoteRequested = 0;
	let quoteSucceeded = 0;
	const quoteSummaryUrl = `${urls.quoteBase}/api/qt/stock/get (per-holding)`;
	if (!options.styleQuotes) {
		quotesProv = {
			url: quoteSummaryUrl,
			sha256: "",
			fetchedAt,
			ok: false,
			error: "disabled by config (styleQuotes: false)"
		};
		gaps.push("quotes");
	} else {
		const secids = (holdings?.rows ?? []).map((row) => secidOf(row.code));
		quoteRequested = secids.length;
		const rows = {};
		const failures = [];
		let quotesText = "";
		for (const secid of secids) try {
			const url = quoteUrl(urls.quoteBase, secid);
			const text = await fetcher.fetchText(url, urls.quoteReferer, options.signal);
			quotesText += text;
			rows[secid] = parseQuote(text, secid);
		} catch (primaryError) {
			if (urls.quoteFallbackBase !== "" && urls.quoteFallbackBase !== urls.quoteBase) try {
				const fallbackUrl = quoteUrl(urls.quoteFallbackBase, secid);
				const text = await fetcher.fetchText(fallbackUrl, urls.quoteReferer, options.signal);
				quotesText += text;
				rows[secid] = parseQuote(text, secid);
				quoteFallbackUsed = true;
				continue;
			} catch (fallbackError) {
				failures.push(`${secid}: primary: ${errorText(primaryError)}; fallback: ${errorText(fallbackError)}`);
				continue;
			}
			failures.push(`${secid}: ${errorText(primaryError)}`);
		}
		quoteSucceeded = Object.keys(rows).length;
		if (secids.length === 0) {
			quotesProv = {
				url: quoteSummaryUrl,
				sha256: "",
				fetchedAt,
				ok: false,
				error: "no holdings to quote"
			};
			gaps.push("quotes");
		} else if (Object.keys(rows).length === 0) {
			quotesProv = provenanceFail(quoteSummaryUrl, new Error(failures.join("; ")), fetchedAt);
			gaps.push("quotes");
		} else {
			quotes = {
				fetchedAt,
				rows
			};
			quotesProv = {
				url: quoteSummaryUrl,
				sha256: sha256Of(quotesText),
				fetchedAt,
				ok: failures.length === 0,
				...failures.length > 0 ? { error: `partial: ${failures.join("; ")}` } : {}
			};
		}
	}
	return {
		name: core.name,
		fetchedAt,
		sources: {
			pingzhongdata: coreProv,
			holdings: holdingsProv,
			managerHistory: managerProv,
			quotes: quotesProv
		},
		raw: {
			fees: core.fees,
			returns: core.returns,
			navTrend: core.navTrend,
			manager: core.manager,
			performanceEvaluation: core.performanceEvaluation,
			scaleHistory: core.scaleHistory,
			assetAllocation: core.assetAllocation,
			holdings,
			managerHistory,
			quotes
		},
		gaps,
		quoteFallbackUsed,
		quoteCoverage: {
			requested: quoteRequested,
			succeeded: quoteSucceeded
		}
	};
}
/** Derive the Eastmoney secid (`1.600519` Shanghai / `0.000568` Shenzhen) from a six-digit code. */
function secidOf(code) {
	return /^[69]/u.test(code) ? `1.${code}` : `0.${code}`;
}
// src/store.ts
/**
* Durable snapshot storage over the harness storage domain. The
* `dsh_fund_research` domain keeps the latest acquired snapshot per fund code,
* so offline mode and cache-TTL reuse never touch the network. Record schemas
* are zod (the domain layer validates on open, so a corrupted store fails
* loud at first read instead of poisoning a report).
* @module dsh-fund-research/store
*/
/** Zod schema for {@link SourceProvenance}. */
const provenanceSchema = z$1.object({
	url: z$1.string(),
	sha256: z$1.string(),
	fetchedAt: z$1.number(),
	ok: z$1.boolean(),
	error: z$1.string().optional()
});
/** Zod schema for one {@link NavPoint}. */
const navPointSchema = z$1.object({
	t: z$1.number(),
	nav: z$1.number(),
	dailyReturn: z$1.number()
});
/** Zod schema for the raw extracted sections. */
const rawSchema = z$1.object({
	fees: z$1.object({
		sourceRate: z$1.string(),
		rate: z$1.string(),
		minSubscription: z$1.string()
	}),
	returns: z$1.object({
		month1: z$1.string(),
		month3: z$1.string(),
		month6: z$1.string(),
		year1: z$1.string()
	}),
	navTrend: z$1.array(navPointSchema),
	manager: z$1.object({
		name: z$1.string(),
		star: z$1.number(),
		workTime: z$1.string(),
		fundSize: z$1.string(),
		powerAvr: z$1.string(),
		powerCategories: z$1.array(z$1.string()),
		powerData: z$1.array(z$1.number()),
		powerAsOf: z$1.string(),
		profitCategories: z$1.array(z$1.string()),
		profitValues: z$1.array(z$1.number()),
		profitAsOf: z$1.string()
	}),
	performanceEvaluation: z$1.object({
		avr: z$1.string(),
		categories: z$1.array(z$1.string()),
		data: z$1.array(z$1.number())
	}),
	scaleHistory: z$1.object({
		dates: z$1.array(z$1.string()),
		values: z$1.array(z$1.number())
	}),
	assetAllocation: z$1.object({
		dates: z$1.array(z$1.string()),
		stockPct: z$1.array(z$1.number()),
		bondPct: z$1.array(z$1.number()),
		cashPct: z$1.array(z$1.number()),
		netAsset: z$1.array(z$1.number())
	}),
	holdings: z$1.object({
		asOf: z$1.string(),
		rows: z$1.array(z$1.object({
			rank: z$1.number(),
			code: z$1.string(),
			name: z$1.string(),
			navPct: z$1.number(),
			shares10k: z$1.number(),
			marketValue10k: z$1.number()
		})),
		previousAsOf: z$1.string().nullable(),
		previousRows: z$1.array(z$1.object({
			rank: z$1.number(),
			code: z$1.string(),
			name: z$1.string(),
			navPct: z$1.number(),
			shares10k: z$1.number(),
			marketValue10k: z$1.number()
		}))
	}).nullable(),
	managerHistory: z$1.object({
		tenures: z$1.array(z$1.object({
			start: z$1.string(),
			end: z$1.string().nullable(),
			managers: z$1.array(z$1.string()),
			durationText: z$1.string(),
			returnPct: z$1.number()
		})),
		managedFunds: z$1.array(z$1.object({
			code: z$1.string(),
			name: z$1.string(),
			fundType: z$1.string(),
			start: z$1.string(),
			end: z$1.string().nullable(),
			durationText: z$1.string(),
			returnPct: z$1.number(),
			peerAvgPct: z$1.number(),
			peerRank: z$1.number(),
			peerTotal: z$1.number()
		}))
	}).nullable(),
	quotes: z$1.object({
		fetchedAt: z$1.number(),
		rows: z$1.record(z$1.string(), z$1.object({
			code: z$1.string(),
			name: z$1.string(),
			totalMarketCap: z$1.number(),
			peDynamic: z$1.number(),
			pb: z$1.number()
		}))
	}).nullable()
});
/** Zod schema for the computed metrics block. */
const computedSchema = z$1.object({
	performance: z$1.object({
		latestNav: z$1.number(),
		latestDate: z$1.string(),
		windows: z$1.array(z$1.object({
			label: z$1.string(),
			start: z$1.string(),
			end: z$1.string(),
			days: z$1.number(),
			periodReturnPct: z$1.number(),
			annualizedReturnPct: z$1.number(),
			volatilityPct: z$1.number(),
			maxDrawdownPct: z$1.number(),
			maxDrawdownPeak: z$1.string(),
			maxDrawdownTrough: z$1.string(),
			sharpe: z$1.number()
		}))
	}),
	holdings: z$1.object({
		top3Pct: z$1.number(),
		top10Pct: z$1.number(),
		hhi: z$1.number(),
		industryPct: z$1.record(z$1.string(), z$1.number()),
		quarterCompare: z$1.object({
			kept: z$1.array(z$1.string()),
			added: z$1.array(z$1.string()),
			removed: z$1.array(z$1.string())
		}).nullable()
	}).nullable(),
	style: z$1.object({
		rows: z$1.array(z$1.object({
			code: z$1.string(),
			name: z$1.string(),
			navPct: z$1.number(),
			marketCapYi: z$1.number(),
			sizeBand: z$1.string(),
			sizeQuintile: z$1.number(),
			valueBand: z$1.string(),
			peDynamic: z$1.number(),
			pb: z$1.number()
		})),
		sizeDistribution: z$1.record(z$1.string(), z$1.number()),
		valueDistribution: z$1.record(z$1.string(), z$1.number()),
		coverage: z$1.string()
	}).nullable(),
	manager: z$1.object({
		tenureStart: z$1.string().nullable(),
		tenureDurationText: z$1.string().nullable(),
		tenureReturnPct: z$1.number().nullable(),
		managedFundCount: z$1.number().nullable(),
		beatPeerCount: z$1.number().nullable(),
		profitComparison: z$1.array(z$1.object({
			label: z$1.string(),
			valuePct: z$1.number().nullable()
		}))
	}),
	benchmark: z$1.object({
		tenureReturnPct: z$1.number().nullable(),
		rows: z$1.array(z$1.object({
			label: z$1.string(),
			valuePct: z$1.number(),
			fundPct: z$1.number(),
			excessPct: z$1.number()
		})),
		peerRank: z$1.object({
			managedFundCount: z$1.number(),
			beatPeerCount: z$1.number(),
			avgRank: z$1.number().nullable(),
			avgTotal: z$1.number().nullable()
		}).nullable()
	})
});
/** Zod schema for one full {@link FundSnapshot}. */
const fundSnapshotSchema = z$1.object({
	schema: z$1.literal("dsh-fund-research/snapshot@v1"),
	code: z$1.string(),
	name: z$1.string(),
	fetchedAt: z$1.number(),
	sources: z$1.object({
		pingzhongdata: provenanceSchema,
		holdings: provenanceSchema,
		managerHistory: provenanceSchema,
		quotes: provenanceSchema
	}),
	raw: rawSchema,
	computed: computedSchema,
	parameters: z$1.object({
		riskFreeRate: z$1.number(),
		tradingDaysPerYear: z$1.number(),
		calendarDaysPerYear: z$1.number()
	}),
	gaps: z$1.array(z$1.string()),
	asOf: z$1.string().optional()
});
/** Zod schema for {@link SnapshotRecord}. */
const snapshotRecordSchema = z$1.object({
	code: z$1.string(),
	storedAt: z$1.number(),
	snapshot: fundSnapshotSchema
});
/** The `dsh_fund_research` storage-domain declaration. */
const fundResearchDomainSpec = defineDomain({
	name: "dsh_fund_research",
	version: 1,
	tables: { snapshots: domainTable(snapshotRecordSchema) }
});
// src/discovery.ts
/** The frozen discovery-record schema marker. */
const SOURCES_DISCOVERY_SCHEMA = "dsh-fund-research/sources-discovery@v1";
/** Count how many of the given conditions hold. */
function countTrue(...conditions) {
	return conditions.reduce((sum, condition) => sum + (condition ? 1 : 0), 0);
}
/** Whether a value is a non-empty array. */
function nonEmptyArray(value) {
	return Array.isArray(value) && value.length > 0;
}
/** Present-field count for the pingzhongdata block (its seven owned sections). */
function pingzhongdataFields(snapshot) {
	const raw = snapshot.raw;
	return countTrue(raw.fees !== null, raw.returns !== null, nonEmptyArray(raw.navTrend), raw.manager !== null, raw.performanceEvaluation !== null, nonEmptyArray(raw.scaleHistory.dates), nonEmptyArray(raw.assetAllocation.stockPct));
}
/** Present-field count plus warnings for the F10 holdings page. */
function holdingsQuality(snapshot) {
	const holdings = snapshot.raw.holdings;
	if (holdings === null) return {
		fieldsPresent: 0,
		parseWarnings: []
	};
	return {
		fieldsPresent: countTrue(nonEmptyArray(holdings.rows), nonEmptyArray(holdings.previousRows)),
		parseWarnings: holdings.previousAsOf === null ? ["previous quarter unavailable"] : []
	};
}
/** Present-field count plus warnings for the F10 manager-history page. */
function managerQuality(snapshot) {
	const history = snapshot.raw.managerHistory;
	if (history === null) return {
		fieldsPresent: 0,
		parseWarnings: []
	};
	return {
		fieldsPresent: countTrue(nonEmptyArray(history.tenures), nonEmptyArray(history.managedFunds)),
		parseWarnings: history.managedFunds.length === 0 ? ["no managed funds published"] : []
	};
}
/** Quote-layer quality signals from the snapshot and collector facts. */
function quotesQuality(snapshot, facts) {
	const error = snapshot.sources.quotes.error ?? "";
	const parseWarnings = [];
	if (error.includes("disabled by config")) parseWarnings.push("disabled by config");
	else if (error.includes("no holdings to quote")) parseWarnings.push("no holdings to quote");
	else if (facts.succeeded < facts.requested) parseWarnings.push(`partial: ${facts.succeeded}/${facts.requested} quotes`);
	return {
		requested: facts.requested,
		succeeded: facts.succeeded,
		fieldsPresent: facts.succeeded,
		parseWarnings,
		degraded: !snapshot.sources.quotes.ok || facts.succeeded < facts.requested
	};
}
/** Build the quality signal for one single-document endpoint. */
function endpointQuality(snapshot, source, ok) {
	let fieldsPresent = 0;
	let parseWarnings = [];
	if (source === "pingzhongdata") fieldsPresent = pingzhongdataFields(snapshot);
	else if (source === "holdings") {
		const quality = holdingsQuality(snapshot);
		fieldsPresent = quality.fieldsPresent;
		parseWarnings = quality.parseWarnings;
	} else {
		const quality = managerQuality(snapshot);
		fieldsPresent = quality.fieldsPresent;
		parseWarnings = quality.parseWarnings;
	}
	return {
		requested: 1,
		succeeded: ok ? 1 : 0,
		fieldsPresent,
		parseWarnings,
		degraded: !ok
	};
}
/** Fold one provenance record into a discovery endpoint entry. */
function endpointOf(source, prov, snapshot) {
	return {
		source,
		role: "primary",
		url: prov.url,
		ok: prov.ok,
		sha256: prov.sha256,
		error: prov.error ?? null,
		quality: endpointQuality(snapshot, source, prov.ok)
	};
}
/** Classify the quote layer's actual host from the snapshot and the collector facts. */
function quoteUsed(snapshot, facts) {
	if (snapshot.raw.quotes === null && snapshot.gaps.includes("quotes")) {
		const error = snapshot.sources.quotes.error ?? "";
		if (error.includes("disabled by config")) return "disabled";
		if (error.includes("no holdings to quote")) return "none";
	}
	return facts.fallbackUsed ? "fallback" : "primary";
}
/**
* Build the deterministic discovery record for one acquisition. Every field
* derives from the sealed snapshot's provenance plus the collector's quote
* facts — never from model output.
* @param snapshot - the acquired (or reused) snapshot.
* @param facts - quote-layer resolution facts (collector on live; config-derived on reuse).
* @param generatedAt - epoch milliseconds of record generation.
* @param live - whether this records a live collection.
* @returns the discovery record.
*/
function buildSourcesDiscovery(snapshot, facts, generatedAt, live) {
	return {
		schema: SOURCES_DISCOVERY_SCHEMA,
		code: snapshot.code,
		name: snapshot.name,
		generatedAt,
		asOf: snapshot.asOf ?? null,
		live,
		endpoints: [
			endpointOf("pingzhongdata", snapshot.sources.pingzhongdata, snapshot),
			endpointOf("holdings", snapshot.sources.holdings, snapshot),
			endpointOf("managerHistory", snapshot.sources.managerHistory, snapshot)
		],
		quotes: {
			primaryUrl: facts.primaryUrl,
			fallbackUrl: facts.fallbackUrl,
			used: quoteUsed(snapshot, facts),
			requested: facts.requested,
			succeeded: facts.succeeded,
			ok: snapshot.sources.quotes.ok,
			error: snapshot.sources.quotes.error ?? null,
			quality: quotesQuality(snapshot, facts)
		},
		gaps: snapshot.gaps
	};
}
/** Flatten a discovery record into per-source quality entries for tool values. */
function sourceQualityOf(discovery) {
	const result = [];
	for (const endpoint of discovery.endpoints) result.push({
		source: endpoint.source,
		...endpoint.quality
	});
	result.push({
		source: "quotes",
		...discovery.quotes.quality
	});
	return result;
}
/** Render one quality block as the compact appendix table cell. */
function qualityCell(quality) {
	const warnings = quality.parseWarnings.length > 0 ? ` · 告警 ${quality.parseWarnings.join("、")}` : "";
	return `${quality.requested}/${quality.succeeded} · 字段 ${quality.fieldsPresent} · ${quality.degraded ? "降级" : "正常"}${warnings}`;
}
/** Render the discovery record as the appendix 数据源与缺口声明 markdown section. */
function renderSourcesDiscoverySection(discovery) {
	const lines = [
		"### 数据源与缺口声明",
		"",
		"以下为代码生成的数据源发现记录（与同目录 sources-discovery.json 同源；逐源端点、覆盖、质量信号与降级原因）：",
		"",
		"| 源 | 端点 | 结果 | 质量信号 | 说明 |",
		"|---|---|---|---|---|"
	];
	for (const endpoint of discovery.endpoints) {
		const status = endpoint.ok ? "OK" : "失败";
		const note = endpoint.ok ? `sha256 ${endpoint.sha256.slice(0, 12)}…` : endpoint.error ?? "";
		lines.push(`| ${endpoint.source} | ${endpoint.url} | ${status} | ${qualityCell(endpoint.quality)} | ${note} |`);
	}
	const quote = discovery.quotes;
	const quoteNote = quote.error ?? `${quote.succeeded}/${quote.requested}`;
	lines.push(`| quotes | ${quote.primaryUrl} | ${quote.ok ? "OK" : "缺口/部分"} | ${qualityCell(quote.quality)} | ${quoteNote} |`);
	const fallback = quote.fallbackUrl === null ? "无回退源" : quote.fallbackUrl;
	const asOfLine = discovery.asOf === null ? "无截点" : `截点 asOf ${discovery.asOf}`;
	lines.push("", `- 行情层实际使用：${quote.used}（主源 ${quote.primaryUrl}；回退 ${fallback}；覆盖 ${quote.succeeded}/${quote.requested}）。`, `- 质量信号含义：requested/succeeded 为请求/成功单元数；fieldsPresent 为已提取字段数；degraded 标记硬失败或部分覆盖，供下游降权而非硬过滤。`, `- 截点：${asOfLine}。采集方式：${discovery.live ? "实时采集" : "快照复用"}。`, `- 数据缺口：${discovery.gaps.length === 0 ? "无" : discovery.gaps.join("、")}。`);
	return lines.join("\n");
}
// src/headline.ts
/** Sample at most `max` evenly spaced NAV points, preserving both ends. */
function sampleNav(points, max = 48) {
	if (points.length <= max) return points.map((point) => ({
		t: point.t,
		nav: point.nav
	}));
	const sampled = [];
	const step = (points.length - 1) / (max - 1);
	for (let index = 0; index < max; index++) {
		const point = points[Math.round(index * step)];
		if (point !== void 0) sampled.push({
			t: point.t,
			nav: point.nav
		});
	}
	return sampled;
}
/** Project a snapshot into its bounded structured headline. */
function headlineOf(snapshot) {
	const lastScale = snapshot.raw.scaleHistory.values.at(-1) ?? null;
	const allocationDates = snapshot.raw.assetAllocation.dates;
	const lastAllocation = allocationDates.length - 1;
	const latestAllocationDate = lastAllocation >= 0 ? allocationDates[lastAllocation] : void 0;
	const latestAllocation = latestAllocationDate === void 0 ? null : {
		date: latestAllocationDate,
		stockPct: snapshot.raw.assetAllocation.stockPct[lastAllocation] ?? 0,
		bondPct: snapshot.raw.assetAllocation.bondPct[lastAllocation] ?? 0,
		cashPct: snapshot.raw.assetAllocation.cashPct[lastAllocation] ?? 0
	};
	const metrics = snapshot.computed;
	const holdings = metrics.holdings === null || snapshot.raw.holdings === null ? null : {
		top3Pct: metrics.holdings.top3Pct,
		top10Pct: metrics.holdings.top10Pct,
		hhi: metrics.holdings.hhi,
		top: snapshot.raw.holdings.rows.map((row) => ({
			code: row.code,
			name: row.name,
			navPct: row.navPct
		}))
	};
	const style = metrics.style === null ? null : {
		sizeDistribution: Object.entries(metrics.style.sizeDistribution).map(([label, pct]) => ({
			label,
			pct
		})).sort((a, b) => b.pct - a.pct),
		valueDistribution: Object.entries(metrics.style.valueDistribution).map(([label, pct]) => ({
			label,
			pct
		})).sort((a, b) => b.pct - a.pct),
		coverage: metrics.style.coverage
	};
	return {
		code: snapshot.code,
		name: snapshot.name,
		asOfDate: snapshot.asOf ?? null,
		latestNav: metrics.performance.latestNav,
		latestDate: metrics.performance.latestDate,
		windows: metrics.performance.windows.map((window) => ({
			label: window.label,
			periodReturnPct: window.periodReturnPct,
			annualizedReturnPct: window.annualizedReturnPct,
			volatilityPct: window.volatilityPct,
			maxDrawdownPct: window.maxDrawdownPct,
			sharpe: window.sharpe
		})),
		holdings,
		style,
		manager: {
			name: snapshot.raw.manager.name,
			tenureStart: metrics.manager.tenureStart,
			tenureReturnPct: metrics.manager.tenureReturnPct,
			managedFundCount: metrics.manager.managedFundCount,
			beatPeerCount: metrics.manager.beatPeerCount
		},
		benchmark: metrics.benchmark.rows.map((row) => ({
			label: row.label,
			valuePct: row.valuePct,
			fundPct: row.fundPct,
			excessPct: row.excessPct
		})),
		latestScaleYi: lastScale,
		assetAllocation: latestAllocation,
		sparkline: sampleNav(snapshot.raw.navTrend)
	};
}
// src/model.ts
/**
* Owned JSON data model for `dsh-fund-research`: the extracted source snapshot
* (raw sections), the deterministic computed metrics, and the report/seal
* records. Everything here is plain lossless-JSON data — a `FundSnapshot` is
* exactly what gets sealed as `snapshot.json` in a version directory and what
* the citation checker reads back. No Cordis/Session reference crosses the
* tool or the session-log boundary.
* @module dsh-fund-research/model
*/
/** Schema marker stamped on every sealed snapshot. */
const SNAPSHOT_SCHEMA = "dsh-fund-research/snapshot@v1";
// src/metrics/performance.ts
/** Trading days per year used to annualize volatility (A-share convention). */
const TRADING_DAYS_PER_YEAR = 250;
/** Calendar days per year used to annualize returns. */
const CALENDAR_DAYS_PER_YEAR = 365;
/** One calendar day in milliseconds. */
const DAY_MS$1 = 864e5;
/**
* Format epoch milliseconds as a YYYY-MM-DD date in China Standard Time.
* Tiantian Fund NAV timestamps are published at Beijing midnight (16:00 UTC
* the previous day), so formatting in UTC would shift every NAV date back
* one day.
*/
const CHINA_OFFSET_MS = 288e5;
/** Format epoch milliseconds as a YYYY-MM-DD date in China Standard Time. */
function dateOf(t) {
	return new Date(t + CHINA_OFFSET_MS).toISOString().slice(0, 10);
}
/** Round to 4 decimal places for stable, reproducible report numbers. */
function round4(value) {
	return Math.round(value * 1e4) / 1e4;
}
/**
* Compute the metrics of one NAV window.
* @param points - daily NAV points inside the window, oldest first (≥2).
* @param label - window label for the report.
* @param riskFreeRate - annual risk-free rate (fraction, e.g. 0.02).
* @returns the window metrics.
*/
function windowMetrics(points, label, riskFreeRate) {
	if (points.length < 2) throw new Error(`window ${label} needs at least 2 NAV points, got ${points.length}`);
	const first = points[0];
	const last = points[points.length - 1];
	if (first === void 0 || last === void 0) throw new Error(`window ${label} is empty`);
	if (first.nav <= 0) throw new Error(`window ${label} has a non-positive first NAV ${first.nav}`);
	const periodReturn = last.nav / first.nav - 1;
	const calendarDays = Math.max(1, Math.round((last.t - first.t) / DAY_MS$1));
	const annualizedReturn = (1 + periodReturn) ** (365 / calendarDays) - 1;
	const dailyReturns = [];
	for (let i = 1; i < points.length; i++) {
		const prev = points[i - 1];
		const curr = points[i];
		if (prev === void 0 || curr === void 0 || prev.nav <= 0) continue;
		dailyReturns.push(curr.nav / prev.nav - 1);
	}
	const mean = dailyReturns.reduce((sum, r) => sum + r, 0) / dailyReturns.length;
	const variance = dailyReturns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / dailyReturns.length;
	const volatility = Math.sqrt(variance) * Math.sqrt(250);
	let peak = points[0]?.nav ?? 0;
	let peakT = points[0]?.t ?? 0;
	let maxDd = 0;
	let ddPeakT = peakT;
	let ddTroughT = peakT;
	for (const point of points) {
		if (point.nav > peak) {
			peak = point.nav;
			peakT = point.t;
		}
		const dd = peak > 0 ? (peak - point.nav) / peak : 0;
		if (dd > maxDd) {
			maxDd = dd;
			ddPeakT = peakT;
			ddTroughT = point.t;
		}
	}
	const sharpe = volatility > 0 ? (annualizedReturn - riskFreeRate) / volatility : 0;
	return {
		label,
		start: dateOf(first.t),
		end: dateOf(last.t),
		days: points.length,
		periodReturnPct: round4(periodReturn * 100),
		annualizedReturnPct: round4(annualizedReturn * 100),
		volatilityPct: round4(volatility * 100),
		maxDrawdownPct: round4(maxDd * 100),
		maxDrawdownPeak: dateOf(ddPeakT),
		maxDrawdownTrough: dateOf(ddTroughT),
		sharpe: round4(sharpe)
	};
}
/** The standard decomposition windows. */
const STANDARD_WINDOWS = [
	{
		label: "成立以来",
		lookbackDays: null
	},
	{
		label: "近3年",
		lookbackDays: 1095
	},
	{
		label: "近1年",
		lookbackDays: 365
	}
];
/**
* Decompose one NAV series into the standard windows. A window whose lookback
* covers the whole history collapses into the full-history window (no
* duplicate rows); a window with fewer than 2 points is skipped.
* @param navTrend - the full daily NAV series, oldest first.
* @param riskFreeRate - annual risk-free rate (fraction).
* @param windows - window specs (defaults to {@link STANDARD_WINDOWS}).
* @returns the per-window metrics in spec order.
*/
function decomposePerformance(navTrend, riskFreeRate, windows = STANDARD_WINDOWS) {
	if (navTrend.length < 2) throw new Error(`performance decomposition needs at least 2 NAV points, got ${navTrend.length}`);
	const latest = navTrend[navTrend.length - 1];
	if (latest === void 0) throw new Error("empty NAV series");
	const results = [];
	const seenRanges = /* @__PURE__ */ new Set();
	for (const spec of windows) {
		const points = spec.lookbackDays === null ? navTrend : navTrend.filter((point) => point.t >= latest.t - spec.lookbackDays * DAY_MS$1);
		if (points.length < 2) continue;
		const first = points[0];
		if (first === void 0) continue;
		const rangeKey = `${first.t}:${latest.t}`;
		if (seenRanges.has(rangeKey)) continue;
		seenRanges.add(rangeKey);
		results.push(windowMetrics(points, spec.label, riskFreeRate));
	}
	return results;
}
// src/metrics/holdings.ts
/**
* Built-in stock-code → industry mapping for the liquor-sector sample and a
* small set of common A-share names. The mapping is deliberately a plain
* replaceable data table: extend or replace it via the plugin's data file.
* Codes absent from the table classify as `未映射`.
*/
const BUILTIN_INDUSTRY_MAP = {
	"600519": "白酒",
	"600809": "白酒",
	"000568": "白酒",
	"000858": "白酒",
	"002304": "白酒",
	"000596": "白酒",
	"603369": "白酒",
	"603198": "白酒",
	"000799": "白酒",
	"600702": "白酒",
	"600559": "白酒",
	"603589": "白酒",
	"600779": "白酒",
	"000860": "白酒",
	"603919": "白酒",
	"600197": "白酒",
	"000752": "白酒",
	"600600": "啤酒",
	"600132": "啤酒",
	"000729": "啤酒",
	"601318": "保险",
	"600036": "银行",
	"601166": "银行",
	"600030": "证券",
	"300059": "证券",
	"000001": "银行",
	"601888": "旅游免税",
	"600276": "医药",
	"300760": "医疗器械",
	"000333": "家电",
	"600690": "家电",
	"002415": "电子",
	"300750": "电池",
	"601012": "光伏",
	"002594": "汽车",
	"600900": "电力",
	"601899": "有色金属",
	"600585": "建材"
};
/** The industry label used for unmapped codes. */
const UNMAPPED_INDUSTRY = "未映射";
/**
* Compute concentration and distribution metrics over the current top-10.
* @param rows - current-quarter holding rows (any order).
* @param previousRows - previous-quarter rows (empty when unavailable).
* @param industryMap - code → industry mapping (defaults to {@link BUILTIN_INDUSTRY_MAP}).
* @returns the holdings metrics.
*/
function holdingsMetrics(rows, previousRows, industryMap = BUILTIN_INDUSTRY_MAP) {
	if (rows.length === 0) throw new Error("holdings metrics need at least 1 holding row");
	const sorted = [...rows].sort((a, b) => a.rank - b.rank);
	const top3Pct = round4(sorted.slice(0, 3).reduce((sum, row) => sum + row.navPct, 0));
	const top10Pct = round4(sorted.reduce((sum, row) => sum + row.navPct, 0));
	const hhi = round4(sorted.reduce((sum, row) => sum + row.navPct ** 2, 0));
	const industryPct = {};
	for (const row of sorted) {
		const industry = industryMap[row.code] ?? "未映射";
		industryPct[industry] = round4((industryPct[industry] ?? 0) + row.navPct);
	}
	return {
		top3Pct,
		top10Pct,
		hhi,
		industryPct,
		quarterCompare: previousRows.length === 0 ? null : (() => {
			const current = new Set(sorted.map((row) => row.code));
			const previous = new Set(previousRows.map((row) => row.code));
			return {
				kept: [...current].filter((code) => previous.has(code)).sort(),
				added: [...current].filter((code) => !previous.has(code)).sort(),
				removed: [...previous].filter((code) => !current.has(code)).sort()
			};
		})()
	};
}
// src/metrics/style.ts
/** Absolute size bands on total market cap (亿元): 大盘 ≥ 1000, 中盘 300-1000, 小盘 < 300. */
const SIZE_BANDS = [
	{
		label: "大盘",
		minYi: 1e3
	},
	{
		label: "中盘",
		minYi: 300
	},
	{
		label: "小盘",
		minYi: 0
	}
];
/** Valuation bands on dynamic PE: 深度价值 < 15, 价值 15-25, 均衡 25-40, 成长 ≥ 40. */
const VALUE_BANDS = [
	{
		label: "深度价值",
		maxPe: 15
	},
	{
		label: "价值",
		maxPe: 25
	},
	{
		label: "均衡",
		maxPe: 40
	},
	{
		label: "成长",
		maxPe: Number.POSITIVE_INFINITY
	}
];
/** One hundred million yuan — the market-cap display unit (亿元). */
const YI_YUAN = 1e8;
/** Classify one market cap (yuan) into an absolute size band. */
function sizeBandOf(totalMarketCap) {
	const yi = totalMarketCap / YI_YUAN;
	for (const band of SIZE_BANDS) if (yi >= band.minYi) return band.label;
	return SIZE_BANDS[SIZE_BANDS.length - 1]?.label ?? "小盘";
}
/** Classify one dynamic PE into a valuation band. */
function valueBandOf(peDynamic) {
	for (const band of VALUE_BANDS) if (peDynamic < band.maxPe) return band.label;
	return VALUE_BANDS[VALUE_BANDS.length - 1]?.label ?? "成长";
}
/**
* Attribute the fund's style over the quoted top-10 holdings. Holdings without
* a quote are excluded from the rows and counted in the coverage string.
* @param holdings - current-quarter top-10 rows.
* @param quotes - per-stock valuation quotes keyed by secid.
* @param secidOf - code → secid mapping (injected for tests).
* @returns the style metrics.
*/
function styleMetrics(holdings, quotes, secidOf) {
	const quoted = [];
	for (const holding of holdings) {
		const quote = quotes.rows[secidOf(holding.code)];
		if (quote !== void 0) quoted.push({
			holding,
			quote
		});
	}
	const byCapDesc = [...quoted].sort((a, b) => b.quote.totalMarketCap - a.quote.totalMarketCap);
	const quintileOf = /* @__PURE__ */ new Map();
	byCapDesc.forEach((entry, index) => {
		const quintile = Math.min(5, Math.floor(index * 5 / Math.max(1, byCapDesc.length)) + 1);
		quintileOf.set(entry.holding.code, quintile);
	});
	const rows = quoted.map(({ holding, quote }) => ({
		code: holding.code,
		name: holding.name,
		navPct: holding.navPct,
		marketCapYi: round4(quote.totalMarketCap / YI_YUAN),
		sizeBand: sizeBandOf(quote.totalMarketCap),
		sizeQuintile: quintileOf.get(holding.code) ?? 5,
		valueBand: valueBandOf(quote.peDynamic),
		peDynamic: round4(quote.peDynamic),
		pb: round4(quote.pb)
	}));
	const sizeDistribution = {};
	const valueDistribution = {};
	for (const row of rows) {
		sizeDistribution[row.sizeBand] = round4((sizeDistribution[row.sizeBand] ?? 0) + row.navPct);
		valueDistribution[row.valueBand] = round4((valueDistribution[row.valueBand] ?? 0) + row.navPct);
	}
	return {
		rows,
		sizeDistribution,
		valueDistribution,
		coverage: `${rows.length}/${holdings.length}`
	};
}
// src/metrics/manager.ts
/**
* Fold the manager sources into the profile metrics. History fields stay
* `null` when the F10 manager page is a declared gap — the report section
* renders the gap instead of inventing tenure facts.
* @param summary - the pingzhongdata manager block.
* @param history - the F10 manager history (`null` when a gap).
* @returns the manager metrics.
*/
function managerMetrics(summary, history) {
	const current = history?.tenures.find((tenure) => tenure.end === null) ?? history?.tenures[0] ?? null;
	const managedFunds = history?.managedFunds ?? [];
	const beatPeerCount = history === null ? null : managedFunds.filter((fund) => fund.returnPct > fund.peerAvgPct).length;
	const profitComparison = summary.profitCategories.map((label, index) => {
		const value = summary.profitValues[index];
		return {
			label,
			valuePct: typeof value === "number" && Number.isFinite(value) ? value : null
		};
	});
	return {
		tenureStart: current?.start ?? null,
		tenureDurationText: current?.durationText ?? null,
		tenureReturnPct: current?.returnPct ?? null,
		managedFundCount: history === null ? null : managedFunds.length,
		beatPeerCount,
		profitComparison
	};
}
// src/metrics/benchmark.ts
/**
* Deterministic benchmark/peer comparison: fold the source-published
* profit-comparison triple (任期收益 / 同类平均 / 沪深300) and the manager's
* managed-funds scoreboard into one benchmark block. Pure functions — the
* model never computes a ranking by hand, and every number traces to
* `raw.manager.*` in the sealed snapshot.
* @module dsh-fund-research/metrics/benchmark
*/
/** The published label of the fund's own tenure return in the profit comparison. */
const TENURE_LABEL = "任期收益";
/**
* Build the benchmark/peer comparison from the already-computed manager
* metrics and the manager-history source. The fund's tenure return is the
* baseline; every other profit-comparison entry (同类平均, 沪深300, …) becomes a
* row with the fund's excess return. Peer-rank stats aggregate the published
* per-fund `peerRank`/`peerTotal` values.
* @param history - the F10 manager history (`null` when a gap).
* @param manager - the computed manager metrics.
* @returns the benchmark comparison (rows are empty and peerRank null when sources gap).
*/
function benchmarkMetrics(history, manager) {
	const tenureReturnPct = manager.tenureReturnPct;
	const rows = [];
	for (const entry of manager.profitComparison) {
		if (entry.label === TENURE_LABEL || tenureReturnPct === null || entry.valuePct === null) continue;
		rows.push({
			label: entry.label,
			valuePct: entry.valuePct,
			fundPct: tenureReturnPct,
			excessPct: round4(tenureReturnPct - entry.valuePct)
		});
	}
	const managedFunds = history?.managedFunds ?? [];
	let peerRank = null;
	if (manager.managedFundCount !== null) {
		const ranked = managedFunds.filter((fund) => fund.peerRank > 0 && fund.peerTotal > 0);
		const avgRank = ranked.length > 0 ? round4(ranked.reduce((sum, fund) => sum + fund.peerRank, 0) / ranked.length) : null;
		const avgTotal = ranked.length > 0 ? round4(ranked.reduce((sum, fund) => sum + fund.peerTotal, 0) / ranked.length) : null;
		peerRank = {
			managedFundCount: manager.managedFundCount,
			beatPeerCount: manager.beatPeerCount ?? 0,
			avgRank,
			avgTotal
		};
	}
	return {
		tenureReturnPct,
		rows,
		peerRank
	};
}
// src/sources/snapshot.ts
/**
* Snapshot acquisition: fetch → extract → compute → store, and the offline /
* cache-TTL read paths. A snapshot is the canonical {@link FundSnapshot} —
* raw sections plus deterministic computations plus per-source provenance —
* sealed to the storage domain so offline runs and reproductions never touch
* the network. Offline reads fall back to the newest on-disk `snapshot.json`
* under the report root when the domain holds none.
* @module dsh-fund-research/sources/snapshot
*/
/** Error raised when an offline acquisition finds no stored snapshot. */
var OfflineGapError = class extends Error {
	constructor(code, asOfDate) {
		const cutoff = asOfDate === void 0 ? "" : ` (asOf ${asOfDate})`;
		super(`offline mode: no stored snapshot${cutoff} for fund ${code} in the storage domain or under the report root — run once online first`);
		this.name = "OfflineGapError";
	}
};
/**
* Compute the deterministic metrics over one collected raw snapshot.
* @param raw - the collected raw sections.
* @param riskFreeRate - annual risk-free rate (fraction).
* @returns the computed metrics block.
*/
function computeMetrics(raw, riskFreeRate) {
	const windows = decomposePerformance(raw.navTrend, riskFreeRate);
	const latest = raw.navTrend[raw.navTrend.length - 1];
	if (latest === void 0) throw new SourceParseError("snapshot", "navTrend", "empty NAV series");
	const manager = managerMetrics(raw.manager, raw.managerHistory);
	return {
		performance: {
			latestNav: latest.nav,
			latestDate: dateOf(latest.t),
			windows
		},
		holdings: raw.holdings === null ? null : holdingsMetrics(raw.holdings.rows, raw.holdings.previousRows),
		style: raw.holdings === null || raw.quotes === null ? null : styleMetrics(raw.holdings.rows, raw.quotes, secidOf),
		manager,
		benchmark: benchmarkMetrics(raw.managerHistory, manager)
	};
}
/** The computation-parameter block stamped into every snapshot. */
function computationParameters(riskFreeRate) {
	return {
		riskFreeRate,
		tradingDaysPerYear: 250,
		calendarDaysPerYear: 365
	};
}
/**
* Read the newest on-disk snapshot for one fund under the report root.
* Version directories sort lexicographically (YYYYMMDD-HHmmss), so the last
* one holding a snapshot.json wins. Never throws on a missing root.
* @param reportRoot - the resolved absolute report root.
* @param code - the fund code.
* @param asOf - when set, only snapshots carrying this exact cutoff are returned.
* @param riskFreeRate - when set, only snapshots computed with this exact risk-free rate are returned.
* @returns the parsed snapshot, or `null` when none is on disk.
*/
async function readDiskSnapshot(reportRoot, code, asOf, riskFreeRate) {
	const fundDir = path.join(reportRoot, code);
	let entries;
	try {
		entries = await readdir(fundDir);
	} catch {
		return null;
	}
	for (const entry of [...entries].sort().reverse()) try {
		const text = await readFile(path.join(fundDir, entry, "snapshot.json"), "utf8");
		const parsed = fundSnapshotSchema.parse(JSON.parse(text));
		if (parsed.asOf !== asOf) continue;
		if (riskFreeRate !== void 0 && parsed.parameters.riskFreeRate !== riskFreeRate) continue;
		return parsed;
	} catch {}
	return null;
}
/** Read the stored domain snapshot for one fund (`null` when absent). */
function readDomainSnapshot(store, code) {
	if (store.domain === null) return null;
	return store.domain.table("snapshots").get(code) ?? null;
}
/**
* Persist one snapshot to the storage domain. Persistence failure is logged by
* the caller's context, never silently dropped from the return value — the
* snapshot itself is always returned either way.
* @param store - the acquisition dependencies.
* @param snapshot - the snapshot to store.
*/
async function storeSnapshot(store, snapshot) {
	if (store.domain === null) return;
	await store.domain.table("snapshots").put(snapshot.code, {
		code: snapshot.code,
		storedAt: Date.now(),
		snapshot
	});
}
/**
* Validate an asOf cutoff date and reject future dates loudly. Returns the
* normalized YYYY-MM-DD date, or `undefined` for an empty/unset cutoff.
* @param input - the raw asOfDate argument (ISO 8601 date, or empty).
* @param now - the reference clock for the future-date check (tests inject it).
* @returns the normalized date, or `undefined` for no cutoff.
*/
function parseAsOfDate(input, now = Date.now()) {
	if (input === void 0 || input.trim() === "") return void 0;
	const value = input.trim();
	if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) throw new TypeError(`asOfDate must be an ISO 8601 date (YYYY-MM-DD), got ${JSON.stringify(input)}`);
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year ?? 0, (month ?? 0) - 1, day ?? 0));
	if (date.getUTCFullYear() !== year || date.getUTCMonth() !== (month ?? 0) - 1 || date.getUTCDate() !== day) throw new TypeError(`asOfDate must be a real calendar date, got ${JSON.stringify(input)}`);
	const today = new Date(now).toISOString().slice(0, 10);
	if (value > today) throw new TypeError(`asOfDate must not be in the future, got ${JSON.stringify(input)} (today is ${today})`);
	return value;
}
/**
* Truncate the NAV series to points on or before the asOf cutoff. Only the NAV
* series is cut: holdings, scale, asset allocation, published returns, and
* manager blocks remain collection-day snapshots, and the report's asOf line
* plus risk declaration say so explicitly.
* @param raw - the collected raw sections.
* @param asOfDate - normalized YYYY-MM-DD cutoff.
* @returns the raw sections with the NAV series truncated.
*/
function applyAsOfCutoff(raw, asOfDate) {
	const navTrend = raw.navTrend.filter((point) => dateOf(point.t) <= asOfDate);
	if (navTrend.length < 2) throw new Error(`asOfDate ${asOfDate} leaves fewer than 2 NAV points (${navTrend.length}); cannot compute performance`);
	return {
		...raw,
		navTrend
	};
}
/** Quote facts for a live collection (collector-reported fallback and coverage). */
function quoteFactsOfLive(urls, collected) {
	return {
		primaryUrl: urls.quoteBase,
		fallbackUrl: urls.quoteFallbackBase === "" ? null : urls.quoteFallbackBase,
		fallbackUsed: collected.quoteFallbackUsed,
		requested: collected.quoteCoverage.requested,
		succeeded: collected.quoteCoverage.succeeded
	};
}
/** Quote facts for a reuse path (configured hosts; coverage derived from the snapshot). */
function quoteFactsOfReuse(store, snapshot) {
	return {
		primaryUrl: store.config.quoteBaseUrl,
		fallbackUrl: store.config.quoteFallbackBaseUrl === "" ? null : store.config.quoteFallbackBaseUrl,
		fallbackUsed: false,
		requested: snapshot.raw.holdings?.rows.length ?? 0,
		succeeded: Object.keys(snapshot.raw.quotes?.rows ?? {}).length
	};
}
/**
* Acquire the snapshot for one fund. Offline mode reads the storage domain
* first, then the newest on-disk version snapshot, and fails loud when both
* are empty. Online mode reuses a domain snapshot inside the TTL window and
* otherwise collects every source, computes the metrics, and stores the
* result.
* @param store - the acquisition dependencies.
* @param code - six-digit fund code.
* @param options - offline override, disk fallback root, cancellation, asOf cutoff.
* @returns the snapshot, whether it came from a live fetch, and the discovery record.
*/
async function acquireSnapshot(store, code, options = {}) {
	const offline = options.offline ?? store.config.offline;
	const asOfDate = parseAsOfDate(options.asOfDate);
	const record = readDomainSnapshot(store, code);
	/** Build a reuse result for one already-stored snapshot. */
	const reuse = (snapshot) => ({
		snapshot,
		live: false,
		discovery: buildSourcesDiscovery(snapshot, quoteFactsOfReuse(store, snapshot), Date.now(), false)
	});
	/** A stored snapshot satisfies the asOf cutoff only when it was produced under the same one. */
	const matchesAsOf = (snapshot) => snapshot.asOf === asOfDate;
	/** A cached snapshot is reusable only when it was computed with the configured parameters. */
	const matchesParameters = (snapshot) => snapshot.parameters.riskFreeRate === store.config.riskFreeRate && snapshot.parameters.tradingDaysPerYear === 250;
	if (offline) {
		if (record !== null && matchesAsOf(record.snapshot) && matchesParameters(record.snapshot)) return reuse(record.snapshot);
		if (options.reportRootAbs !== void 0) {
			const disk = await readDiskSnapshot(options.reportRootAbs, code, asOfDate, store.config.riskFreeRate);
			if (disk !== null) return reuse(disk);
		}
		throw new OfflineGapError(code, asOfDate);
	}
	const ttlMs = store.config.cacheTtlHours * 36e5;
	if (record !== null && Date.now() - record.storedAt < ttlMs && matchesAsOf(record.snapshot) && matchesParameters(record.snapshot)) return reuse(record.snapshot);
	const urls = sourceUrls(store.config, code);
	const collected = await collectFund(store.fetcher, urls, code, {
		styleQuotes: store.config.styleQuotes,
		...options.signal === void 0 ? {} : { signal: options.signal }
	});
	const raw = asOfDate === void 0 ? collected.raw : applyAsOfCutoff(collected.raw, asOfDate);
	const snapshot = {
		schema: SNAPSHOT_SCHEMA,
		code,
		name: collected.name,
		fetchedAt: collected.fetchedAt,
		sources: collected.sources,
		raw,
		computed: computeMetrics(raw, store.config.riskFreeRate),
		parameters: computationParameters(store.config.riskFreeRate),
		gaps: collected.gaps,
		...asOfDate === void 0 ? {} : { asOf: asOfDate }
	};
	await storeSnapshot(store, snapshot);
	return {
		snapshot,
		live: true,
		discovery: buildSourcesDiscovery(snapshot, quoteFactsOfLive(urls, collected), Date.now(), true)
	};
}
// src/charts.ts
const WIDTH = 720;
const HEIGHT = 240;
const LEFT = 58;
const TOP = 28;
const PLOT_W = 644;
const PLOT_H = 178;
/** Escape text for XML/SVG. */
function escapeXml(value) {
	const entities = {
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		"\"": "&quot;",
		"'": "&apos;"
	};
	return value.replace(/[&<>"']/gu, (character) => entities[character]);
}
/** Format a number with a fixed number of decimals. */
function number(value, digits = 2) {
	return Number.isFinite(value) ? value.toFixed(digits) : "—";
}
/** Chart frame with title, plot grid and axis captions. */
function frame(title, body, yMin, yMax, yDigits, xLabels, ySuffix = "") {
	const grid = [
		0,
		1,
		2,
		3
	].map((index) => {
		const y = TOP + PLOT_H * index / 3;
		const value = yMax - (yMax - yMin) * index / 3;
		return `<line x1="${LEFT}" x2="702" y1="${y.toFixed(2)}" y2="${y.toFixed(2)}" stroke="#e5e7eb" stroke-width="1" /><text x="50" y="${(y + 4).toFixed(2)}" text-anchor="end" font-size="11" fill="#4b5563">${number(value, yDigits)}${ySuffix}</text>`;
	}).join("");
	const xText = xLabels.length === 0 ? "" : `<text x="${LEFT}" y="232" font-size="11" fill="#4b5563">${escapeXml(xLabels[0] ?? "")}</text><text x="702" y="232" text-anchor="end" font-size="11" fill="#4b5563">${escapeXml(xLabels[xLabels.length - 1] ?? "")}</text>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img"><rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="#ffffff" /><text x="${LEFT}" y="18" font-size="13" font-weight="600" fill="#111827">${escapeXml(title)}</text>` + grid + `<line x1="${LEFT}" y1="${TOP}" x2="${LEFT}" y2="206" stroke="#9ca3af" stroke-width="1" /><line x1="${LEFT}" y1="206" x2="702" y2="206" stroke="#9ca3af" stroke-width="1" />` + body + xText + "</svg>";
}
/** Map a numeric series to an SVG polyline inside the plot. */
function polyline(values, yMin, yMax, stroke) {
	if (values.length === 0) return "";
	const span = yMax - yMin || 1;
	return `<polyline points="${values.map((value, index) => {
		const x = LEFT + PLOT_W * index / Math.max(1, values.length - 1);
		const y = 206 - (value - yMin) / span * PLOT_H;
		return `${x.toFixed(2)},${y.toFixed(2)}`;
	}).join(" ")}" fill="none" stroke="${stroke}" stroke-width="1.8" />`;
}
/** NAV trend chart. */
function navChart(snapshot) {
	const points = snapshot.raw.navTrend;
	if (points.length < 2) return frame("单位净值走势", "<text x=\"360\" y=\"140\" text-anchor=\"middle\" font-size=\"14\" fill=\"#6b7280\">数据不足，无法绘制</text>", 0, 1, 2, []);
	const values = points.map((point) => point.nav);
	const rawMin = Math.min(...values);
	const rawMax = Math.max(...values);
	const padding = (rawMax - rawMin || rawMax || 1) * .06;
	const yMin = Math.max(0, rawMin - padding);
	const yMax = rawMax + padding;
	const xLabels = [dateOf(points[0]?.t ?? 0), dateOf(points[points.length - 1]?.t ?? 0)];
	return frame("单位净值走势", polyline(values, yMin, yMax, "#2563eb"), yMin, yMax, 3, xLabels);
}
/** Drawdown chart: percentage below the running peak. */
function drawdownChart(snapshot) {
	const points = snapshot.raw.navTrend;
	if (points.length < 2) return frame("回撤走势", "<text x=\"360\" y=\"140\" text-anchor=\"middle\" font-size=\"14\" fill=\"#6b7280\">数据不足，无法绘制</text>", -1, 0, 1, [], "%");
	let peak = points[0]?.nav ?? 0;
	const drawdowns = points.map((point) => {
		if (point.nav > peak) peak = point.nav;
		return peak > 0 ? (point.nav - peak) / peak * 100 : 0;
	});
	const rawMin = Math.min(...drawdowns);
	const yMin = Math.min(-1, rawMin * 1.05);
	const xLabels = [dateOf(points[0]?.t ?? 0), dateOf(points[points.length - 1]?.t ?? 0)];
	return frame("回撤走势", polyline(drawdowns, yMin, 0, "#dc2626"), yMin, 0, 1, xLabels, "%");
}
/** Scale-history chart (亿元). */
function scaleChart(snapshot) {
	const values = snapshot.raw.scaleHistory.values;
	const dates = snapshot.raw.scaleHistory.dates;
	if (values.length < 2 || dates.length < 2) return frame("规模变化（亿元）", "<text x=\"360\" y=\"140\" text-anchor=\"middle\" font-size=\"14\" fill=\"#6b7280\">数据不足，无法绘制</text>", 0, 1, 1, []);
	const rawMin = Math.min(...values);
	const rawMax = Math.max(...values);
	const padding = (rawMax - rawMin || rawMax || 1) * .08;
	const yMin = Math.max(0, rawMin - padding);
	const yMax = rawMax + padding;
	return frame("规模变化（亿元）", polyline(values, yMin, yMax, "#0f766e"), yMin, yMax, 1, [dates[0] ?? "", dates[dates.length - 1] ?? ""]);
}
/** Asset-allocation stacked-bar chart for the quarterly history. */
function allocationChart(snapshot) {
	const allocation = snapshot.raw.assetAllocation;
	const count = allocation.dates.length;
	if (count === 0) return frame("资产配置（季度）", "<text x=\"360\" y=\"140\" text-anchor=\"middle\" font-size=\"14\" fill=\"#6b7280\">数据不足，无法绘制</text>", 0, 100, 0, [], "%");
	const scale = (value) => Math.max(0, Math.min(100, value)) / 100 * PLOT_H;
	const step = PLOT_W / Math.max(1, count);
	const barWidth = Math.max(2, step * .68);
	return frame("资产配置（季度）", allocation.dates.map((date, index) => {
		const x = LEFT + index * step + (step - barWidth) / 2;
		let y = 206;
		const stock = scale(allocation.stockPct[index] ?? 0);
		const bond = scale(allocation.bondPct[index] ?? 0);
		const cash = scale(allocation.cashPct[index] ?? 0);
		let shapes = "";
		if (stock > 0) {
			y -= stock;
			shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${stock.toFixed(2)}" fill="#2563eb"><title>${escapeXml(date)} 股票 ${allocation.stockPct[index] ?? 0}%</title></rect>`;
		}
		if (bond > 0) {
			y -= bond;
			shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${bond.toFixed(2)}" fill="#7c3aed"><title>${escapeXml(date)} 债券 ${allocation.bondPct[index] ?? 0}%</title></rect>`;
		}
		if (cash > 0) {
			y -= cash;
			shapes += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${cash.toFixed(2)}" fill="#f59e0b"><title>${escapeXml(date)} 现金 ${allocation.cashPct[index] ?? 0}%</title></rect>`;
		}
		return shapes;
	}).join(""), 0, 100, 0, [allocation.dates[0] ?? "", allocation.dates[count - 1] ?? ""], "%").replace("</svg>", `<g font-size="11" fill="#4b5563"><rect x="300" y="7" width="10" height="10" fill="#2563eb" /><text x="314" y="16">股票</text><rect x="358" y="7" width="10" height="10" fill="#7c3aed" /><text x="372" y="16">债券</text><rect x="416" y="7" width="10" height="10" fill="#f59e0b" /><text x="430" y="16">现金</text></g></svg>`);
}
/** Top-holdings horizontal bar chart. */
function holdingsChart(snapshot) {
	const rows = snapshot.raw.holdings?.rows ?? [];
	if (rows.length === 0) return frame("前十大重仓", "<text x=\"360\" y=\"140\" text-anchor=\"middle\" font-size=\"14\" fill=\"#6b7280\">数据缺口：无持仓明细</text>", 0, 1, 2, []);
	const height = 46 + rows.length * 24;
	const left = 170;
	const plotWidth = 480;
	const maxPct = Math.max(...rows.map((row) => row.navPct), 1);
	const bars = rows.map((row, index) => {
		const y = 32 + index * 24;
		const width = row.navPct / maxPct * plotWidth;
		return `<text x="162" y="${y + 14}" text-anchor="end" font-size="11" fill="#374151">${escapeXml(`${row.name}（${row.code}）`)}</text><rect x="${left}" y="${y}" width="${width.toFixed(2)}" height="16" fill="#2563eb" rx="2"><title>${escapeXml(row.name)} ${row.navPct}%</title></rect><text x="${(left + width + 6).toFixed(2)}" y="${y + 13}" font-size="11" fill="#374151">${row.navPct}%</text>`;
	}).join("");
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img"><rect x="0" y="0" width="${WIDTH}" height="${height}" fill="#ffffff" /><text x="18" y="18" font-size="13" font-weight="600" fill="#111827">前十大重仓（占净值比例）</text>` + bars + "</svg>";
}
/**
* Build the deterministic chart set for one snapshot. Missing source sections
* produce explicitly labelled placeholder SVGs rather than invented data.
* @param snapshot - the sealed fund snapshot.
* @returns chart files with hashes.
*/
function buildCharts(snapshot) {
	return [
		{
			file: "charts/nav.svg",
			svg: navChart(snapshot)
		},
		{
			file: "charts/drawdown.svg",
			svg: drawdownChart(snapshot)
		},
		{
			file: "charts/scale.svg",
			svg: scaleChart(snapshot)
		},
		{
			file: "charts/allocation.svg",
			svg: allocationChart(snapshot)
		},
		{
			file: "charts/holdings.svg",
			svg: holdingsChart(snapshot)
		}
	].map((chart) => ({
		...chart,
		sha256: sha256Of(chart.svg)
	}));
}
// src/report.ts
/**
* Versioned report assembly: fold one snapshot into the Markdown research
* report (概览 / 业绩拆解 / 持仓穿透 / 风格归因 / 经理画像 / 风险与缺口声明 /
* 免责声明 / 附录), collecting one traceability-table row per key number, then
* seal `snapshot.json` + `report.md` + `manifest.json` into
* `{reportRoot}/{code}/{YYYYMMDD-HHmmss}/`. Data gaps render as explicit
* section-level declarations; no number outside the snapshot ever appears.
* @module dsh-fund-research/report
*/
/** All report section ids in default order. */
const ALL_SECTIONS = [
	"overview",
	"performance",
	"holdings",
	"style",
	"manager",
	"benchmark",
	"risk",
	"disclaimer",
	"appendix"
];
/** The compliance disclaimer rendered into every report and echoed in tool descriptions. */
const DISCLAIMER = "本报告由 dsh-fund-research 基于公开数据自动生成，仅供研究参考，不构成任何投资建议。数据可能存在滞后或缺漏，据此操作风险自负。";
const DRAFT_WATERMARK = "DRAFT — UNREVIEWED";
const AI_ASSISTED_NOTICE = "AI 辅助生成 · 未经投研合规复核，仅供内部研究参考";
/**
* Apply the mandatory WP-04b draft watermark unless a verified host-side
* non-LLM release token is presented. Any LLM-forged `confirmedBy` field is ignored.
*/
function applyDraftWatermark(markdown, options = {}) {
	if (typeof options.hostReleaseToken === "string" && options.hostReleaseToken.length >= 16 && options.hostReleaseToken === options.expectedHostReleaseToken) return {
		watermarked: false,
		markdown
	};
	return {
		watermarked: true,
		markdown: `> **[${DRAFT_WATERMARK}]** ${AI_ASSISTED_NOTICE}\n\n${markdown}`
	};
}
/** Format one percent number for the report body (the exact snapshot value). */
function pct$2(value) {
	return `${value}%`;
}
/** Format epoch milliseconds as YYYY-MM-DD (UTC). */
function ymd(t) {
	return new Date(t).toISOString().slice(0, 10);
}
/** Trace-row factory with the default exact-match tolerance. */
function trace(id, label, value, path_, tolerance = 0) {
	return {
		id,
		label,
		value,
		path: path_,
		tolerance
	};
}
/** Build the 概览 section. */
function buildOverview(snapshot) {
	const { raw, computed } = snapshot;
	const lastNavIndex = raw.navTrend.length - 1;
	const lastScaleIndex = raw.scaleHistory.values.length - 1;
	const traces = [
		trace("overview.latestNav", "最新单位净值", computed.performance.latestNav, `raw.navTrend[${lastNavIndex}].nav`),
		trace("overview.year1Return", "近1年收益率（源发布值）", raw.returns.year1, "raw.returns.year1"),
		trace("overview.manager", "基金经理", raw.manager.name, "raw.manager.name")
	];
	const lines = [
		`# ${snapshot.name}（${snapshot.code}）研究报告`,
		"",
		`- 数据截止：净值 ${computed.performance.latestDate}；采集时间 ${ymd(snapshot.fetchedAt)}（asOf 逐源见附录）`,
		...snapshot.asOf === void 0 ? [] : [`- asOf 截点：净值序列仅按 ${snapshot.asOf} 截断；持仓、规模、资产配置、发布口径收益与经理信息为采集日快照，可能晚于截点`],
		`- 最新单位净值：**${computed.performance.latestNav}**（${computed.performance.latestDate}）`,
		`- 近1年收益率（数据源发布口径）：**${raw.returns.year1}%**`
	];
	if (lastScaleIndex >= 0) {
		traces.push(trace("overview.scale", "最新规模（亿元）", raw.scaleHistory.values[lastScaleIndex] ?? 0, `raw.scaleHistory.values[${lastScaleIndex}]`));
		lines.push(`- 最新规模：**${raw.scaleHistory.values[lastScaleIndex]} 亿元**（${raw.scaleHistory.dates[lastScaleIndex]}）`);
	}
	traces.push(trace("overview.stockPct", "最新股票仓位占净比", raw.assetAllocation.stockPct[raw.assetAllocation.stockPct.length - 1] ?? 0, `raw.assetAllocation.stockPct[${raw.assetAllocation.stockPct.length - 1}]`));
	traces.push(trace("overview.bondPct", "最新债券仓位占净比", raw.assetAllocation.bondPct[raw.assetAllocation.bondPct.length - 1] ?? 0, `raw.assetAllocation.bondPct[${raw.assetAllocation.bondPct.length - 1}]`), trace("overview.cashPct", "最新现金仓位占净比", raw.assetAllocation.cashPct[raw.assetAllocation.cashPct.length - 1] ?? 0, `raw.assetAllocation.cashPct[${raw.assetAllocation.cashPct.length - 1}]`), trace("overview.feeRate", "申购费率", raw.fees.rate, "raw.fees.rate"), trace("overview.feeSourceRate", "原申购费率", raw.fees.sourceRate, "raw.fees.sourceRate"), trace("overview.minSubscription", "最小申购金额", raw.fees.minSubscription, "raw.fees.minSubscription"), trace("overview.managerWorkTime", "经理从业年限", raw.manager.workTime, "raw.manager.workTime"), trace("overview.managerFundSize", "经理在管规模", raw.manager.fundSize, "raw.manager.fundSize"));
	lines.push(`- 基金经理：**${raw.manager.name}**（从业 ${raw.manager.workTime}，在管 ${raw.manager.fundSize}）`, `- 最新资产配置：股票 ${raw.assetAllocation.stockPct[raw.assetAllocation.stockPct.length - 1]}% / 债券 ${raw.assetAllocation.bondPct[raw.assetAllocation.bondPct.length - 1]}% / 现金 ${raw.assetAllocation.cashPct[raw.assetAllocation.cashPct.length - 1]}%（${raw.assetAllocation.dates[raw.assetAllocation.dates.length - 1]}）`, `- 费率：申购费 ${raw.fees.rate}%（原价 ${raw.fees.sourceRate}%），最小申购 ${raw.fees.minSubscription} 元`);
	if (raw.holdings !== null && raw.holdings.rows.length >= 3) {
		const top3 = raw.holdings.rows.slice(0, 3).map((row) => `${row.name} ${row.navPct}%`).join("、");
		lines.push(`- 前三大重仓：${top3}（${raw.holdings.asOf}）`);
	}
	if (raw.performanceEvaluation.avr !== "") {
		lines.push(`- 数据源评价（发布口径）：综合 ${raw.performanceEvaluation.avr}（${raw.performanceEvaluation.categories.map((category, index) => `${category} ${raw.performanceEvaluation.data[index] ?? "?"}`).join("，")}）`);
		traces.push(trace("overview.performanceEvaluation.avr", "数据源评价综合", raw.performanceEvaluation.avr, "raw.performanceEvaluation.avr"));
		raw.performanceEvaluation.data.forEach((value, index) => {
			traces.push(trace(`overview.performanceEvaluation.data[${index}]`, `数据源评价·${raw.performanceEvaluation.categories[index] ?? index}`, value, `raw.performanceEvaluation.data[${index}]`));
		});
	}
	if (raw.scaleHistory.dates.length > 0 || raw.assetAllocation.dates.length > 0) {
		lines.push("", "### 规模与仓位趋势", "");
		const scaleCount = raw.scaleHistory.dates.length;
		if (scaleCount > 0) {
			lines.push("| 报告期 | 规模（亿） | 股票% | 债券% | 现金% |", "|---|---|---|---|---|");
			for (let index = Math.max(0, scaleCount - 4); index < scaleCount; index++) {
				const date = raw.scaleHistory.dates[index] ?? "";
				const scale = raw.scaleHistory.values[index];
				const allocationIndex = raw.assetAllocation.dates.indexOf(date);
				const stock = allocationIndex < 0 ? null : raw.assetAllocation.stockPct[allocationIndex];
				const bond = allocationIndex < 0 ? null : raw.assetAllocation.bondPct[allocationIndex];
				const cash = allocationIndex < 0 ? null : raw.assetAllocation.cashPct[allocationIndex];
				lines.push(`| ${date} | ${scale ?? "—"} | ${stock ?? "—"} | ${bond ?? "—"} | ${cash ?? "—"} |`);
				if (scale !== void 0) traces.push(trace(`overview.scaleHistory[${index}]`, `规模历史·${date}`, scale, `raw.scaleHistory.values[${index}]`));
				if (allocationIndex >= 0) {
					if (stock !== void 0 && stock !== null) traces.push(trace(`overview.assetAllocation.stockPct[${allocationIndex}]`, `股票仓位·${date}`, stock, `raw.assetAllocation.stockPct[${allocationIndex}]`));
					if (bond !== void 0 && bond !== null) traces.push(trace(`overview.assetAllocation.bondPct[${allocationIndex}]`, `债券仓位·${date}`, bond, `raw.assetAllocation.bondPct[${allocationIndex}]`));
					if (cash !== void 0 && cash !== null) traces.push(trace(`overview.assetAllocation.cashPct[${allocationIndex}]`, `现金仓位·${date}`, cash, `raw.assetAllocation.cashPct[${allocationIndex}]`));
				}
			}
			lines.push("", "![规模变化](charts/scale.svg)");
		}
		if (raw.assetAllocation.dates.length > 0) lines.push("", "![资产配置](charts/allocation.svg)");
		lines.push("", "注：规模与资产配置为数据源季度披露口径；图表由封存的 snapshot.json 确定性生成，未做插值或估算。");
	}
	return {
		id: "overview",
		markdown: lines.join("\n"),
		traces
	};
}
/** Build the 业绩拆解 section. */
function buildPerformance(snapshot) {
	const { computed } = snapshot;
	const traces = [];
	const lines = [
		"## 业绩拆解",
		"",
		`基于日净值序列（${snapshot.raw.navTrend.length} 个交易日，${snapshot.raw.navTrend[0] !== void 0 ? ymd(snapshot.raw.navTrend[0].t) : "?"} 起）的确定性计算；口径见附录。`,
		"",
		"| 区间 | 起止 | 交易日数 | 区间收益 | 年化收益 | 年化波动率 | 最大回撤 | Sharpe |",
		"|---|---|---|---|---|---|---|---|"
	];
	computed.performance.windows.forEach((window, index) => {
		lines.push(`| ${window.label} | ${window.start} ~ ${window.end} | ${window.days} | ${pct$2(window.periodReturnPct)} | ${pct$2(window.annualizedReturnPct)} | ${pct$2(window.volatilityPct)} | ${pct$2(window.maxDrawdownPct)}（${window.maxDrawdownPeak}→${window.maxDrawdownTrough}） | ${window.sharpe} |`);
		traces.push(trace(`performance.windows[${index}].periodReturnPct`, `${window.label}区间收益`, window.periodReturnPct, `computed.performance.windows[${index}].periodReturnPct`), trace(`performance.windows[${index}].annualizedReturnPct`, `${window.label}年化收益`, window.annualizedReturnPct, `computed.performance.windows[${index}].annualizedReturnPct`), trace(`performance.windows[${index}].volatilityPct`, `${window.label}年化波动率`, window.volatilityPct, `computed.performance.windows[${index}].volatilityPct`), trace(`performance.windows[${index}].maxDrawdownPct`, `${window.label}最大回撤`, window.maxDrawdownPct, `computed.performance.windows[${index}].maxDrawdownPct`), trace(`performance.windows[${index}].sharpe`, `${window.label}Sharpe`, window.sharpe, `computed.performance.windows[${index}].sharpe`));
	});
	lines.push("", `无风险利率取 ${snapshot.parameters.riskFreeRate}（配置项），波动率年化系数 √${snapshot.parameters.tradingDaysPerYear}。`);
	lines.push("", "![净值走势](charts/nav.svg)", "", "![回撤走势](charts/drawdown.svg)");
	traces.push(trace("performance.riskFreeRate", "无风险利率", snapshot.parameters.riskFreeRate, "parameters.riskFreeRate"), trace("performance.tradingDaysPerYear", "年化交易日系数", snapshot.parameters.tradingDaysPerYear, "parameters.tradingDaysPerYear"));
	return {
		id: "performance",
		markdown: lines.join("\n"),
		traces
	};
}
/** Build the 持仓穿透 section (gap-aware). */
function buildHoldings(snapshot) {
	const traces = [];
	if (snapshot.raw.holdings === null || computedHoldingsAbsent(snapshot)) return {
		id: "holdings",
		markdown: "## 持仓穿透\n\n**数据缺口**：持仓明细数据源本次不可用（来源 fundf10.eastmoney.com F10 持仓页），本版不产出持仓分析，不编造。",
		traces
	};
	const holdings = snapshot.raw.holdings;
	const metrics = snapshot.computed.holdings;
	if (metrics === null) throw new Error("holdings metrics absent despite raw holdings");
	const lines = [
		"## 持仓穿透",
		"",
		`截止 ${holdings.asOf} 的前十大重仓（来源：天天基金 F10）：`,
		"",
		"| 序号 | 代码 | 名称 | 占净值比例 | 持仓市值（万元） |",
		"|---|---|---|---|---|"
	];
	holdings.rows.forEach((row, index) => {
		lines.push(`| ${row.rank} | ${row.code} | ${row.name} | ${pct$2(row.navPct)} | ${row.marketValue10k} |`);
		traces.push(trace(`holdings.rows[${index}].rank`, `持仓排名·${row.code}`, row.rank, `raw.holdings.rows[${index}].rank`), trace(`holdings.rows[${index}].navPct`, `占净值比例·${row.code}`, row.navPct, `raw.holdings.rows[${index}].navPct`), trace(`holdings.rows[${index}].marketValue10k`, `持仓市值·${row.code}`, row.marketValue10k, `raw.holdings.rows[${index}].marketValue10k`));
	});
	traces.push(trace("holdings.top10Pct", "前十大重仓合计占比", metrics.top10Pct, "computed.holdings.top10Pct"), trace("holdings.top3Pct", "前三大重仓合计占比", metrics.top3Pct, "computed.holdings.top3Pct"), trace("holdings.hhi", "持仓集中度 HHI", metrics.hhi, "computed.holdings.hhi"));
	lines.push("", `- 前十大合计占净值 **${pct$2(metrics.top10Pct)}**，前三大合计 **${pct$2(metrics.top3Pct)}**`, `- 持仓集中度（HHI，权重平方和×10000 口径的百分权重形式）：**${metrics.hhi}**`);
	const industries = Object.entries(metrics.industryPct).sort((a, b) => b[1] - a[1]);
	if (industries.length > 0) {
		lines.push("", "行业分布（按重仓股市值权重，本地映射表口径）：", "", "| 行业 | 合计占净值比例 |", "|---|---|");
		for (const [industry, value] of industries) {
			lines.push(`| ${industry} | ${pct$2(value)} |`);
			traces.push(trace(`holdings.industryPct.${industry}`, `行业分布·${industry}`, value, `computed.holdings.industryPct.${industry}`));
		}
	}
	if (metrics.quarterCompare !== null && holdings.previousAsOf !== null) {
		const compare = metrics.quarterCompare;
		lines.push("", `与上期（${holdings.previousAsOf}）对比：新晋 ${compare.added.length === 0 ? "无" : compare.added.join("、")}；剔除 ${compare.removed.length === 0 ? "无" : compare.removed.join("、")}；留存 ${compare.kept.length} 只。`);
	} else lines.push("", "上期持仓：数据源未提供可对比的上期明细，本版缺口。");
	lines.push("", "![前十大重仓](charts/holdings.svg)");
	return {
		id: "holdings",
		markdown: lines.join("\n"),
		traces
	};
}
/** Whether the holdings section must degrade despite raw rows (defensive). */
function computedHoldingsAbsent(snapshot) {
	return snapshot.computed.holdings === null;
}
/** Build the 风格归因 section (gap-aware). */
function buildStyle(snapshot) {
	if (snapshot.computed.style === null) return {
		id: "style",
		markdown: "## 风格归因（简版）\n\n**数据缺口**：个股估值快照本次不可用（或被 styleQuotes: false 关闭），本版不产出风格归因，不编造。",
		traces: []
	};
	const style = snapshot.computed.style;
	const traces = [];
	const lines = [
		"## 风格归因（简版，估算口径）",
		"",
		`基于前十大重仓股的市值/估值特征（覆盖 ${style.coverage} 只；固定分档近似，无全市场分位数据，方法论见 skill 与下方口径说明）：`,
		"",
		"| 代码 | 名称 | 占净值 | 总市值（亿） | 规模分档 | 规模分位（持仓内） | PE（动态） | PB | 估值分档 |",
		"|---|---|---|---|---|---|---|---|---|"
	];
	style.rows.forEach((row, index) => {
		lines.push(`| ${row.code} | ${row.name} | ${pct$2(row.navPct)} | ${row.marketCapYi} | ${row.sizeBand} | 第${row.sizeQuintile}分位 | ${row.peDynamic} | ${row.pb} | ${row.valueBand} |`);
		traces.push(trace(`style.rows[${index}].navPct`, `占净值·${row.code}`, row.navPct, `computed.style.rows[${index}].navPct`), trace(`style.rows[${index}].marketCapYi`, `总市值·${row.code}`, row.marketCapYi, `computed.style.rows[${index}].marketCapYi`), trace(`style.rows[${index}].sizeQuintile`, `规模分位·${row.code}`, row.sizeQuintile, `computed.style.rows[${index}].sizeQuintile`), trace(`style.rows[${index}].peDynamic`, `动态PE·${row.code}`, row.peDynamic, `computed.style.rows[${index}].peDynamic`), trace(`style.rows[${index}].pb`, `PB·${row.code}`, row.pb, `computed.style.rows[${index}].pb`));
	});
	traces.push(trace("style.coverage", "估值覆盖持仓数", style.coverage, "computed.style.coverage"));
	lines.push("", "规模分布（权重合计）：" + Object.entries(style.sizeDistribution).map(([band, value]) => `${band} ${pct$2(value)}`).join("，"));
	lines.push("估值分布（权重合计）：" + Object.entries(style.valueDistribution).map(([band, value]) => `${band} ${pct$2(value)}`).join("，"));
	for (const [band, value] of Object.entries(style.sizeDistribution)) traces.push(trace(`style.sizeDistribution.${band}`, `规模分布·${band}`, value, `computed.style.sizeDistribution.${band}`));
	for (const [band, value] of Object.entries(style.valueDistribution)) traces.push(trace(`style.valueDistribution.${band}`, `估值分布·${band}`, value, `computed.style.valueDistribution.${band}`));
	lines.push("", "口径说明：规模分档为固定阈值（大盘≥1000亿、中盘300-1000亿、小盘<300亿）；规模分位为前十大持仓内市值降序五分位；估值分档按动态 PE（深度价值<15、价值15-25、均衡25-40、成长≥40）。均为估算口径。");
	return {
		id: "style",
		markdown: lines.join("\n"),
		traces
	};
}
/** Build the 经理画像 section (gap-aware). */
function buildManager(snapshot) {
	const { raw, computed } = snapshot;
	const traces = [];
	const lines = ["## 经理画像", ""];
	lines.push(`- 现任经理：**${raw.manager.name}**（星级 ${raw.manager.star}，从业 ${raw.manager.workTime}，在管规模 ${raw.manager.fundSize}）`, `- 经理评分：综合 ${raw.manager.powerAvr}（${raw.manager.powerCategories.map((category, index) => `${category} ${raw.manager.powerData[index] ?? "?"}`).join("，")}；截止 ${raw.manager.powerAsOf}）`);
	traces.push(trace("manager.powerAvr", "经理综合评分", raw.manager.powerAvr, "raw.manager.powerAvr"));
	traces.push(trace("manager.star", "经理星级", raw.manager.star, "raw.manager.star"), trace("manager.workTime", "经理从业年限", raw.manager.workTime, "raw.manager.workTime"), trace("manager.fundSize", "经理在管规模", raw.manager.fundSize, "raw.manager.fundSize"), ...raw.manager.powerData.map((value, index) => trace(`manager.powerData[${index}]`, `经理评分·${raw.manager.powerCategories[index] ?? index}`, value, `raw.manager.powerData[${index}]`)));
	if (computed.manager.profitComparison.length > 0) {
		lines.push("- 盈利对比（数据源发布口径，截止 " + raw.manager.profitAsOf + "）：" + computed.manager.profitComparison.map((entry) => `${entry.label} ${entry.valuePct === null ? "N/A（数据源未给出）" : pct$2(entry.valuePct)}`).join("，"));
		computed.manager.profitComparison.forEach((entry) => {
			if (entry.valuePct === null) return;
			const sourceIndex = raw.manager.profitCategories.indexOf(entry.label);
			if (sourceIndex < 0) return;
			traces.push(trace(`manager.profitComparison.${entry.label}`, `盈利对比·${entry.label}`, entry.valuePct, `raw.manager.profitValues[${sourceIndex}]`));
		});
	}
	if (computed.manager.tenureStart === null) lines.push("", "**数据缺口**：本基金任职沿革数据源（F10 经理页）本次不可用，任职起始/任期回报不编造。");
	else {
		lines.push("", `- 本基金任职起始：**${computed.manager.tenureStart}**（任期 ${computed.manager.tenureDurationText ?? "?"}）`, `- 本基金任期回报：**${pct$2(computed.manager.tenureReturnPct ?? 0)}**（数据源发布口径）`, `- 历任管理基金 ${computed.manager.managedFundCount ?? 0} 只，其中 ${computed.manager.beatPeerCount ?? 0} 只任期回报跑赢同类平均（同类分位由数据源按只给出，见快照 raw.managerHistory.managedFunds）。`);
		traces.push(trace("manager.tenureStart", "本基金任职起始", computed.manager.tenureStart, "computed.manager.tenureStart"), trace("manager.tenureReturnPct", "本基金任期回报", computed.manager.tenureReturnPct ?? 0, "computed.manager.tenureReturnPct"), ...computed.manager.tenureDurationText === null ? [] : [trace("manager.tenureDurationText", "本基金任职时长", computed.manager.tenureDurationText, "computed.manager.tenureDurationText")], ...computed.manager.managedFundCount === null ? [] : [trace("manager.managedFundCount", "历任管理基金数", computed.manager.managedFundCount, "computed.manager.managedFundCount")], ...computed.manager.beatPeerCount === null ? [] : [trace("manager.beatPeerCount", "跑赢同类平均只数", computed.manager.beatPeerCount, "computed.manager.beatPeerCount")]);
	}
	if (raw.managerHistory !== null) {
		const tenures = raw.managerHistory.tenures;
		if (tenures.length > 0) {
			lines.push("", "### 历任经理（数据源发布）", "", "| 起始 | 终止 | 经理 | 任期 | 任期回报 |", "|---|---|---|---|---|");
			tenures.forEach((tenure, index) => {
				lines.push(`| ${tenure.start} | ${tenure.end ?? "至今"} | ${tenure.managers.join("、")} | ${tenure.durationText} | ${pct$2(tenure.returnPct)} |`);
				traces.push(trace(`manager.tenures[${index}].start`, `历任经理起始·${index + 1}`, tenure.start, `raw.managerHistory.tenures[${index}].start`), ...tenure.end === null ? [] : [trace(`manager.tenures[${index}].end`, `历任经理终止·${index + 1}`, tenure.end, `raw.managerHistory.tenures[${index}].end`)], trace(`manager.tenures[${index}].durationText`, `历任经理任期·${index + 1}`, tenure.durationText, `raw.managerHistory.tenures[${index}].durationText`), trace(`manager.tenures[${index}].returnPct`, `历任经理任期回报·${index + 1}`, tenure.returnPct, `raw.managerHistory.tenures[${index}].returnPct`));
			});
		}
		const managed = raw.managerHistory.managedFunds;
		if (managed.length > 0) {
			lines.push("", "### 在管基金（数据源发布）", "", "| 代码 | 名称 | 类型 | 起始 | 终止 | 任期 | 任期回报 | 同类平均 | 同类排名 |", "|---|---|---|---|---|---|---|---|---|");
			managed.forEach((fund, index) => {
				lines.push(`| ${fund.code} | ${fund.name} | ${fund.fundType} | ${fund.start} | ${fund.end ?? "至今"} | ${fund.durationText} | ${pct$2(fund.returnPct)} | ${pct$2(fund.peerAvgPct)} | ${fund.peerRank}/${fund.peerTotal} |`);
				traces.push(trace(`manager.managedFunds[${index}].start`, `在管基金起始·${index + 1}`, fund.start, `raw.managerHistory.managedFunds[${index}].start`), ...fund.end === null ? [] : [trace(`manager.managedFunds[${index}].end`, `在管基金终止·${index + 1}`, fund.end, `raw.managerHistory.managedFunds[${index}].end`)], trace(`manager.managedFunds[${index}].durationText`, `在管基金任期·${index + 1}`, fund.durationText, `raw.managerHistory.managedFunds[${index}].durationText`), trace(`manager.managedFunds[${index}].returnPct`, `在管基金任期回报·${index + 1}`, fund.returnPct, `raw.managerHistory.managedFunds[${index}].returnPct`), trace(`manager.managedFunds[${index}].peerAvgPct`, `在管基金同类平均·${index + 1}`, fund.peerAvgPct, `raw.managerHistory.managedFunds[${index}].peerAvgPct`), trace(`manager.managedFunds[${index}].peerRank`, `在管基金同类排名·${index + 1}`, fund.peerRank, `raw.managerHistory.managedFunds[${index}].peerRank`), trace(`manager.managedFunds[${index}].peerTotal`, `在管基金同类总数·${index + 1}`, fund.peerTotal, `raw.managerHistory.managedFunds[${index}].peerTotal`));
			});
		}
	}
	return {
		id: "manager",
		markdown: lines.join("\n"),
		traces
	};
}
/** Build the 同类/指数基准对比 section (gap-aware). */
function buildBenchmark(snapshot) {
	const benchmark = snapshot.computed.benchmark;
	const traces = [];
	const missingBenchmarks = snapshot.raw.manager.profitCategories.filter((label, index) => {
		if (label === "任期收益") return false;
		const value = snapshot.raw.manager.profitValues[index];
		return typeof value !== "number" || !Number.isFinite(value);
	});
	if (benchmark.rows.length === 0 && benchmark.peerRank === null) return {
		id: "benchmark",
		markdown: `## 同类/指数基准对比\n\n**数据缺口**：本次采集未取得可用的同类平均/指数基准或经理在管基金排行（来源基金详情与 F10 经理页），本版不产出基准对比，不编造。${missingBenchmarks.length > 0 ? `（${missingBenchmarks.join("、")} 的发布值缺失，未以 0 填充。）` : ""}`,
		traces
	};
	const lines = ["## 同类/指数基准对比", ""];
	if (missingBenchmarks.length > 0) lines.push(`**数据缺口**：${missingBenchmarks.join("、")} 的发布值缺失，未生成对应的基准对比行（不以 0 填充）。`, "");
	if (benchmark.tenureReturnPct === null) lines.push("**数据缺口**：本基金任职沿革数据源本次不可用，任职区间基准对比不编造。");
	else if (benchmark.rows.length > 0) {
		lines.push(`本基金任职回报 **${pct$2(benchmark.tenureReturnPct)}**（数据源发布口径）与同类/指数基准对比如下：`, "", "| 基准 | 基准回报 | 本基金回报 | 超额（百分点） |", "|---|---|---|---|");
		benchmark.rows.forEach((row, index) => {
			lines.push(`| ${row.label} | ${pct$2(row.valuePct)} | ${pct$2(row.fundPct)} | ${row.excessPct >= 0 ? "+" : ""}${row.excessPct.toFixed(2)} |`);
			traces.push(trace(`benchmark.rows[${index}].valuePct`, `基准回报·${row.label}`, row.valuePct, `computed.benchmark.rows[${index}].valuePct`), trace(`benchmark.rows[${index}].fundPct`, `本基金回报·${row.label}`, row.fundPct, `computed.benchmark.rows[${index}].fundPct`), trace(`benchmark.rows[${index}].excessPct`, `超额收益·${row.label}`, row.excessPct, `computed.benchmark.rows[${index}].excessPct`));
		});
	}
	if (benchmark.peerRank !== null) {
		lines.push("", `- 同类排名（经理在管基金，按只由数据源给出）：在管 ${benchmark.peerRank.managedFundCount} 只，其中 ${benchmark.peerRank.beatPeerCount} 只任期回报跑赢同类平均。`, benchmark.peerRank.avgRank === null ? "- 有排名的同类排名与同类规模：数据源未给出可用的按只排名。" : `- 平均同类排名：**${benchmark.peerRank.avgRank}** / 平均同类规模 **${benchmark.peerRank.avgTotal}** 只（有排名的基金口径）。`);
		traces.push(trace("benchmark.peerRank.beatPeerCount", "跑赢同类平均只数", benchmark.peerRank.beatPeerCount, "computed.benchmark.peerRank.beatPeerCount"), trace("benchmark.peerRank.managedFundCount", "在管基金只数", benchmark.peerRank.managedFundCount, "computed.benchmark.peerRank.managedFundCount"));
		if (benchmark.peerRank.avgRank !== null) {
			traces.push(trace("benchmark.peerRank.avgRank", "平均同类排名", benchmark.peerRank.avgRank, "computed.benchmark.peerRank.avgRank"));
			if (benchmark.peerRank.avgTotal !== null) traces.push(trace("benchmark.peerRank.avgTotal", "平均同类规模", benchmark.peerRank.avgTotal, "computed.benchmark.peerRank.avgTotal"));
		}
	}
	return {
		id: "benchmark",
		markdown: lines.join("\n"),
		traces
	};
}
/** Build the 风险与缺口声明 section. */
function buildRisk(snapshot) {
	const gapLines = snapshot.gaps.length === 0 ? ["本次采集无数据源缺口。"] : snapshot.gaps.map((gap) => `- 缺口：${gap}（对应章节已声明，未编造）`);
	return {
		id: "risk",
		markdown: [
			"## 风险与缺口声明",
			"",
			"- 历史业绩不预示未来表现；净值序列未含申赎费用影响。",
			"- 持仓明细为季度披露口径，存在披露滞后；日内仓位为估算。",
			...snapshot.asOf === void 0 ? [] : [`- asOf 截点 ${snapshot.asOf}：仅净值序列按该日期截断；持仓、规模、资产配置、发布口径收益与经理信息仍为采集日（${ymd(snapshot.fetchedAt)}）快照，可能晚于截点，历史回看时请自行核对时点。`],
			...gapLines,
			"",
			"数据源（逐源 asOf 与哈希见附录与 manifest）：",
			`- pingzhongdata：${snapshot.sources.pingzhongdata.ok ? "OK" : `失败（${snapshot.sources.pingzhongdata.error ?? "?"}）`} ${snapshot.sources.pingzhongdata.url}`,
			`- F10 持仓：${snapshot.sources.holdings.ok ? "OK" : `失败（${snapshot.sources.holdings.error ?? "?"}）`} ${snapshot.sources.holdings.url}`,
			`- F10 经理：${snapshot.sources.managerHistory.ok ? "OK" : `失败（${snapshot.sources.managerHistory.error ?? "?"}）`} ${snapshot.sources.managerHistory.url}`,
			`- 个股估值：${snapshot.sources.quotes.ok ? "OK" : `缺口/部分（${snapshot.sources.quotes.error ?? "?"}）`} ${snapshot.sources.quotes.url}`
		].join("\n"),
		traces: []
	};
}
/** Build the 免责声明 section. */
function buildDisclaimer() {
	return {
		id: "disclaimer",
		markdown: `## 免责声明\n\n${DISCLAIMER}`,
		traces: []
	};
}
/** All section builders in default order (appendix excluded — assembled after verification). */
const SECTION_BUILDERS = {
	overview: buildOverview,
	performance: buildPerformance,
	holdings: buildHoldings,
	style: buildStyle,
	manager: buildManager,
	benchmark: buildBenchmark,
	risk: buildRisk,
	disclaimer: buildDisclaimer
};
/**
* Assemble the report body (every requested section except the appendix).
* @param snapshot - the fund snapshot.
* @param sections - section ids to render (defaults to all).
* @returns the body markdown and the citations to verify before sealing.
*/
function buildBody(snapshot, sections) {
	const wanted = sections ?? ALL_SECTIONS.filter((id) => id !== "appendix");
	const markdown = [];
	const citations = [];
	const rendered = [];
	for (const id of wanted) {
		if (id === "appendix") continue;
		const builder = SECTION_BUILDERS[id];
		const built = builder(snapshot);
		markdown.push(built.markdown);
		citations.push(...built.traces);
		rendered.push(id);
	}
	return {
		markdown: markdown.join("\n\n"),
		citations,
		renderedSections: rendered
	};
}
/**
* Assemble the 附录（数字回溯表）from the verified citations. Every key number
* in the report maps to one row: report value ↔ snapshot JSON path ↔ verdict.
* @param citations - the citations with verdicts filled in.
* @param outcome - the verification outcome (engine + verdicts).
* @param snapshot - the fund snapshot.
* @param discovery - the data-source discovery record (appended as 数据源与缺口声明).
* @returns the appendix markdown.
*/
function assembleAppendix(citations, outcome, snapshot, discovery) {
	const lines = [
		"## 附录：数字回溯表",
		"",
		`核查引擎：${outcome.engine}。报告中每个关键数字 ↔ 快照 JSON 路径 ↔ 核查结论：`,
		"",
		"| 数字 | 报告值 | 快照路径 | 结论 | 说明 |",
		"|---|---|---|---|---|"
	];
	const byId = new Map(outcome.result.results.map((result) => [result.id, result]));
	for (const citation of citations) {
		const verdict = byId.get(citation.id);
		const status = verdict?.status ?? "unverifiable";
		const note = verdict?.note ?? "";
		lines.push(`| ${citation.label} | ${String(citation.value)} | \`${citation.path}\` | ${status} | ${note} |`);
	}
	lines.push("", "口径与复现：snapshot.json 同目录封存（含原始提取数据 raw 与确定性计算 computed 及参数 parameters），任何方可由 raw 重算 computed 逐一对账。", `采集时间：${ymd(snapshot.fetchedAt)}；计算参数：riskFreeRate=${snapshot.parameters.riskFreeRate}，tradingDaysPerYear=${snapshot.parameters.tradingDaysPerYear}。`);
	if (snapshot.asOf !== void 0) lines.push(`asOf 截点：净值序列仅按 ${snapshot.asOf} 截断；持仓、规模、资产配置、发布口径收益与经理信息为采集日（${ymd(snapshot.fetchedAt)}）快照，可能晚于截点（逐源时点见风险声明）。`);
	if (discovery !== void 0) lines.push("", renderSourcesDiscoverySection(discovery));
	return lines.join("\n");
}
/** Format epoch milliseconds as the version-directory stamp (YYYYMMDD-HHmmss, UTC). */
function versionStamp(now) {
	const d = new Date(now);
	const pad = (n) => String(n).padStart(2, "0");
	return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}
/** Compute the workspace-relative form of one absolute path (forward slashes). */
function relativeTo(workspaceRoot, absolute) {
	if (workspaceRoot === void 0) return absolute;
	const rel = path.relative(workspaceRoot, absolute);
	return rel === "" ? "." : rel.split(path.sep).join("/");
}
/**
* Seal the snapshot into its version directory. Always done before citation
* verification, because the checker reads the sealed file back from disk.
* @param snapshot - the fund snapshot.
* @param versionDir - absolute version directory.
* @returns the absolute snapshot path and its SHA-256.
*/
async function sealSnapshot(snapshot, versionDir) {
	await mkdir(versionDir, { recursive: true });
	const json = JSON.stringify(snapshot, null, 2);
	const target = path.join(versionDir, "snapshot.json");
	await writeFile(target, json, "utf8");
	return {
		path: target,
		sha256: sha256Of(json)
	};
}
/**
* Seal one report version: write report.md and manifest.json into the version
* directory that {@link sealSnapshot} already holds.
* @param snapshot - the fund snapshot.
* @param markdown - the full report markdown (body + appendix).
* @param options - seal options.
* @returns the sealed-report facts.
*/
async function sealReport(snapshot, markdown, options) {
	const now = options.now ?? Date.now();
	const version = versionStamp(now);
	const versionDir = path.join(options.reportRootAbs, snapshot.code, version);
	const reportPathAbs = path.join(versionDir, "report.md");
	await writeFile(reportPathAbs, markdown, "utf8");
	const charts = buildCharts(snapshot);
	await mkdir(path.join(versionDir, "charts"), { recursive: true });
	for (const chart of charts) await writeFile(path.join(versionDir, chart.file), chart.svg, "utf8");
	const manifest = {
		schema: "dsh-fund-research/manifest@v1",
		code: snapshot.code,
		name: snapshot.name,
		version,
		sealedAt: now,
		sources: snapshot.sources,
		snapshotSha256: options.snapshotSha256,
		parameters: snapshot.parameters,
		reportSha256: sha256Of(markdown),
		charts: charts.map((chart) => ({
			file: chart.file,
			sha256: chart.sha256
		})),
		verifyEngine: options.outcome.engine,
		gaps: snapshot.gaps,
		...snapshot.asOf === void 0 ? {} : { asOf: snapshot.asOf },
		generator: options.generator
	};
	const manifestPathAbs = path.join(versionDir, "manifest.json");
	const manifestJson = JSON.stringify(manifest, null, 2);
	await writeFile(manifestPathAbs, manifestJson, "utf8");
	return {
		version,
		versionDir,
		reportPathRel: relativeTo(options.workspaceRoot, reportPathAbs),
		manifestPathRel: relativeTo(options.workspaceRoot, manifestPathAbs),
		snapshotPathRel: relativeTo(options.workspaceRoot, path.join(versionDir, "snapshot.json")),
		reportPathAbs,
		manifestPathAbs,
		manifestSha256: sha256Of(manifestJson),
		manifest,
		markdown
	};
}
// src/verify-bridge.ts
/**
* Optional consumption bridge for the frozen `dsh-data-quality` contract. The
* service is looked up per call through `ctx.get('dataQuality')` — never
* injected — so the plugin activates with or without it. When the service is
* absent, a built-in fallback checker resolves each citation path against the
* sealed snapshot JSON and compares numbers within a relative tolerance,
* producing the same verdict shape tagged `builtin-fallback`.
*
* The request/result interfaces below mirror the frozen cross-plugin contract
* byte-for-byte; they are declared locally on purpose (no package import).
* @module dsh-fund-research/verify-bridge
*/
/**
* Resolve one JSON-path-ish locator (`a.b[3].c`) against a decoded JSON value.
* @param root - the decoded JSON document.
* @param path - the locator.
* @returns the value at the path, or `undefined` when any segment misses.
*/
function resolvePath(root, path) {
	const segments = path.replace(/\[(\d+)\]/gu, ".$1").split(".").filter((segment) => segment !== "");
	let current = root;
	for (const segment of segments) {
		if (current === null || typeof current !== "object") return void 0;
		if (Array.isArray(current)) {
			const index = Number(segment);
			if (!Number.isSafeInteger(index) || index < 0 || index >= current.length) return void 0;
			current = current[index];
		} else current = current[segment];
	}
	return current;
}
/** Compare one cited value against the actual value with a relative tolerance for numbers. */
function compareValues(cited, actual, tolerance) {
	if (typeof cited === "number") {
		if (typeof actual !== "number" || !Number.isFinite(actual)) return "unverifiable";
		if (cited === 0) return actual === 0 ? "verified" : "mismatch";
		return Math.abs(actual - cited) / Math.abs(cited) <= tolerance ? "verified" : "mismatch";
	}
	if (typeof actual !== "string") return "unverifiable";
	return actual === cited ? "verified" : "mismatch";
}
/**
* The built-in fallback checker: reads the dataset JSON, resolves each
* citation path, and compares values within tolerance. A citation whose path
* resolves to a non-scalar (object/array) or an incomparable type is
* `unverifiable`, never silently verified.
* @param request - the check request; `dataset` stays workspace-relative per the frozen contract.
* @param resolveDataset - maps the workspace-relative dataset path to a readable absolute path.
* @returns the verdict set, in request order.
*/
async function builtinVerifyCitations(request, resolveDataset = (dataset) => path.resolve(dataset)) {
	let root;
	try {
		root = JSON.parse(await readFile(resolveDataset(request.dataset), "utf8"));
	} catch (error) {
		return { results: request.citations.map((citation) => ({
			id: citation.id,
			status: "unverifiable",
			note: `dataset unreadable: ${error instanceof Error ? error.message : String(error)}`
		})) };
	}
	return { results: request.citations.map((citation) => {
		const actual = resolvePath(root, citation.path);
		if (actual === void 0) return {
			id: citation.id,
			status: "not-found",
			note: `no value at ${citation.path}`
		};
		if (actual !== null && typeof actual === "object") return {
			id: citation.id,
			status: "unverifiable",
			note: `path ${citation.path} resolves to a non-scalar`
		};
		const status = compareValues(citation.value, actual, citation.tolerance ?? 0);
		return {
			id: citation.id,
			status,
			actual,
			note: status === "verified" ? `matches ${citation.path}` : `cited ${String(citation.value)} vs actual ${String(actual)} at ${citation.path}`
		};
	}) };
}
/**
* Verify one citation batch through the optional `dsh-data-quality` service,
* falling back to the built-in checker when the service is absent or fails.
* A service failure degrades to the fallback with the error recorded in each
* note — verification never blocks a report seal. The request's `dataset`
* stays workspace-relative per the frozen contract; `resolveDataset` maps it
* to an absolute path for the built-in reader only.
* @param ctx - the lookup surface (plugin context).
* @param request - the check request.
* @param options - optional dataset-path resolver for the built-in reader.
* @returns the engine tag plus the verdict set.
*/
async function verifyCitations(ctx, request, options = {}) {
	const service = ctx.get("dataQuality");
	if (service !== void 0 && typeof service.verifyCitations === "function") try {
		const result = await service.verifyCitations(request);
		if (result !== null && typeof result === "object" && Array.isArray(result.results)) return {
			engine: "dsh-data-quality",
			result
		};
	} catch {}
	return {
		engine: "builtin-fallback",
		result: await builtinVerifyCitations(request, options.resolveDataset ?? ((dataset) => path.resolve(dataset)))
	};
}
// src/events.ts
/** The snapshot audit event type. */
const SNAPSHOT_EVENT = "fund-research/snapshot";
/** The report audit event type. */
const REPORT_EVENT = "fund-research/report";
/**
* Emit one typed observability event. A listener failure is logged and
* contained: the tool result and sealed artifacts remain authoritative.
* @param ctx - plugin context.
* @param type - the audit event name.
* @param data - the event payload.
*/
function emitAuditEvent(ctx, type, data) {
	try {
		if (type === "fund-research/snapshot") ctx.emit(SNAPSHOT_EVENT, data);
		else ctx.emit(REPORT_EVENT, data);
	} catch (error) {
		try {
			const message = error instanceof Error ? error.message : String(error);
			ctx.logger("dsh-fund-research").warn(`audit listener failed: ${message}`);
		} catch {}
	}
}
// src/walkforward.ts
/** Fixed rolling-window length in trading days (methodology constant, not a deployment tunable). */
const WALK_FORWARD_WINDOW_DAYS = 20;
/** One calendar day in milliseconds. */
const DAY_MS = 864e5;
/** Mean over an array of numbers. */
function mean(values) {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}
/** Population standard deviation over an array of numbers. */
function std(values) {
	const average = mean(values);
	return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / values.length);
}
/** Per-window return and Sharpe using the same conventions as the performance decomposition. */
function windowReturnSharpe(points, riskFreeRate) {
	const first = points[0];
	const last = points[points.length - 1];
	if (first === void 0 || last === void 0 || first.nav <= 0) return {
		periodReturn: 0,
		sharpe: 0
	};
	const periodReturn = last.nav / first.nav - 1;
	const calendarDays = Math.max(1, Math.round((last.t - first.t) / DAY_MS));
	const annualizedReturn = (1 + periodReturn) ** (365 / calendarDays) - 1;
	const dailyReturns = [];
	for (let i = 1; i < points.length; i++) {
		const previous = points[i - 1];
		const current = points[i];
		if (previous === void 0 || current === void 0 || previous.nav <= 0) continue;
		dailyReturns.push(current.nav / previous.nav - 1);
	}
	const dailyMean = mean(dailyReturns);
	const variance = dailyReturns.reduce((sum, value) => sum + (value - dailyMean) ** 2, 0) / dailyReturns.length;
	const volatility = Math.sqrt(variance) * Math.sqrt(250);
	return {
		periodReturn,
		sharpe: volatility > 0 ? (annualizedReturn - riskFreeRate) / volatility : 0
	};
}
/**
* Compute the rolling walk-forward summary. Returns `null` (a gap) when the
* series is shorter than the window.
* @param navTrend - the daily NAV series, oldest first.
* @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
* @param windowSize - rolling window length in trading days (defaults to {@link WALK_FORWARD_WINDOW_DAYS}).
* @returns the summary, or `null` when insufficient.
*/
function walkForwardSummary(navTrend, riskFreeRate, windowSize = 20) {
	const windowCount = navTrend.length - windowSize + 1;
	if (windowCount < 1) return null;
	const returns = [];
	const sharpes = [];
	for (let start = 0; start < windowCount; start++) {
		const stats = windowReturnSharpe(navTrend.slice(start, start + windowSize), riskFreeRate);
		returns.push(stats.periodReturn);
		sharpes.push(stats.sharpe);
	}
	const positive = (values) => values.filter((value) => value > 0).length;
	return {
		windowCount,
		windowSize,
		returnSignPersistence: round4(positive(returns) / returns.length),
		sharpeSignPersistence: round4(positive(sharpes) / sharpes.length),
		returnMeanPct: round4(mean(returns) * 100),
		returnStdPct: round4(std(returns) * 100),
		sharpeMean: round4(mean(sharpes)),
		sharpeStd: round4(std(sharpes))
	};
}
/** Render the 样本外稳定性摘要 section; a `null` summary is a declared gap. */
function renderWalkForwardSection(summary) {
	const lines = ["## 样本外稳定性摘要（walk-forward，最小形态）", ""];
	if (summary === null) {
		lines.push(`**数据缺口**：净值序列不足 20 个交易日，不足以构成滚动窗口，本版不产出样本外稳定性摘要，不编造。`);
		lines.push("", "> 仅供研究参考，不构成投资建议。");
		return lines.join("\n");
	}
	lines.push(`对净值序列做 ${summary.windowCount} 个滚动窗口（窗口 ${summary.windowSize} 个交易日、步长 1）的确定性统计：`, "", `- 区间收益符号持续率：**${summary.returnSignPersistence}**（正收益窗口占比，0–1）`, `- 夏普符号持续率：**${summary.sharpeSignPersistence}**（正夏普窗口占比，0–1）`, `- 窗口区间收益：均值 **${summary.returnMeanPct}%**，标准差 ${summary.returnStdPct}%`, `- 窗口夏普：均值 **${summary.sharpeMean}**，标准差 ${summary.sharpeStd}`, "", "> 本摘要仅为历史数据的确定性统计描述，不构成对未来的任何预测或收益保证。", "> 仅供研究参考，不构成投资建议。");
	return lines.join("\n");
}
// src/run-state.ts
/**
* Durable run-state for the `fund-report` pipeline: a `<reportRoot>/.run-state.json`
* map recording, per fund code, the input fingerprint, the version directory,
* and which pipeline stages have completed (with timestamps). `resume: true`
* continues from the first incomplete stage, reusing the sealed artifacts of
* completed stages; a fingerprint mismatch rejects the resume loudly so a
* changed input never silently reuses a stale report.
* @module dsh-fund-research/run-state
*/
/** The frozen run-state schema marker. */
const RUN_STATE_SCHEMA = "dsh-fund-research/run-state@v1";
/** The two pipeline stages in seal order. */
const PIPELINE_STAGES = ["snapshot", "report"];
/**
* Compute the SHA-256 input fingerprint for one run. Key order is fixed by the
* object literal, so two equivalent runs always share a fingerprint.
* @param input - the run inputs.
* @returns hex fingerprint.
*/
function runFingerprint(input) {
	const canonical = {
		code: input.code,
		sections: input.sections === void 0 ? null : [...input.sections].sort(),
		asOfDate: input.asOfDate,
		offline: input.offline,
		riskFreeRate: input.riskFreeRate,
		styleQuotes: input.styleQuotes,
		includeComparison: input.includeComparison,
		includeWalkForward: input.includeWalkForward
	};
	return createHash("sha256").update(JSON.stringify(canonical), "utf8").digest("hex");
}
/** The run-state file path under the report root. */
function runStatePath(reportRootAbs) {
	return path.join(reportRootAbs, ".run-state.json");
}
/** Retry cadence for the cooperative run-state file lock. */
const LOCK_RETRY_MS = 25;
/** Maximum wait for the lock before a best-effort write proceeds anyway. */
const LOCK_TIMEOUT_MS = 5e3;
/** A lock older than this is treated as a crashed writer and reclaimed. */
const LOCK_STALE_MS = 3e4;
/** Acquire the cooperative lock around one read-modify-write of the state map. */
async function acquireRunStateLock(reportRootAbs) {
	await mkdir(reportRootAbs, { recursive: true });
	const lockPath = path.join(reportRootAbs, ".run-state.json.lock");
	const deadline = Date.now() + LOCK_TIMEOUT_MS;
	for (;;) try {
		await writeFile(lockPath, `${process.pid}\n`, {
			encoding: "utf8",
			flag: "wx"
		});
		return async () => {
			await rm(lockPath, { force: true }).catch(() => void 0);
		};
	} catch (error) {
		if (error.code !== "EEXIST") return void 0;
		try {
			const info = await stat(lockPath);
			if (Date.now() - info.mtimeMs > LOCK_STALE_MS) {
				await rm(lockPath, { force: true }).catch(() => void 0);
				continue;
			}
		} catch {
			continue;
		}
		if (Date.now() >= deadline) return void 0;
		await setTimeout$1(LOCK_RETRY_MS);
	}
}
/** Run a state-map update under the cooperative lock (best-effort on lock failure). */
async function withRunStateLock(reportRootAbs, task) {
	const release = await acquireRunStateLock(reportRootAbs);
	try {
		return await task();
	} finally {
		await release?.();
	}
}
/**
* Read the run-state map. A missing or unreadable file yields an empty map
* (nothing recorded yet); resume then runs fresh and overwrites the file.
* @param reportRootAbs - absolute report root.
* @returns the per-code map.
*/
async function readRunStateMap(reportRootAbs) {
	try {
		const text = await readFile(runStatePath(reportRootAbs), "utf8");
		const parsed = JSON.parse(text);
		if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return {};
		const map = {};
		for (const [code, state] of Object.entries(parsed)) {
			if (state === null || typeof state !== "object") continue;
			const candidate = state;
			if (typeof candidate.fingerprint !== "string" || candidate.stages === null || typeof candidate.stages !== "object") continue;
			map[code] = state;
		}
		return map;
	} catch {
		return {};
	}
}
/** Create a fresh pending state for one code. */
function newRunState(code, fingerprint, version, now) {
	return {
		schema: RUN_STATE_SCHEMA,
		code,
		fingerprint,
		version,
		startedAt: now,
		updatedAt: now,
		stages: {
			snapshot: {
				status: "pending",
				at: null
			},
			report: {
				status: "pending",
				at: null
			}
		}
	};
}
/** Mark one stage done and persist the updated map (best-effort write). */
async function markStageDone(reportRootAbs, state, stage, now, report) {
	state.stages[stage] = {
		status: "done",
		at: now
	};
	state.updatedAt = now;
	if (report !== void 0) state.report = report;
	await withRunStateLock(reportRootAbs, async () => {
		const map = await readRunStateMap(reportRootAbs);
		map[state.code] = state;
		await writeRunStateMap(reportRootAbs, map);
	});
}
/** Write the full run-state map atomically (best-effort; never fails the pipeline). */
async function writeRunStateMap(reportRootAbs, map) {
	let temporary;
	try {
		await mkdir(reportRootAbs, { recursive: true });
		const target = runStatePath(reportRootAbs);
		temporary = `${target}.${process.pid}-${Date.now()}.tmp`;
		await writeFile(temporary, JSON.stringify(map, null, 2), "utf8");
		await rename(temporary, target);
		temporary = void 0;
	} catch {
		if (temporary !== void 0) await rm(temporary, { force: true }).catch(() => void 0);
	}
}
/** Error raised when a resume targets a recorded run with a different input. */
var ResumeFingerprintMismatchError = class extends Error {
	constructor(code) {
		super(`resume rejected: .run-state.json fingerprint mismatch for fund ${code} (the inputs changed since the recorded run)`);
		this.name = "ResumeFingerprintMismatchError";
	}
};
// src/tracking.ts
/**
* Long-term tracking ledger: a deterministic JSONL append (`<reportRoot>/.tracking.jsonl`)
* recording one line per successful seal (code / asOf / snapshot+quotes+report
* hashes / version / record time) plus a compact comparison-facts block for the
* deterministic 与上次对比 section. Comparison is pure over two facts blocks;
* missing evidence renders a gap declaration, never an invented diff.
* @module dsh-fund-research/tracking
*/
/** The frozen tracking-line schema marker. */
const TRACKING_LINE_SCHEMA = "dsh-fund-research/tracking@v1";
/** Derive the comparison facts for one snapshot (pure). */
function comparisonFactsOf(snapshot) {
	const scaleValues = snapshot.raw.scaleHistory.values;
	const scaleDates = snapshot.raw.scaleHistory.dates;
	const latestScaleYi = scaleValues[scaleValues.length - 1] ?? null;
	const latestScaleDate = latestScaleYi === null ? null : scaleDates[scaleDates.length - 1] ?? null;
	const first = snapshot.raw.navTrend[0];
	const last = snapshot.raw.navTrend[snapshot.raw.navTrend.length - 1];
	return {
		asOf: snapshot.asOf ?? null,
		latestNav: snapshot.computed.performance.latestNav,
		latestNavDate: snapshot.computed.performance.latestDate,
		navFirstDate: first === void 0 ? "" : dateOf(first.t),
		navLastDate: last === void 0 ? "" : dateOf(last.t),
		navPoints: snapshot.raw.navTrend.length,
		latestScaleYi,
		latestScaleDate,
		topHoldings: (snapshot.raw.holdings?.rows ?? []).slice(0, 5).map((row) => ({
			code: row.code,
			name: row.name,
			navPct: row.navPct
		})),
		topHoldingAsOf: snapshot.raw.holdings?.asOf ?? null
	};
}
/** Build the tracking line for one sealed report. */
function buildTrackingRecord(snapshot, seal, recordedAt) {
	return {
		schema: TRACKING_LINE_SCHEMA,
		code: snapshot.code,
		snapshotSha256: seal.manifest.snapshotSha256,
		quotesSha256: snapshot.sources.quotes.sha256,
		reportSha256: seal.manifest.reportSha256,
		version: seal.version,
		sealedAt: seal.manifest.sealedAt,
		recordedAt,
		comparison: comparisonFactsOf(snapshot)
	};
}
/** The tracking ledger path under the report root. */
function trackingPath(reportRootAbs) {
	return path.join(reportRootAbs, ".tracking.jsonl");
}
/** Append one tracking line (deterministic field order; best-effort). */
async function appendTrackingRecord(reportRootAbs, record) {
	try {
		await mkdir(reportRootAbs, { recursive: true });
		await appendFile(trackingPath(reportRootAbs), `${JSON.stringify(record)}\n`, "utf8");
	} catch {}
}
/** Read every valid tracking line in append order; corrupt lines are skipped. */
async function readTracking(reportRootAbs) {
	try {
		const text = await readFile(trackingPath(reportRootAbs), "utf8");
		const records = [];
		for (const line of text.split("\n")) {
			const trimmed = line.trim();
			if (trimmed === "") continue;
			try {
				const parsed = JSON.parse(trimmed);
				if (parsed !== null && typeof parsed === "object" && typeof parsed.code === "string") records.push(parsed);
			} catch {}
		}
		return records;
	} catch {
		return [];
	}
}
/**
* Render the deterministic 与上次对比 section. A missing previous record is a
* declared gap, never an invented comparison.
* @param previous - the previous run's comparison facts, or `null` (no record).
* @param current - the current run's comparison facts.
* @param code - fund code (for the gap label).
* @returns the section markdown.
*/
function renderComparisonSection(previous, current, code) {
	const lines = ["## 与上次对比", ""];
	if (previous === null) {
		lines.push(`**数据缺口**：\`<reportRoot>/.tracking.jsonl\` 中无 ${code} 的上一期记录，本版不产出与上次对比，不编造。`);
		return lines.join("\n");
	}
	lines.push("上一期数据取自 `<reportRoot>/.tracking.jsonl` 记录；本期数据取自本次封存快照。", "");
	const navChange = previous.latestNav > 0 ? round4((current.latestNav / previous.latestNav - 1) * 100) : null;
	lines.push(`- 净值：上期 ${previous.latestNav}（${previous.latestNavDate}）→ 本期 ${current.latestNav}（${current.latestNavDate}），变动 ${navChange === null ? "不可比" : `${navChange}%`}`);
	lines.push(`- 净值区间：上期 ${previous.navFirstDate} ~ ${previous.navLastDate}（${previous.navPoints} 点）→ 本期 ${current.navFirstDate} ~ ${current.navLastDate}（${current.navPoints} 点）`);
	if (previous.latestScaleYi === null || current.latestScaleYi === null) lines.push("- 规模：上期或本期无规模数据，不做对比（缺口）。");
	else lines.push(`- 规模：上期 ${previous.latestScaleYi} 亿元（${previous.latestScaleDate ?? "?"}）→ 本期 ${current.latestScaleYi} 亿元（${current.latestScaleDate ?? "?"}）`);
	const prevCodes = new Set(previous.topHoldings.map((holding) => holding.code));
	const currCodes = new Set(current.topHoldings.map((holding) => holding.code));
	const kept = [...currCodes].filter((holding) => prevCodes.has(holding)).sort();
	const added = [...currCodes].filter((holding) => !prevCodes.has(holding)).sort();
	const removed = [...prevCodes].filter((holding) => !currCodes.has(holding)).sort();
	const n = Math.max(previous.topHoldings.length, current.topHoldings.length);
	lines.push(`- 前 ${n} 大重仓：留存 ${kept.length === 0 ? "无" : kept.join("、")}；新晋 ${added.length === 0 ? "无" : added.join("、")}；剔除 ${removed.length === 0 ? "无" : removed.join("、")}`);
	lines.push("", "> 仅供研究参考，不构成投资建议。");
	return lines.join("\n");
}
// src/review.ts
/**
* Read-only review stage for the `fund-report` pipeline: after sealing, a
* `fund-review` background job performs a deterministic, code-only review of
* the sealed artifacts (gap-declaration completeness, disclaimer presence, and
* a re-verification of the traceability table against the sealed snapshot) and
* writes `review-note.md` into the version directory. No model and no network
* are involved; the review is scheduled only through the optional `ctx.jobs`
* service, and skips gracefully when it is absent.
* @module dsh-fund-research/review
*/
/** The background-job kind this reviewer registers (declaration-merged into JobKindMap). */
const FUND_REVIEW_JOB_KIND = "fund-review";
/**
* Review one sealed report directory read-only: parse the sealed snapshot,
* manifest, and report, run the deterministic checks, and write review-note.md.
* @param versionDir - absolute version directory holding snapshot/report/manifest.
* @returns the review-note markdown and the check results.
*/
async function reviewSealedReport(versionDir) {
	const snapshotText = await readFile(path.join(versionDir, "snapshot.json"), "utf8");
	const snapshot = fundSnapshotSchema.parse(JSON.parse(snapshotText));
	const manifest = JSON.parse(await readFile(path.join(versionDir, "manifest.json"), "utf8"));
	const reportText = await readFile(path.join(versionDir, "report.md"), "utf8");
	const disclaimerPresent = reportText.includes(DISCLAIMER);
	const gapDeclared = {
		declared: [],
		missing: []
	};
	for (const gap of manifest.gaps) if (reportText.includes(`缺口：${gap}`)) gapDeclared.declared.push(gap);
	else gapDeclared.missing.push(gap);
	const body = buildBody(snapshot);
	const result = await builtinVerifyCitations({
		dataset: path.join(versionDir, "snapshot.json"),
		citations: body.citations.map((citation) => ({
			id: citation.id,
			path: citation.path,
			value: citation.value,
			tolerance: citation.tolerance
		}))
	});
	const traceTally = {
		verified: 0,
		mismatch: 0,
		notFound: 0,
		unverifiable: 0
	};
	for (const entry of result.results) if (entry.status === "verified") traceTally.verified++;
	else if (entry.status === "mismatch") traceTally.mismatch++;
	else if (entry.status === "not-found") traceTally.notFound++;
	else traceTally.unverifiable++;
	const checks = {
		disclaimerPresent,
		gapDeclared,
		traceTally
	};
	const markdown = renderReviewNote(manifest, checks);
	await writeFile(path.join(versionDir, "review-note.md"), markdown, "utf8");
	return {
		markdown,
		checks
	};
}
/** Render the review-note markdown from the manifest and the check results. */
function renderReviewNote(manifest, checks) {
	const declared = checks.gapDeclared.declared.length === 0 ? "无" : checks.gapDeclared.declared.join("、");
	const missing = checks.gapDeclared.missing.length === 0 ? "无" : checks.gapDeclared.missing.join("、");
	return [
		"# 复核审阅记录（review-note）",
		"",
		"> 只读复核：不改动封存的 snapshot.json / report.md / manifest.json，仅新写本 review-note.md。",
		"",
		"审查清单（代码确定性复核，无模型参与、无网络）：",
		"",
		`- 缺口声明完整性：${checks.gapDeclared.missing.length === 0 ? "PASS" : "FAIL"}；已声明 ${declared}；缺失 ${missing}`,
		`- 免责声明：${checks.disclaimerPresent ? "PASS" : "FAIL（report.md 未含免责声明）"}`,
		`- 数字回溯表一致性：核查引擎 ${manifest.verifyEngine}；重核 verified ${checks.traceTally.verified} / mismatch ${checks.traceTally.mismatch} / not-found ${checks.traceTally.notFound} / unverifiable ${checks.traceTally.unverifiable}`,
		"",
		`复核对象：${manifest.code} ${manifest.name}，版本 ${manifest.version}，报告 sha256 ${manifest.reportSha256}。`,
		"",
		"> 仅供研究参考，不构成投资建议。"
	].join("\n");
}
// src/tools/shared.ts
/**
* Shared tool pipeline for `dsh-fund-research`: workspace/report-root
* resolution, the snapshot acquisition + seal, and the full research pipeline
* (acquire → compute → body → verify → appendix → seal → audit events) shared
* by the foreground tool and the background-job producer.
* @module dsh-fund-research/tools/shared
*/
/** Validate a six-digit fund code, failing loud on anything else. */
function assertFundCode(code) {
	if (!/^\d{6}$/u.test(code)) throw new Error(`fund code must be exactly six digits, got ${JSON.stringify(code)}`);
}
/** Resolve the workspace root for one execution (session cwd, else process cwd). */
function workspaceOf(agent) {
	const cwd = (agent?.session)?.header.cwd;
	return typeof cwd === "string" && cwd !== "" ? cwd : process.cwd();
}
/**
* Resolve the workspace root for one execution. The effective directory comes
* from the optional `ctx.workingDirectory` service (so worktrees and
* `workspace-root/change` sessions land in the current checkout); profiles
* without that service fall back to the original Session header directory.
* @param ctx - plugin context that may provide `workingDirectory`.
* @param agent - the owning agent.
* @param signal - cancellation for the directory check.
* @returns the absolute workspace root.
*/
async function resolveWorkspaceOf(ctx, agent, signal) {
	const service = ctx.get("workingDirectory");
	if (agent !== void 0 && service !== void 0) {
		if (typeof service.ensure === "function") return await service.ensure(agent, signal);
		if (typeof service.get === "function") {
			const cwd = service.get(agent.session);
			if (typeof cwd === "string" && cwd !== "") return cwd;
		}
	}
	return workspaceOf(agent);
}
/** Resolve the absolute report root for one execution. */
function reportRootOf(config, workspace) {
	return path.isAbsolute(config.reportRoot) ? path.resolve(config.reportRoot) : path.resolve(workspace, config.reportRoot);
}
/** Emit one typed audit event; a failed listener never changes the tool outcome. */
function audit(ctx, type, event) {
	emitAuditEvent(ctx, type, event);
}
/** Source-hash map for the snapshot audit event. */
function sourceHashes(snapshot) {
	return {
		pingzhongdata: snapshot.sources.pingzhongdata.sha256,
		holdings: snapshot.sources.holdings.sha256,
		managerHistory: snapshot.sources.managerHistory.sha256,
		quotes: snapshot.sources.quotes.sha256
	};
}
/** Read one text file, returning `null` when it is missing (never throws). */
async function readTextIfExists(file) {
	try {
		return await readFile(file, "utf8");
	} catch {
		return null;
	}
}
/** Seal the deterministic discovery record beside the snapshot in the version directory. */
async function sealDiscovery(discovery, versionDir) {
	await writeFile(path.join(versionDir, "sources-discovery.json"), JSON.stringify(discovery, null, 2), "utf8");
}
/**
* Run the full research pipeline for one fund, checkpointed to
* `<reportRoot>/.run-state.json`. The snapshot is sealed into the version
* directory before citation verification reads it back, then the report and
* manifest are sealed and both audit events are appended. `resume: true`
* continues a recorded run from the first incomplete stage, reusing the sealed
* artifacts of completed stages; a fingerprint mismatch fails loud.
* @param deps - tool dependencies.
* @param code - six-digit fund code.
* @param agent - the owning agent (workspace + session for audit events).
* @param options - section selection, offline override, cancellation, asOf cutoff, resume.
* @returns the run facts.
*/
async function runResearch(deps, code, agent, options = {}) {
	assertFundCode(code);
	const workspace = await resolveWorkspaceOf(deps.ctx, agent, options.signal);
	const reportRootAbs = reportRootOf(deps.config, workspace);
	const asOfDate = parseAsOfDate(options.asOfDate);
	const resume = options.resume ?? false;
	const offline = options.offline ?? deps.config.offline;
	const includeComparison = options.includeComparison ?? false;
	const includeWalkForward = options.includeWalkForward ?? false;
	const progress = options.onProgress ?? (() => void 0);
	const fingerprint = runFingerprint({
		code,
		sections: options.sections,
		asOfDate: asOfDate ?? null,
		offline,
		riskFreeRate: deps.config.riskFreeRate,
		styleQuotes: deps.config.styleQuotes,
		includeComparison,
		includeWalkForward
	});
	let recorded;
	if (resume) {
		const candidate = (await readRunStateMap(reportRootAbs))[code];
		if (candidate !== void 0) {
			if (candidate.fingerprint !== fingerprint) throw new ResumeFingerprintMismatchError(code);
			recorded = candidate;
		}
	}
	let now = Date.now();
	if (recorded === void 0) {
		await mkdir(path.join(reportRootAbs, code), { recursive: true });
		for (;;) {
			const candidate = path.join(reportRootAbs, code, versionStamp(now));
			try {
				await mkdir(candidate, { recursive: false });
				break;
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
				now += 1e3;
			}
		}
	}
	const version = recorded?.version ?? versionStamp(now);
	const versionDir = path.join(reportRootAbs, code, version);
	const state = recorded ?? newRunState(code, fingerprint, version, now);
	const sealNow = recorded === void 0 ? now : recorded.startedAt;
	const rel = (absolute) => path.relative(workspace, absolute).split(path.sep).join("/");
	const snapshotPath = path.join(versionDir, "snapshot.json");
	const discoveryPath = path.join(versionDir, "sources-discovery.json");
	const reportPath = path.join(versionDir, "report.md");
	const manifestPath = path.join(versionDir, "manifest.json");
	let snapshot;
	let live;
	let discovery;
	let sealedSnapshot;
	const snapshotText = state.stages.snapshot.status === "done" ? await readTextIfExists(snapshotPath) : null;
	if (snapshotText !== null) {
		progress("resuming sealed snapshot");
		const expectedSnapshotSha = state.report?.snapshotSha256;
		if (expectedSnapshotSha !== void 0 && sha256Of(snapshotText) !== expectedSnapshotSha) throw new Error(`resume rejected: sealed snapshot bytes for fund ${code} no longer match the recorded hash (expected ${expectedSnapshotSha}, got ${sha256Of(snapshotText)})`);
		snapshot = fundSnapshotSchema.parse(JSON.parse(snapshotText));
		sealedSnapshot = {
			path: snapshotPath,
			sha256: sha256Of(snapshotText)
		};
		live = false;
		discovery = JSON.parse(await readTextIfExists(discoveryPath) ?? "null");
		if (discovery === null || typeof discovery !== "object") discovery = buildSourcesDiscovery(snapshot, {
			primaryUrl: deps.config.quoteBaseUrl,
			fallbackUrl: deps.config.quoteFallbackBaseUrl === "" ? null : deps.config.quoteFallbackBaseUrl,
			fallbackUsed: false,
			requested: snapshot.raw.holdings?.rows.length ?? 0,
			succeeded: Object.keys(snapshot.raw.quotes?.rows ?? {}).length
		}, now, false);
	} else {
		progress("collecting sources");
		const acquired = await acquireSnapshot(deps.store, code, {
			...options.offline === void 0 ? {} : { offline: options.offline },
			reportRootAbs,
			...options.signal === void 0 ? {} : { signal: options.signal },
			...options.asOfDate === void 0 ? {} : { asOfDate: options.asOfDate }
		});
		snapshot = acquired.snapshot;
		live = acquired.live;
		discovery = acquired.discovery;
		progress("computing metrics");
		sealedSnapshot = await sealSnapshot(snapshot, versionDir);
		await sealDiscovery(discovery, versionDir);
		audit(deps.ctx, SNAPSHOT_EVENT, {
			code: snapshot.code,
			name: snapshot.name,
			fetchedAt: snapshot.fetchedAt,
			live,
			sourceHashes: sourceHashes(snapshot),
			gaps: snapshot.gaps
		});
		await markStageDone(reportRootAbs, state, "snapshot", now);
	}
	const body = buildBody(snapshot, options.sections);
	const citations = body.citations.map((citation) => ({
		id: citation.id,
		path: citation.path,
		value: citation.value,
		tolerance: citation.tolerance
	}));
	let outcome;
	let seal;
	let verdicts;
	const manifestText = state.stages.report.status === "done" ? await readTextIfExists(manifestPath) : null;
	const reportText = state.stages.report.status === "done" ? await readTextIfExists(reportPath) : null;
	if (state.stages.report.status === "done" && state.report !== void 0 && manifestText !== null && reportText !== null) {
		const manifest = JSON.parse(manifestText);
		if (sha256Of(manifestText) !== state.report.manifestSha256 || sha256Of(reportText) !== state.report.reportSha256) throw new Error(`resume rejected: sealed report artifacts for fund ${code} no longer match the recorded hashes`);
		verdicts = { ...state.report.verdicts };
		outcome = {
			engine: manifest.verifyEngine === "dsh-data-quality" ? "dsh-data-quality" : "builtin-fallback",
			result: await builtinVerifyCitations({
				dataset: rel(snapshotPath),
				citations
			}, () => snapshotPath)
		};
		seal = {
			version,
			versionDir,
			reportPathRel: rel(reportPath),
			manifestPathRel: rel(manifestPath),
			snapshotPathRel: rel(snapshotPath),
			reportPathAbs: reportPath,
			manifestPathAbs: manifestPath,
			manifestSha256: sha256Of(manifestText),
			manifest,
			markdown: reportText
		};
	} else {
		progress("verifying citations");
		const comparisonMarkdown = includeComparison ? renderComparisonSection((await readTracking(reportRootAbs)).filter((record) => record.code === code).at(-1)?.comparison ?? null, comparisonFactsOf(snapshot), code) : "";
		const walkForwardMarkdown = includeWalkForward ? renderWalkForwardSection(walkForwardSummary(snapshot.raw.navTrend, deps.config.riskFreeRate)) : "";
		outcome = await verifyCitations(deps.ctx, {
			dataset: rel(sealedSnapshot.path),
			citations
		}, { resolveDataset: () => sealedSnapshot.path });
		const appendix = assembleAppendix(body.citations, outcome, snapshot, discovery);
		const extras = [comparisonMarkdown, walkForwardMarkdown].filter((section) => section !== "").join("\n\n");
		const markdown = `${body.markdown}${extras === "" ? "" : `\n\n${extras}`}\n\n${appendix}\n`;
		progress("sealing report");
		seal = await sealReport(snapshot, markdown, {
			reportRootAbs,
			workspaceRoot: workspace,
			outcome,
			snapshotSha256: sealedSnapshot.sha256,
			now: sealNow,
			generator: deps.generator
		});
		verdicts = {
			verified: 0,
			mismatch: 0,
			notFound: 0,
			unverifiable: 0
		};
		for (const result of outcome.result.results) if (result.status === "verified") verdicts.verified++;
		else if (result.status === "mismatch") verdicts.mismatch++;
		else if (result.status === "not-found") verdicts.notFound++;
		else verdicts.unverifiable++;
		await appendTrackingRecord(reportRootAbs, buildTrackingRecord(snapshot, seal, Date.now()));
		await scheduleReview(deps, agent, versionDir, state);
		await markStageDone(reportRootAbs, state, "report", now, {
			engine: outcome.engine,
			verdicts,
			reportSha256: seal.manifest.reportSha256,
			manifestSha256: seal.manifestSha256,
			snapshotSha256: sealedSnapshot.sha256
		});
		progress("done");
	}
	audit(deps.ctx, REPORT_EVENT, {
		code: snapshot.code,
		name: snapshot.name,
		version: seal.version,
		reportPath: seal.reportPathRel,
		manifestSha256: seal.manifestSha256,
		reportSha256: seal.manifest.reportSha256,
		verifyEngine: outcome.engine,
		gaps: snapshot.gaps
	});
	return {
		snapshot,
		seal,
		outcome,
		live,
		sections: body.renderedSections,
		verdicts,
		discovery
	};
}
/**
* Schedule the read-only review stage after sealing. With no `ctx.jobs` (or no
* agent owner) it records a graceful skip; otherwise it spawns a `fund-review`
* job whose run writes `review-note.md` back into the version directory.
* @param deps - tool dependencies.
* @param agent - the owning agent.
* @param versionDir - absolute version directory of the sealed report.
* @param state - the run state (its `review` field is set here).
*/
async function scheduleReview(deps, agent, versionDir, state) {
	const jobs = deps.ctx.get("jobs");
	if (jobs === void 0) {
		state.review = "skipped(jobs unavailable)";
		return;
	}
	if (agent === void 0) {
		state.review = "skipped(no agent owner)";
		return;
	}
	const jobId = jobs.start({
		kind: FUND_REVIEW_JOB_KIND,
		label: `fund review ${state.code}`,
		owner: agent.id,
		run: (handle) => {
			const progress = [];
			const emit = (line) => {
				progress.push(line);
				handle?.append(line);
			};
			return {
				cancel: () => {},
				done: (async () => {
					try {
						const { markdown } = await reviewSealedReport(versionDir);
						emit(markdown);
						return {
							status: "completed",
							detail: "review-note.md written",
							result: markdown,
							output: markdown
						};
					} catch (error) {
						const message = error instanceof Error ? error.message : String(error);
						emit(`failed: ${message}`);
						return {
							status: "failed",
							detail: message
						};
					}
				})(),
				readOutput: () => progress.splice(0).join("\n")
			};
		}
	});
	state.review = `queued(${String(jobId)})`;
}
/**
* Run the pipeline for many funds, isolating per-fund failure: a failing fund
* becomes an error entry in the summary and never aborts the others. All runs
* share one polite fetcher and the same storage-domain cache through `deps`.
* @param deps - tool dependencies.
* @param codes - validated six-digit fund codes (deduplicated, order preserved).
* @param agent - the owning agent.
* @param options - the per-run options (reused by every fund).
* @returns one summary entry per fund, in input order.
*/
async function runResearchFanOut(deps, codes, agent, options = {}) {
	const entries = [];
	for (const [index, code] of codes.entries()) {
		const onProgress = options.onProgress;
		const runOptions = onProgress === void 0 ? options : {
			...options,
			onProgress: (line) => onProgress(`[${index + 1}/${codes.length}] ${code}: ${line}`)
		};
		try {
			const run = await runResearch(deps, code, agent, runOptions);
			entries.push({
				code,
				name: run.snapshot.name,
				version: run.seal.version,
				asOfDate: run.snapshot.asOf ?? null,
				snapshotSha256: run.seal.manifest.snapshotSha256,
				reportSha256: run.seal.manifest.reportSha256,
				verdicts: run.verdicts,
				reportPath: run.seal.reportPathRel,
				gaps: run.snapshot.gaps,
				headline: headlineOf(run.snapshot),
				error: null
			});
		} catch (error) {
			entries.push({
				code,
				name: null,
				version: null,
				asOfDate: null,
				snapshotSha256: null,
				reportSha256: null,
				verdicts: null,
				reportPath: null,
				gaps: [],
				headline: null,
				error: error instanceof Error ? error.message : String(error)
			});
		}
	}
	return entries;
}
/** Build the light snapshot-card markdown. */
function renderSnapshotCard(snapshot) {
	const { raw, computed } = snapshot;
	const lines = [
		`# ${snapshot.name}（${snapshot.code}）快照卡`,
		"",
		`- 最新单位净值：**${computed.performance.latestNav}**（${computed.performance.latestDate}）`,
		`- 近1年收益率（数据源发布口径）：**${raw.returns.year1}%**；近6月 ${raw.returns.month6}%；近3月 ${raw.returns.month3}%；近1月 ${raw.returns.month1}%`
	];
	const lastScale = raw.scaleHistory.values[raw.scaleHistory.values.length - 1];
	if (lastScale !== void 0) lines.push(`- 最新规模：**${lastScale} 亿元**（${raw.scaleHistory.dates[raw.scaleHistory.dates.length - 1] ?? "?"}）`);
	lines.push(`- 基金经理：**${raw.manager.name}**（从业 ${raw.manager.workTime}）`);
	if (raw.holdings !== null && raw.holdings.rows.length >= 3) lines.push(`- 前三大重仓：${raw.holdings.rows.slice(0, 3).map((row) => `${row.name} ${row.navPct}%`).join("、")}（${raw.holdings.asOf}）`);
	if (snapshot.gaps.length > 0) lines.push(`- 数据缺口：${snapshot.gaps.join("、")}`);
	lines.push("", DISCLAIMER_NOTE);
	return lines.join("\n");
}
/** The short disclaimer note for the snapshot card. */
const DISCLAIMER_NOTE = "> 仅供研究参考，不构成投资建议。";
/**
* Run the snapshot-card pipeline: acquire (or read offline) and seal the card
* plus the snapshot into the fund's day directory (`{code}/{YYYYMMDD}-snapshot/`,
* reused by every same-day call).
* @param deps - tool dependencies.
* @param code - six-digit fund code.
* @param agent - the owning agent.
* @param options - offline override, cancellation, asOf cutoff.
* @returns the card run facts.
*/
async function runSnapshotCard(deps, code, agent, options = {}) {
	assertFundCode(code);
	const workspace = await resolveWorkspaceOf(deps.ctx, agent, options.signal);
	const reportRootAbs = reportRootOf(deps.config, workspace);
	const { snapshot, live, discovery } = await acquireSnapshot(deps.store, code, {
		...options.offline === void 0 ? {} : { offline: options.offline },
		reportRootAbs,
		...options.signal === void 0 ? {} : { signal: options.signal },
		...options.asOfDate === void 0 ? {} : { asOfDate: options.asOfDate }
	});
	const version = `${versionStamp(Date.now()).slice(0, 8)}-snapshot`;
	const versionDir = path.join(reportRootAbs, snapshot.code, version);
	await mkdir(versionDir, { recursive: true });
	const snapshotJson = JSON.stringify(snapshot, null, 2);
	const snapshotAbs = path.join(versionDir, "snapshot.json");
	await writeFile(snapshotAbs, snapshotJson, "utf8");
	const discoveryAbs = path.join(versionDir, "sources-discovery.json");
	await writeFile(discoveryAbs, JSON.stringify(discovery, null, 2), "utf8");
	const cardAbs = path.join(versionDir, "snapshot-card.md");
	await writeFile(cardAbs, `${renderSnapshotCard(snapshot)}\n`, "utf8");
	audit(deps.ctx, SNAPSHOT_EVENT, {
		code: snapshot.code,
		name: snapshot.name,
		fetchedAt: snapshot.fetchedAt,
		live,
		sourceHashes: sourceHashes(snapshot),
		gaps: snapshot.gaps
	});
	const rel = (absolute) => path.relative(workspace, absolute).split(path.sep).join("/");
	return {
		snapshot,
		live,
		version,
		cardPathRel: rel(cardAbs),
		snapshotPathRel: rel(snapshotAbs),
		discoveryPathRel: rel(discoveryAbs),
		discovery,
		cardPathAbs: cardAbs
	};
}
// src/tools/snapshot.ts
/**
* The `fund_snapshot` tool: a light snapshot card for one fund (latest NAV,
* published stage returns, scale, manager, top-3 holdings), sealed with its
* snapshot into the fund's day directory. Research only — not investment
* advice.
* @module dsh-fund-research/tools/snapshot
*/
/** Render the model-facing snapshot card text. */
function renderCard(value) {
	const lines = [`${value.name}（${value.code}）快照 — 仅供研究参考，不构成投资建议`, `最新单位净值 ${value.latestNav}（${value.asOf}）；近1年 ${value.returns.year1}%、近6月 ${value.returns.month6}%、近3月 ${value.returns.month3}%、近1月 ${value.returns.month1}%`];
	if (value.asOfDate !== null) lines.push(`asOf 截点：${value.asOfDate}（仅净值序列按该日期截断；持仓、规模、收益与经理等其余数据为采集日快照）`);
	if (value.latestScaleYi !== null) lines.push(`最新规模 ${value.latestScaleYi} 亿元`);
	lines.push(`基金经理 ${value.manager}`);
	if (value.top3.length > 0) lines.push(`前三大重仓：${value.top3.map((row) => `${row.name} ${row.navPct}%`).join("、")}`);
	if (value.gaps.length > 0) lines.push(`数据缺口：${value.gaps.join("、")}`);
	lines.push(`已封存：${value.cardPath}（快照 ${value.snapshotPath}，${value.live ? "实时采集" : "快照复用"}${value.offline ? "，offline" : ""}）`);
	return lines.join("\n");
}
/** Project the canonical value into the card model. */
function cardValueOf(snapshot, run, offline) {
	const lastScale = snapshot.raw.scaleHistory.values[snapshot.raw.scaleHistory.values.length - 1];
	return {
		code: snapshot.code,
		name: snapshot.name,
		asOf: snapshot.computed.performance.latestDate,
		latestNav: snapshot.computed.performance.latestNav,
		returns: { ...snapshot.raw.returns },
		latestScaleYi: lastScale ?? null,
		manager: snapshot.raw.manager.name,
		top3: (snapshot.raw.holdings?.rows ?? []).slice(0, 3).map((row) => ({
			code: row.code,
			name: row.name,
			navPct: row.navPct
		})),
		gaps: snapshot.gaps,
		live: run.live,
		offline,
		asOfDate: snapshot.asOf ?? null,
		sourceQuality: sourceQualityOf(run.discovery),
		version: run.version,
		cardPath: run.cardPathRel,
		snapshotPath: run.snapshotPathRel
	};
}
/**
* Build the `fund_snapshot` tool definition.
* @param deps - shared tool dependencies.
* @returns the registry-ready tool definition.
*/
function buildSnapshotTool(deps) {
	return defineTool({
		name: "fund_snapshot",
		description: "Fetch a light research snapshot card for one Chinese public mutual fund (latest NAV, published stage returns, scale, manager, top-3 holdings), sealed with its source snapshot under the report…",
		parameters: {
			code: {
				type: "string",
				required: true,
				description: "Six-digit fund code, e.g. \"161725\""
			},
			offline: {
				type: "boolean",
				description: "Read the stored snapshot layer only (no network). Defaults to the plugin config."
			},
			asOfDate: {
				type: "string",
				description: "ISO 8601 date (YYYY-MM-DD) cutoff: only the NAV series is truncated to on-or-before this date; holdings/scale/returns/manager remain collection-day snapshots and may be later. Empty = no…"
			}
		},
		output: {
			schema: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					name: {
						type: "string",
						required: true
					},
					asOf: {
						type: "string",
						required: true
					},
					latestNav: {
						type: "number",
						required: true
					},
					returns: {
						type: "object",
						properties: {
							month1: {
								type: "string",
								required: true
							},
							month3: {
								type: "string",
								required: true
							},
							month6: {
								type: "string",
								required: true
							},
							year1: {
								type: "string",
								required: true
							}
						},
						additionalProperties: false,
						required: true
					},
					latestScaleYi: {
						oneOf: [{ type: "number" }, { type: "null" }],
						required: true
					},
					manager: {
						type: "string",
						required: true
					},
					top3: {
						type: "array",
						items: {
							type: "object",
							properties: {
								code: {
									type: "string",
									required: true
								},
								name: {
									type: "string",
									required: true
								},
								navPct: {
									type: "number",
									required: true
								}
							},
							additionalProperties: false
						},
						required: true
					},
					gaps: {
						type: "array",
						items: { type: "string" },
						required: true
					},
					live: {
						type: "boolean",
						required: true
					},
					offline: {
						type: "boolean",
						required: true
					},
					asOfDate: {
						oneOf: [{ type: "string" }, { type: "null" }],
						required: true
					},
					sourceQuality: {
						type: "array",
						items: {
							type: "object",
							properties: {
								source: {
									type: "string",
									required: true
								},
								requested: {
									type: "integer",
									required: true
								},
								succeeded: {
									type: "integer",
									required: true
								},
								fieldsPresent: {
									type: "integer",
									required: true
								},
								parseWarnings: {
									type: "array",
									items: { type: "string" },
									required: true
								},
								degraded: {
									type: "boolean",
									required: true
								}
							},
							additionalProperties: false
						},
						required: true
					},
					version: {
						type: "string",
						required: true
					},
					cardPath: {
						type: "string",
						required: true
					},
					snapshotPath: {
						type: "string",
						required: true
					}
				},
				additionalProperties: false
			},
			render: (_args, value) => [{
				type: "text",
				text: renderCard(value)
			}],
			presentationMeta: (_args, value) => ({
				kind: "snapshot",
				...value
			})
		},
		presentCall: (args) => ({
			card: "generic",
			title: `fund_snapshot ${args.code}`,
			kind: "fetch"
		}),
		async execute(args, exec) {
			const offline = args.offline ?? deps.config.offline;
			const run = await runSnapshotCard(deps, args.code, exec.agent, {
				...args.offline === void 0 ? {} : { offline: args.offline },
				...args.asOfDate === void 0 ? {} : { asOfDate: args.asOfDate },
				signal: exec.signal
			});
			return cardValueOf(run.snapshot, run, offline);
		}
	});
}
// src/tools/headline-schema.ts
const nullableString = { oneOf: [{ type: "string" }, { type: "null" }] };
const nullableNumber = { oneOf: [{ type: "number" }, { type: "null" }] };
const nullableInteger = { oneOf: [{ type: "integer" }, { type: "null" }] };
const HEADLINE_HOLDING_SCHEMA = {
	type: "object",
	properties: {
		code: {
			type: "string",
			required: true
		},
		name: {
			type: "string",
			required: true
		},
		navPct: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_WINDOW_SCHEMA = {
	type: "object",
	properties: {
		label: {
			type: "string",
			required: true
		},
		periodReturnPct: {
			type: "number",
			required: true
		},
		annualizedReturnPct: {
			type: "number",
			required: true
		},
		volatilityPct: {
			type: "number",
			required: true
		},
		maxDrawdownPct: {
			type: "number",
			required: true
		},
		sharpe: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_DISTRIBUTION_SCHEMA = {
	type: "object",
	properties: {
		label: {
			type: "string",
			required: true
		},
		pct: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_BENCHMARK_SCHEMA = {
	type: "object",
	properties: {
		label: {
			type: "string",
			required: true
		},
		valuePct: {
			type: "number",
			required: true
		},
		fundPct: {
			type: "number",
			required: true
		},
		excessPct: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_NAV_SCHEMA = {
	type: "object",
	properties: {
		t: {
			type: "number",
			required: true
		},
		nav: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_HOLDINGS_SCHEMA = {
	type: "object",
	properties: {
		top3Pct: {
			type: "number",
			required: true
		},
		top10Pct: {
			type: "number",
			required: true
		},
		hhi: {
			type: "number",
			required: true
		},
		top: {
			type: "array",
			items: HEADLINE_HOLDING_SCHEMA,
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_STYLE_SCHEMA = {
	type: "object",
	properties: {
		sizeDistribution: {
			type: "array",
			items: HEADLINE_DISTRIBUTION_SCHEMA,
			required: true
		},
		valueDistribution: {
			type: "array",
			items: HEADLINE_DISTRIBUTION_SCHEMA,
			required: true
		},
		coverage: {
			type: "string",
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_MANAGER_SCHEMA = {
	type: "object",
	properties: {
		name: {
			type: "string",
			required: true
		},
		tenureStart: {
			...nullableString,
			required: true
		},
		tenureReturnPct: {
			...nullableNumber,
			required: true
		},
		managedFundCount: {
			...nullableInteger,
			required: true
		},
		beatPeerCount: {
			...nullableInteger,
			required: true
		}
	},
	additionalProperties: false
};
const HEADLINE_ALLOCATION_SCHEMA = {
	type: "object",
	properties: {
		date: {
			type: "string",
			required: true
		},
		stockPct: {
			type: "number",
			required: true
		},
		bondPct: {
			type: "number",
			required: true
		},
		cashPct: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
/** Bounded structured snapshot headline used by tool results. */
const FUND_HEADLINE_SCHEMA = {
	type: "object",
	properties: {
		code: {
			type: "string",
			required: true
		},
		name: {
			type: "string",
			required: true
		},
		asOfDate: {
			...nullableString,
			required: true
		},
		latestNav: {
			type: "number",
			required: true
		},
		latestDate: {
			type: "string",
			required: true
		},
		windows: {
			type: "array",
			items: HEADLINE_WINDOW_SCHEMA,
			required: true
		},
		holdings: {
			oneOf: [HEADLINE_HOLDINGS_SCHEMA, { type: "null" }],
			required: true
		},
		style: {
			oneOf: [HEADLINE_STYLE_SCHEMA, { type: "null" }],
			required: true
		},
		manager: {
			...HEADLINE_MANAGER_SCHEMA,
			required: true
		},
		benchmark: {
			type: "array",
			items: HEADLINE_BENCHMARK_SCHEMA,
			required: true
		},
		latestScaleYi: {
			...nullableNumber,
			required: true
		},
		assetAllocation: {
			oneOf: [HEADLINE_ALLOCATION_SCHEMA, { type: "null" }],
			required: true
		},
		sparkline: {
			type: "array",
			items: HEADLINE_NAV_SCHEMA,
			required: true
		}
	},
	additionalProperties: false
};
/** Required or nullable form of the headline schema for outer result objects. */
const nullableHeadlineSchema = {
	oneOf: [FUND_HEADLINE_SCHEMA, { type: "null" }],
	required: true
};
/** Required form of the headline schema for outer result objects. */
const requiredHeadlineSchema = {
	...FUND_HEADLINE_SCHEMA,
	required: true
};
// src/tools/research.ts
/**
* The `fund_research` tool: the full deterministic research pipeline for one
* Chinese public mutual fund — acquire (or read the snapshot layer offline),
* compute, assemble, verify citations, seal the versioned report, and append
* the audit events. Long runs can be delegated to a `fund-report` background
* job over `ctx.jobs`. Research only — not investment advice.
* @module dsh-fund-research/tools/research
*/
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
const FUND_REPORT_JOB_KIND = "fund-report";
/** Project the fan-out entries into the summary value. */
function summaryValueOf(entries) {
	return {
		kind: "summary",
		funds: entries,
		gaps: entries.filter((entry) => entry.error !== null).map((entry) => entry.code)
	};
}
/** Resolve the requested fund codes from `code` and/or `codes` (validated later, per run). */
function resolveCodes(args) {
	if (args.code !== void 0 && args.codes !== void 0) throw new Error("fund_research accepts only one of `code` or `codes`, not both");
	if (args.codes !== void 0 && args.codes.length === 0) throw new Error("fund_research `codes` must be a non-empty array");
	const raw = args.codes ?? (args.code === void 0 ? [] : [args.code]);
	if (raw.length === 0) throw new Error("fund_research requires `code` or a non-empty `codes` array");
	const seen = /* @__PURE__ */ new Set();
	const codes = [];
	for (const entry of raw) if (!seen.has(entry)) {
		seen.add(entry);
		codes.push(entry);
	}
	return codes;
}
/** Render the multi-fund summary card. */
function renderSummary(value) {
	const lines = [`fund_research 多基金汇总 — 仅供研究参考，不构成投资建议`];
	for (const fund of value.funds) if (fund.error !== null) lines.push(`- ${fund.code}：失败（${fund.error}）`);
	else {
		const v = fund.verdicts;
		lines.push(`- ${fund.code} ${fund.name ?? ""}：版本 ${fund.version ?? ""}，asOf ${fund.asOfDate ?? "—"}，报告 ${fund.reportPath ?? ""}（verified ${v?.verified ?? 0} / mismatch ${v?.mismatch ?? 0} / not-found ${v?.notFound ?? 0}）`);
		if (fund.gaps.length > 0) lines.push(`  - 数据缺口：${fund.gaps.join("、")}`);
	}
	if (value.gaps.length > 0) lines.push(`失败项（已隔离，不影响其余）：${value.gaps.join("、")}`);
	return lines.join("\n");
}
/** Render the model-facing summary of one sealed report. */
function renderResearch(value) {
	if (value.kind === "background") return `fund_research 后台任务已启动：${value.jobId}（用 job_read 查看进度与结果）`;
	if (value.kind === "summary") return renderSummary(value);
	const v = value.verdicts;
	const lines = [
		`${value.name}（${value.code}）研究报告已封存 — 仅供研究参考，不构成投资建议`,
		`版本目录 ${value.version}；报告 ${value.reportPath}`,
		`manifest ${value.manifestPath}（报告 sha256 ${value.reportSha256.slice(0, 12)}…）`,
		`数字回溯表核查（${value.verifyEngine}）：verified ${v.verified} / mismatch ${v.mismatch} / not-found ${v.notFound} / unverifiable ${v.unverifiable}`
	];
	const headlineWindow = value.headline.windows.find((window) => window.label === "近1年") ?? value.headline.windows[0];
	if (headlineWindow !== void 0) lines.push(`最新净值 ${value.headline.latestNav}（${value.headline.latestDate}）；${headlineWindow.label} ${headlineWindow.periodReturnPct}% / 最大回撤 ${headlineWindow.maxDrawdownPct}% / Sharpe ${headlineWindow.sharpe}`);
	if (value.gaps.length > 0) lines.push(`数据缺口（报告对应章节已声明）：${value.gaps.join("、")}`);
	if (value.asOfDate !== null) lines.push(`asOf 截点：${value.asOfDate}（仅净值序列按该日期截断；持仓、规模、收益与经理等其余数据为采集日快照）`);
	lines.push(`采集方式：${value.live ? "实时采集" : "快照复用"}${value.offline ? "（offline）" : ""}；章节：${value.sections.join("、")}`);
	return lines.join("\n");
}
/** Compact per-fund metrics carried by the summary card (UI-only). */
function headlineCardMetricsOf(headline) {
	const window = headline.windows.find((entry) => entry.label === "近1年") ?? headline.windows[0];
	return {
		latestNav: headline.latestNav,
		latestDate: headline.latestDate,
		window: window === void 0 ? null : {
			label: window.label,
			periodReturnPct: window.periodReturnPct,
			maxDrawdownPct: window.maxDrawdownPct,
			sharpe: window.sharpe
		},
		latestScaleYi: headline.latestScaleYi,
		top3Pct: headline.holdings?.top3Pct ?? null,
		manager: headline.manager.name
	};
}
/** Project one run into the canonical value. */
function researchValueOf(run, offline) {
	return {
		kind: "sealed",
		code: run.snapshot.code,
		name: run.snapshot.name,
		version: run.seal.version,
		reportPath: run.seal.reportPathRel,
		manifestPath: run.seal.manifestPathRel,
		snapshotPath: run.seal.snapshotPathRel,
		reportSha256: run.seal.manifest.reportSha256,
		manifestSha256: run.seal.manifestSha256,
		snapshotSha256: run.seal.manifest.snapshotSha256,
		verifyEngine: run.outcome.engine,
		verdicts: run.verdicts,
		gaps: run.snapshot.gaps,
		headline: headlineOf(run.snapshot),
		sections: run.sections,
		live: run.live,
		offline,
		asOfDate: run.snapshot.asOf ?? null,
		sourceQuality: sourceQualityOf(run.discovery)
	};
}
/** Validate the section selection against the known section ids. */
function parseSections(input) {
	if (input === void 0) return void 0;
	const known = new Set(ALL_SECTIONS.filter((id) => id !== "appendix"));
	for (const section of input) if (!known.has(section)) throw new Error(`unknown section ${JSON.stringify(section)}; known: ${[...known].join(", ")}`);
	return input;
}
/**
* Build the `fund_research` tool definition.
* @param deps - shared tool dependencies.
* @returns the registry-ready tool definition.
*/
function buildResearchTool(deps) {
	return defineTool({
		name: "fund_research",
		description: "Run a full deterministic research pipeline for one or more Chinese public mutual funds: collect public data (Tiantian Fund/Eastmoney), compute performance decomposition, holdings penetration…",
		parameters: {
			code: {
				type: "string",
				description: "Six-digit fund code, e.g. \"161725\" (single fund). Mutually exclusive with `codes`."
			},
			codes: {
				type: "array",
				items: { type: "string" },
				description: "Multiple six-digit fund codes (fan-out with per-fund failure isolation; returns a summary). Mutually exclusive with `code`."
			},
			sections: {
				type: "array",
				items: { type: "string" },
				description: "Section ids to render (overview/performance/holdings/style/manager/benchmark/risk/disclaimer). Defaults to all."
			},
			offline: {
				type: "boolean",
				description: "Read the stored snapshot layer only (no network). Defaults to the plugin config."
			},
			asOfDate: {
				type: "string",
				description: "ISO 8601 date (YYYY-MM-DD) cutoff: only the NAV series is truncated to on-or-before this date; holdings/scale/returns/manager remain collection-day snapshots and may be later. Empty = no…"
			},
			resume: {
				type: "boolean",
				description: "Resume the recorded run-state (reuses the sealed artifacts of completed stages). Rejects a fingerprint mismatch. Default false."
			},
			includeComparison: {
				type: "boolean",
				description: "Render a deterministic 与上次对比 section against the previous .tracking.jsonl record for the same fund; missing evidence is declared as a gap. Default false."
			},
			includeWalkForward: {
				type: "boolean",
				description: "Render a deterministic 样本外稳定性摘要 (walk-forward) section with rolling-window return/Sharpe sign persistence and mean/std. Statistical description only, not a prediction. Default false."
			},
			background: {
				type: "boolean",
				description: "Run as a background job (returns a job id handle). Default false."
			}
		},
		output: {
			schema: { oneOf: [
				{
					type: "object",
					properties: {
						kind: {
							type: "string",
							const: "sealed",
							required: true
						},
						code: {
							type: "string",
							required: true
						},
						name: {
							type: "string",
							required: true
						},
						version: {
							type: "string",
							required: true
						},
						reportPath: {
							type: "string",
							required: true
						},
						manifestPath: {
							type: "string",
							required: true
						},
						snapshotPath: {
							type: "string",
							required: true
						},
						reportSha256: {
							type: "string",
							required: true
						},
						manifestSha256: {
							type: "string",
							required: true
						},
						snapshotSha256: {
							type: "string",
							required: true
						},
						verifyEngine: {
							type: "string",
							required: true
						},
						verdicts: {
							type: "object",
							properties: {
								verified: {
									type: "integer",
									required: true
								},
								mismatch: {
									type: "integer",
									required: true
								},
								notFound: {
									type: "integer",
									required: true
								},
								unverifiable: {
									type: "integer",
									required: true
								}
							},
							additionalProperties: false,
							required: true
						},
						gaps: {
							type: "array",
							items: { type: "string" },
							required: true
						},
						headline: {
							...FUND_HEADLINE_SCHEMA,
							required: true
						},
						sections: {
							type: "array",
							items: { type: "string" },
							required: true
						},
						live: {
							type: "boolean",
							required: true
						},
						offline: {
							type: "boolean",
							required: true
						},
						asOfDate: {
							oneOf: [{ type: "string" }, { type: "null" }],
							required: true
						},
						sourceQuality: {
							type: "array",
							items: {
								type: "object",
								properties: {
									source: {
										type: "string",
										required: true
									},
									requested: {
										type: "integer",
										required: true
									},
									succeeded: {
										type: "integer",
										required: true
									},
									fieldsPresent: {
										type: "integer",
										required: true
									},
									parseWarnings: {
										type: "array",
										items: { type: "string" },
										required: true
									},
									degraded: {
										type: "boolean",
										required: true
									}
								},
								additionalProperties: false
							},
							required: true
						}
					},
					additionalProperties: false
				},
				{
					type: "object",
					properties: {
						kind: {
							type: "string",
							const: "background",
							required: true
						},
						jobId: {
							type: "string",
							required: true
						}
					},
					additionalProperties: false
				},
				{
					type: "object",
					properties: {
						kind: {
							type: "string",
							const: "summary",
							required: true
						},
						funds: {
							type: "array",
							items: {
								type: "object",
								properties: {
									code: {
										type: "string",
										required: true
									},
									name: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									version: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									asOfDate: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									snapshotSha256: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									reportSha256: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									verdicts: {
										oneOf: [{
											type: "object",
											properties: {
												verified: {
													type: "integer",
													required: true
												},
												mismatch: {
													type: "integer",
													required: true
												},
												notFound: {
													type: "integer",
													required: true
												},
												unverifiable: {
													type: "integer",
													required: true
												}
											},
											additionalProperties: false
										}, { type: "null" }],
										required: true
									},
									reportPath: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									},
									gaps: {
										type: "array",
										items: { type: "string" },
										required: true
									},
									headline: nullableHeadlineSchema,
									error: {
										oneOf: [{ type: "string" }, { type: "null" }],
										required: true
									}
								},
								additionalProperties: false
							},
							required: true
						},
						gaps: {
							type: "array",
							items: { type: "string" },
							required: true
						}
					},
					additionalProperties: false
				}
			] },
			render: (_args, value) => [{
				type: "text",
				text: renderResearch(value)
			}],
			presentationMeta: (_args, value) => {
				const current = value;
				if (current.kind === "background") return {
					kind: "background",
					jobId: current.jobId
				};
				if (current.kind === "summary") return {
					kind: "summary",
					count: current.funds.length,
					failed: current.gaps.length,
					funds: current.funds.map((fund) => ({
						code: fund.code,
						name: fund.name,
						reportPath: fund.reportPath,
						verdicts: fund.verdicts,
						gaps: fund.gaps,
						error: fund.error,
						metrics: fund.headline === null ? null : headlineCardMetricsOf(fund.headline)
					}))
				};
				return {
					kind: "sealed",
					code: current.code,
					name: current.name,
					version: current.version,
					reportPath: current.reportPath,
					manifestPath: current.manifestPath,
					snapshotPath: current.snapshotPath,
					reportSha256: current.reportSha256,
					manifestSha256: current.manifestSha256,
					snapshotSha256: current.snapshotSha256,
					verifyEngine: current.verifyEngine,
					verdicts: current.verdicts,
					gaps: current.gaps,
					sections: current.sections,
					live: current.live,
					offline: current.offline,
					asOfDate: current.asOfDate,
					sourceQuality: current.sourceQuality,
					headline: current.headline
				};
			}
		},
		presentCall: (args) => {
			const root = deps.config.reportRoot;
			const codes = args.codes ?? (args.code === void 0 ? [] : [args.code]);
			const locations = codes.map((code) => ({ path: path.isAbsolute(root) ? path.join(root, code) : `${root}/${code}/` }));
			return {
				card: "generic",
				title: `fund_research ${codes.join(",")}`,
				kind: "edit",
				locations
			};
		},
		presentResult: (_args, result) => {
			const meta = result.meta;
			if (meta?.kind === "sealed" && typeof meta.reportPath === "string") return {
				card: "generic",
				title: `fund_research → ${meta.reportPath}`
			};
			if (meta?.kind === "summary") return {
				card: "generic",
				title: `fund_research → ${meta.count ?? 0} funds`
			};
		},
		async execute(args, exec) {
			const sections = parseSections(args.sections);
			const offline = args.offline ?? deps.config.offline;
			const codes = resolveCodes(args);
			const multi = Array.isArray(args.codes);
			const runOptions = {
				...sections === void 0 ? {} : { sections },
				...args.offline === void 0 ? {} : { offline: args.offline },
				...args.asOfDate === void 0 ? {} : { asOfDate: args.asOfDate },
				...args.resume === void 0 ? {} : { resume: args.resume },
				...args.includeComparison === void 0 ? {} : { includeComparison: args.includeComparison },
				...args.includeWalkForward === void 0 ? {} : { includeWalkForward: args.includeWalkForward }
			};
			/** One pipeline execution: a single sealed report, or a fan-out summary. */
			const pipeline = async (agent, signal, onProgress) => {
				const options = {
					...runOptions,
					signal,
					...onProgress === void 0 ? {} : { onProgress }
				};
				if (multi || codes.length > 1) return summaryValueOf(await runResearchFanOut(deps, codes, agent, options));
				return researchValueOf(await runResearch(deps, codes[0], agent, options), offline);
			};
			if (args.background === true) {
				const jobs = deps.ctx.get("jobs");
				if (jobs === void 0) throw new Error("background mode requires the ctx.jobs service (shipped in dsh-base); rerun without background: true");
				if (exec.agent === void 0) throw new Error("background mode requires an agent-owned execution; rerun without background: true");
				const owner = exec.agent;
				const jobId = jobs.start({
					kind: FUND_REPORT_JOB_KIND,
					label: `fund_research ${codes.join(",")}`,
					owner: owner.id,
					run: (handle) => {
						const abort = new AbortController();
						const progress = [];
						const emit = (line) => {
							progress.push(line);
							handle?.append(line);
						};
						emit(`fund_research ${codes.join(",")}: started`);
						handle?.updateProgress?.("starting");
						return {
							cancel: () => {
								abort.abort();
							},
							done: (async () => {
								try {
									const value = await pipeline(owner, abort.signal, (line) => handle?.updateProgress?.(line));
									emit(renderResearch(value));
									return {
										status: "completed",
										detail: value.kind === "sealed" ? `sealed ${value.version}` : value.kind === "summary" ? `summary ${value.funds.length} funds` : "background",
										result: renderResearch(value),
										output: renderResearch(value)
									};
								} catch (error) {
									const message = error instanceof Error ? error.message : String(error);
									emit(`failed: ${message}`);
									return {
										status: abort.signal.aborted ? "killed" : "failed",
										detail: message
									};
								}
							})(),
							readOutput: () => progress.splice(0).join("\n")
						};
					}
				});
				return {
					kind: "background",
					jobId: String(jobId)
				};
			}
			return await pipeline(exec.agent, exec.signal);
		}
	});
}
// src/tools/search.ts
/**
* The optional `fund_search` tool: resolve a code or fund name through the
* public Eastmoney suggestion API, without sealing a report. Search results
* are only candidates; a full research run still requires `fund_research`.
* @module dsh-fund-research/tools/search
*/
/** Render search candidates for the model. */
function renderSearch(value) {
	const lines = [`基金搜索 "${value.query}" — ${value.count} 个候选（仅供研究参考，不构成投资建议）`];
	if (value.results.length === 0) {
		lines.push("未找到匹配的基金候选；请补充名称或六位基金代码后重试。");
		return lines.join("\n");
	}
	for (const hit of value.results) {
		const parts = [`- ${hit.code} ${hit.name}`];
		if (hit.type !== "") parts.push(`（${hit.type}）`);
		if (hit.latestNav !== null) parts.push(`最新净值 ${hit.latestNav}`);
		if (hit.latestDate !== null) parts.push(`@ ${hit.latestDate}`);
		if (hit.manager !== null) parts.push(`经理 ${hit.manager}`);
		lines.push(parts.join(" "));
	}
	lines.push("候选只用于定位代码；请用 fund_research / fund_snapshot 获取可回溯数据。");
	return lines.join("\n");
}
/**
* Build the `fund_search` tool definition.
* @param deps - shared tool dependencies.
* @returns the registry-ready tool definition.
*/
function buildSearchTool(deps) {
	return defineTool({
		name: "fund_search",
		description: "Resolve a Chinese public fund code or name to candidate funds with the public Eastmoney suggestion API. Returns codes, names, fund type, latest NAV/date, manager and company. Use this before…",
		parameters: {
			query: {
				type: "string",
				description: "Fund name, partial name, pinyin, or six-digit code, e.g. \"161725\" or \"白酒\".",
				required: true
			},
			limit: {
				type: "integer",
				description: "Maximum number of fund candidates to return (1-20, default 10)."
			}
		},
		output: {
			schema: {
				type: "object",
				properties: {
					kind: {
						type: "string",
						const: "search",
						required: true
					},
					query: {
						type: "string",
						required: true
					},
					count: {
						type: "integer",
						required: true
					},
					results: {
						type: "array",
						required: true,
						items: {
							type: "object",
							properties: {
								code: {
									type: "string",
									required: true
								},
								name: {
									type: "string",
									required: true
								},
								type: {
									type: "string",
									required: true
								},
								pinyin: {
									oneOf: [{ type: "string" }, { type: "null" }],
									required: true
								},
								manager: {
									oneOf: [{ type: "string" }, { type: "null" }],
									required: true
								},
								company: {
									oneOf: [{ type: "string" }, { type: "null" }],
									required: true
								},
								latestNav: {
									oneOf: [{ type: "number" }, { type: "null" }],
									required: true
								},
								latestDate: {
									oneOf: [{ type: "string" }, { type: "null" }],
									required: true
								}
							},
							additionalProperties: false
						}
					},
					source: {
						type: "object",
						required: true,
						properties: {
							url: {
								type: "string",
								required: true
							},
							sha256: {
								type: "string",
								required: true
							},
							fetchedAt: {
								type: "number",
								required: true
							},
							ok: {
								type: "boolean",
								required: true
							},
							error: { type: "string" }
						},
						additionalProperties: false
					},
					offline: {
						type: "boolean",
						required: true
					}
				},
				additionalProperties: false
			},
			render: (_args, value) => [{
				type: "text",
				text: renderSearch(value)
			}],
			presentationMeta: (_args, value) => ({ ...value })
		},
		presentCall: (args) => ({
			card: "generic",
			title: `fund_search ${args.query}`,
			kind: "fetch"
		}),
		isConcurrencySafe: () => true,
		async execute(args, exec) {
			const query = typeof args.query === "string" ? args.query.trim() : "";
			if (query === "" || query.length > 80) throw new Error("fund_search query must be 1-80 characters");
			const limit = args.limit ?? 10;
			if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) throw new Error("fund_search limit must be an integer between 1 and 20");
			if (deps.config.offline) throw new Error("fund_search requires network access; offline mode is enabled");
			const url = searchUrl(deps.config.searchBaseUrl, query);
			const text = await deps.store.fetcher.fetchText(url, "https://fund.eastmoney.com/", exec.signal);
			const fetchedAt = Date.now();
			const results = parseSearchPage(text).slice(0, limit);
			return {
				kind: "search",
				query,
				count: results.length,
				results,
				source: {
					url,
					sha256: sha256Of(text),
					fetchedAt,
					ok: true
				},
				offline: deps.config.offline
			};
		}
	});
}
// src/comparison.ts
/** The three aligned windows exposed by `fund_compare`. */
const COMPARISON_WINDOWS = {
	"1y": {
		key: "1y",
		label: "近1年",
		lookbackDays: 365
	},
	"3y": {
		key: "3y",
		label: "近3年",
		lookbackDays: 1095
	},
	all: {
		key: "all",
		label: "成立以来",
		lookbackDays: null
	}
};
/**
* The earliest latest-NAV instant among snapshots: the common comparison end.
* @param snapshots - snapshots with non-empty NAV series.
* @returns the common end instant.
*/
function commonNavEnd(snapshots) {
	const ends = snapshots.map((snapshot) => snapshot.raw.navTrend.at(-1)?.t);
	if (ends.some((end) => end === void 0)) throw new Error("comparison snapshot has an empty NAV series");
	return Math.min(...ends.filter((end) => end !== void 0));
}
/**
* NAV points of one snapshot inside a common aligned window.
* @param snapshot - the fund snapshot.
* @param commonEnd - common end instant.
* @param window - aligned window definition.
* @returns points on or before the common end and inside the lookback.
*/
function alignedNavPoints(snapshot, commonEnd, window) {
	const lookbackMs = window.lookbackDays === null ? null : window.lookbackDays * 864e5;
	return snapshot.raw.navTrend.filter((point) => point.t <= commonEnd && (lookbackMs === null || point.t >= commonEnd - lookbackMs));
}
/** Compact a full window metric for the comparison/portfolio output. */
function compactComparisonWindow(metric) {
	return {
		label: metric.label,
		start: metric.start,
		end: metric.end,
		days: metric.days,
		periodReturnPct: metric.periodReturnPct,
		annualizedReturnPct: metric.annualizedReturnPct,
		volatilityPct: metric.volatilityPct,
		maxDrawdownPct: metric.maxDrawdownPct,
		sharpe: metric.sharpe
	};
}
/** Aggregate top-10 holdings across snapshots, retaining stocks held by at least two funds. */
function commonHoldingsOf(snapshots, limit) {
	const map = /* @__PURE__ */ new Map();
	for (const snapshot of snapshots) for (const row of snapshot.raw.holdings?.rows ?? []) {
		const entry = map.get(row.code) ?? {
			name: row.name,
			funds: /* @__PURE__ */ new Set(),
			combinedNavPct: 0,
			perFund: []
		};
		entry.name = row.name;
		entry.funds.add(snapshot.code);
		entry.combinedNavPct += row.navPct;
		entry.perFund.push({
			code: snapshot.code,
			navPct: row.navPct
		});
		map.set(row.code, entry);
	}
	return [...map.entries()].filter(([, entry]) => entry.funds.size >= 2).map(([code, entry]) => ({
		code,
		name: entry.name,
		funds: entry.funds.size,
		combinedNavPct: round4(entry.combinedNavPct),
		perFund: entry.perFund
	})).sort((a, b) => b.funds - a.funds || b.combinedNavPct - a.combinedNavPct || a.code.localeCompare(b.code)).slice(0, limit);
}
/**
* Compare already-computed snapshots over a common aligned window.
* @param snapshots - one snapshot per fund (at least one; `fund_compare` requires two).
* @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
* @param window - aligned window definition.
* @param commonHoldingLimit - maximum common holdings rows (default 20).
* @returns the deterministic comparison.
*/
function compareSnapshots(snapshots, riskFreeRate, window, commonHoldingLimit = 20) {
	if (snapshots.length === 0) throw new Error("comparison needs at least one snapshot");
	const commonEnd = commonNavEnd(snapshots);
	const gaps = [];
	const rows = snapshots.map((snapshot) => {
		const points = alignedNavPoints(snapshot, commonEnd, window);
		let aligned = null;
		if (points.length < 2) gaps.push(`aligned-window:${snapshot.code}`);
		else try {
			aligned = compactComparisonWindow(windowMetrics(points, window.label, riskFreeRate));
		} catch (error) {
			gaps.push(`aligned-window:${snapshot.code}:${error instanceof Error ? error.message : String(error)}`);
		}
		return {
			code: snapshot.code,
			name: snapshot.name,
			headline: headlineOf(snapshot),
			window: aligned,
			gaps: snapshot.gaps
		};
	});
	return {
		commonEnd,
		commonEndDate: dateOf(commonEnd),
		window,
		rows,
		commonHoldings: commonHoldingsOf(snapshots, commonHoldingLimit),
		gaps
	};
}
// src/tools/compare-schema.ts
const COMPARISON_WINDOW_SCHEMA = {
	type: "object",
	properties: {
		label: {
			type: "string",
			required: true
		},
		start: {
			type: "string",
			required: true
		},
		end: {
			type: "string",
			required: true
		},
		days: {
			type: "integer",
			required: true
		},
		periodReturnPct: {
			type: "number",
			required: true
		},
		annualizedReturnPct: {
			type: "number",
			required: true
		},
		volatilityPct: {
			type: "number",
			required: true
		},
		maxDrawdownPct: {
			type: "number",
			required: true
		},
		sharpe: {
			type: "number",
			required: true
		}
	},
	additionalProperties: false
};
/** Canonical output schema for `fund_compare`. */
const FUND_COMPARE_SCHEMA = {
	type: "object",
	properties: {
		kind: {
			type: "string",
			const: "comparison",
			required: true
		},
		version: {
			type: "string",
			required: true
		},
		reportPath: {
			type: "string",
			required: true
		},
		dataPath: {
			type: "string",
			required: true
		},
		manifestPath: {
			type: "string",
			required: true
		},
		reportSha256: {
			type: "string",
			required: true
		},
		dataSha256: {
			type: "string",
			required: true
		},
		manifestSha256: {
			type: "string",
			required: true
		},
		commonEndDate: {
			type: "string",
			required: true
		},
		windowKey: {
			type: "string",
			enum: [
				"1y",
				"3y",
				"all"
			],
			required: true
		},
		windowLabel: {
			type: "string",
			required: true
		},
		asOfDate: {
			oneOf: [{ type: "string" }, { type: "null" }],
			required: true
		},
		funds: {
			type: "array",
			items: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					name: {
						type: "string",
						required: true
					},
					snapshotPath: {
						type: "string",
						required: true
					},
					snapshotSha256: {
						type: "string",
						required: true
					},
					live: {
						type: "boolean",
						required: true
					},
					gaps: {
						type: "array",
						items: { type: "string" },
						required: true
					},
					headline: requiredHeadlineSchema,
					window: {
						oneOf: [COMPARISON_WINDOW_SCHEMA, { type: "null" }],
						required: true
					}
				},
				additionalProperties: false
			},
			required: true
		},
		commonHoldings: {
			type: "array",
			items: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					name: {
						type: "string",
						required: true
					},
					funds: {
						type: "integer",
						required: true
					},
					combinedNavPct: {
						type: "number",
						required: true
					},
					perFund: {
						type: "array",
						items: {
							type: "object",
							properties: {
								code: {
									type: "string",
									required: true
								},
								navPct: {
									type: "number",
									required: true
								}
							},
							additionalProperties: false
						},
						required: true
					}
				},
				additionalProperties: false
			},
			required: true
		},
		gaps: {
			type: "array",
			items: { type: "string" },
			required: true
		},
		failed: {
			type: "array",
			items: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					error: {
						type: "string",
						required: true
					}
				},
				additionalProperties: false
			},
			required: true
		}
	},
	additionalProperties: false
};
// src/tools/background.ts
/** Shared schema for the background canonical value. */
const BACKGROUND_VALUE_SCHEMA = {
	type: "object",
	properties: {
		kind: {
			type: "string",
			const: "background",
			required: true
		},
		jobId: {
			type: "string",
			required: true
		}
	},
	additionalProperties: false
};
/**
* Start a background job over the optional jobs service. Fails loud when the
* service or owner is missing. The job result carries the rendered canonical
* value and a compact detail; listener failures never change the tool result.
* @param ctx - plugin context carrying the optional jobs service.
* @param options - job kind/label/owner and pipeline callbacks.
* @returns the background canonical value with the job id.
*/
function startBackgroundJob(ctx, options) {
	const jobs = ctx.get("jobs");
	if (jobs === void 0) throw new Error("background mode requires the ctx.jobs service (shipped in dsh-base); rerun without background: true");
	if (options.owner === void 0) throw new Error("background mode requires an agent-owned execution; rerun without background: true");
	const owner = options.owner;
	const jobId = jobs.start({
		kind: options.kind,
		label: options.label,
		owner,
		run: (handle) => {
			const abort = new AbortController();
			const progress = [];
			const emit = (line) => {
				progress.push(line);
				handle?.append(line);
			};
			emit(`${options.label}: started`);
			handle?.updateProgress?.("starting");
			return {
				cancel: () => {
					abort.abort();
				},
				done: (async () => {
					try {
						const value = await options.run(abort.signal, (line) => handle?.updateProgress?.(line));
						const rendered = options.render(value);
						emit(rendered);
						return {
							status: "completed",
							detail: options.detail(value),
							result: rendered,
							output: rendered
						};
					} catch (error) {
						const message = error instanceof Error ? error.message : String(error);
						emit(`failed: ${message}`);
						return {
							status: abort.signal.aborted ? "killed" : "failed",
							detail: message
						};
					}
				})(),
				readOutput: () => progress.splice(0).join("\n")
			};
		}
	});
	return {
		kind: "background",
		jobId: String(jobId)
	};
}
// src/tools/compare.ts
/**
* The `fund_compare` tool: acquire (or reuse) snapshots for two to eight funds,
* align them on a common date, compute aligned-window metrics and top-holding
* overlap, and seal a versioned comparison directory with the full snapshots.
* Research only — no recommendation. Deterministic computations; failures are
* isolated per fund and declared.
* @module dsh-fund-research/tools/compare
*/
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
const FUND_COMPARE_JOB_KIND = "fund-compare";
/** Percent formatter for comparison reports. */
function pct$1(value) {
	return value === null || value === void 0 ? "—" : `${value}%`;
}
/** Render the human comparison report. */
function renderCompareReport(artifact, reportFile, dataFile, manifestFile) {
	const lines = [
		"# 多基金对比研究",
		"",
		"> 仅供研究参考，不构成投资建议。共同重仓与对齐窗口均为描述性统计，不代表配置建议。",
		"",
		`- 对齐截止日：**${artifact.commonEndDate}**（取所有成功基金最新净值日期的较早者）`,
		`- 对比窗口：**${artifact.window.label}**（按各基金在该窗口内的净值计算）`,
		`- 无风险利率：${artifact.riskFreeRate}（配置项）`,
		`- asOf 截点：${artifact.asOf ?? "无"}`,
		"",
		"## 对齐窗口业绩",
		"",
		"| 基金 | 代码 | 区间 | 交易日 | 区间收益 | 年化收益 | 年化波动 | 最大回撤 | Sharpe |",
		"|---|---|---|---|---|---|---|---|---|"
	];
	for (const fund of artifact.funds) {
		const w = fund.window;
		lines.push(`| ${fund.name} | ${fund.code} | ${w === null ? "数据不足" : `${w.start} ~ ${w.end}`} | ${w?.days ?? "—"} | ${pct$1(w?.periodReturnPct)} | ${pct$1(w?.annualizedReturnPct)} | ${pct$1(w?.volatilityPct)} | ${pct$1(w?.maxDrawdownPct)} | ${w?.sharpe ?? "—"} |`);
	}
	lines.push("", "## 最新概况（各基金采集日口径）", "", "| 基金 | 代码 | 最新净值 | 净值日期 | 规模（亿） | 经理 | 前三大重仓 |", "|---|---|---|---|---|---|---|");
	for (const fund of artifact.funds) {
		const h = fund.headline;
		const top3 = h.holdings === null || h.holdings.top.length === 0 ? "—" : h.holdings.top.slice(0, 3).map((row) => `${row.name} ${row.navPct}%`).join("、");
		lines.push(`| ${h.name} | ${h.code} | ${h.latestNav} | ${h.latestDate} | ${h.latestScaleYi ?? "—"} | ${h.manager.name || "—"} | ${top3} |`);
	}
	lines.push("", "## 共同重仓（各基金前十大重仓中，至少两只基金持有的股票）", "");
	if (artifact.commonHoldings.length === 0) lines.push("**数据缺口**：没有找到至少两只基金共同持有的前十大重仓股票；或相关基金的持仓源失败。");
	else {
		lines.push("| 股票 | 代码 | 持有基金数 | 前十大持仓权重合计（百分点） | 明细 |", "|---|---|---|---|---|");
		for (const holding of artifact.commonHoldings) lines.push(`| ${holding.name} | ${holding.code} | ${holding.funds} | ${holding.combinedNavPct} | ${holding.perFund.map((row) => `${row.code}:${row.navPct}%`).join("、")} |`);
		lines.push("", "注：权重合计为各基金前十大重仓 NAV 权重的直接相加，不是组合穿透后的实际仓位；未进入前十大重仓的持仓不在统计内。");
	}
	lines.push("", "## 数据缺口与失败项", "");
	const gapLines = [];
	for (const fund of artifact.funds) if (fund.gaps.length > 0) gapLines.push(`- ${fund.code} ${fund.name}：${fund.gaps.join("、")}`);
	for (const gap of artifact.alignmentGaps) gapLines.push(`- 对齐窗口：${gap}`);
	for (const failure of artifact.failed) gapLines.push(`- ${failure.code}（失败）：${failure.error}`);
	lines.push(gapLines.length === 0 ? "未声明数据缺口或失败项。" : gapLines.join("\n"));
	lines.push("", "## 数据源与可重算路径", "", `- 本报告：${reportFile}`, `- 机器数据：${dataFile}（含各基金完整 headline 与对齐窗口结果）`, `- 对比清单：${manifestFile}（含所有快照与报告哈希）`, "");
	for (const fund of artifact.funds) lines.push(`- ${fund.code} ${fund.name}：snapshots/${fund.code}.json，sha256 ${fund.snapshotSha256}`);
	lines.push("", "## 统计口径", "", "- 对齐窗口的起止日期来自各基金截断后的日净值序列；不同基金可能因停牌/缺失净值而略有差异。", "- 区间收益按首尾净值复利，年化收益按自然日，年化波动率按日收益标准差 × √250，Sharpe 使用配置的无风险利率。", "- 最大回撤为窗口内峰值到谷底的最大跌幅。", "- 共同持仓仅基于各基金公开披露的前十大重仓，不代表完整持仓；持仓披露存在季度滞后。", "", "> 仅供研究参考，不构成投资建议。历史业绩不预示未来表现。");
	return `${lines.join("\n")}\n`;
}
/** Render the model-facing comparison summary. */
function renderCompareValue(value) {
	const lines = [`基金对比 ${value.funds.map((fund) => fund.code).join(" / ")} — 仅供研究参考，不构成投资建议`, `对齐截止 ${value.commonEndDate}，窗口 ${value.windowLabel}；报告 ${value.reportPath}`];
	for (const fund of value.funds) {
		const w = fund.window;
		lines.push(`- ${fund.code} ${fund.name}：${w === null ? "窗口数据不足" : `${w.label} ${w.periodReturnPct}% / 最大回撤 ${w.maxDrawdownPct}% / Sharpe ${w.sharpe}`}`);
	}
	if (value.commonHoldings.length > 0) lines.push(`共同重仓：${value.commonHoldings.slice(0, 5).map((holding) => `${holding.name}(${holding.funds}只)`).join("、")}`);
	if (value.gaps.length > 0) lines.push(`数据缺口：${value.gaps.join("、")}`);
	if (value.failed.length > 0) lines.push(`失败项：${value.failed.map((failure) => `${failure.code}（${failure.error}）`).join("、")}`);
	return lines.join("\n");
}
/** Render either a completed comparison or the background-job handle. */
function renderCompareOutput(value) {
	if (value.kind === "background") return `fund_compare 后台任务已启动（jobId ${value.jobId}）；完成后读取 job 输出。`;
	return renderCompareValue(value);
}
/** Compact metric view used by the browser comparison card. */
function cardWindow$1(window) {
	return window === null ? null : {
		label: window.label,
		periodReturnPct: window.periodReturnPct,
		maxDrawdownPct: window.maxDrawdownPct,
		sharpe: window.sharpe
	};
}
/**
* Build the `fund_compare` tool definition.
* @param deps - shared tool dependencies.
* @returns the registry-ready tool definition.
*/
function buildCompareTool(deps) {
	return defineTool({
		name: "fund_compare",
		description: "Compare two to eight Chinese public funds over one common aligned window (1y/3y/all): acquire or reuse each sealed snapshot, compute aligned returns/volatility/max drawdown/Sharpe and top-10…",
		parameters: {
			codes: {
				type: "array",
				items: { type: "string" },
				description: "Two to eight six-digit fund codes to compare.",
				required: true
			},
			window: {
				type: "string",
				enum: [
					"1y",
					"3y",
					"all"
				],
				description: "Aligned lookback window (1y, 3y, or all available history). Default 1y."
			},
			offline: {
				type: "boolean",
				description: "Read snapshots from the storage domain/disk only (no network). Defaults to the plugin config."
			},
			asOfDate: {
				type: "string",
				description: "ISO 8601 date (YYYY-MM-DD) cutoff: only NAV points on or before it are used. Empty = no cutoff. Future dates fail loudly."
			},
			background: {
				type: "boolean",
				description: "Run as a background job (returns a job id handle). Default false."
			}
		},
		output: {
			schema: { oneOf: [FUND_COMPARE_SCHEMA, BACKGROUND_VALUE_SCHEMA] },
			render: (_args, value) => [{
				type: "text",
				text: renderCompareOutput(value)
			}],
			presentationMeta: (_args, value) => {
				if (value.kind === "background") return {
					kind: "background",
					jobId: value.jobId
				};
				const current = value;
				return {
					kind: "comparison",
					version: current.version,
					reportPath: current.reportPath,
					manifestPath: current.manifestPath,
					commonEndDate: current.commonEndDate,
					windowKey: current.windowKey,
					windowLabel: current.windowLabel,
					asOfDate: current.asOfDate,
					failed: current.failed,
					gaps: current.gaps,
					funds: current.funds.map((fund) => ({
						code: fund.code,
						name: fund.name,
						snapshotPath: fund.snapshotPath,
						snapshotSha256: fund.snapshotSha256,
						live: fund.live,
						gaps: fund.gaps,
						window: cardWindow$1(fund.window),
						latestNav: fund.headline.latestNav,
						latestDate: fund.headline.latestDate,
						latestScaleYi: fund.headline.latestScaleYi,
						manager: fund.headline.manager.name
					})),
					commonHoldings: current.commonHoldings.slice(0, 20)
				};
			}
		},
		presentCall: (args) => ({
			card: "generic",
			title: `fund_compare ${args.codes.join(",")}`,
			kind: "fetch"
		}),
		async execute(args, exec) {
			const rawCodes = Array.isArray(args.codes) ? args.codes : [];
			const seen = /* @__PURE__ */ new Set();
			const codes = [];
			for (const raw of rawCodes) {
				if (typeof raw !== "string") throw new Error("fund_compare codes must be strings");
				assertFundCode(raw);
				if (!seen.has(raw)) {
					seen.add(raw);
					codes.push(raw);
				}
			}
			if (codes.length < 2 || codes.length > 8) throw new Error(`fund_compare needs 2-8 distinct six-digit fund codes, got ${codes.length}`);
			const windowKey = args.window ?? "1y";
			const window = COMPARISON_WINDOWS[windowKey];
			if (window === void 0) throw new Error("fund_compare window must be one of 1y, 3y, all");
			const asOfDate = parseAsOfDate(args.asOfDate);
			const offline = args.offline ?? deps.config.offline;
			const pipeline = async (agent, signal, onProgress = () => void 0) => {
				onProgress("resolving workspace");
				const workspace = await resolveWorkspaceOf(deps.ctx, agent, signal);
				const reportRootAbs = reportRootOf(deps.config, workspace);
				const successful = [];
				const failed = [];
				for (const [index, code] of codes.entries()) {
					onProgress(`acquiring ${code} (${index + 1}/${codes.length})`);
					try {
						const acquired = await acquireSnapshot(deps.store, code, {
							offline,
							reportRootAbs,
							signal,
							...asOfDate === void 0 ? {} : { asOfDate }
						});
						successful.push({
							code,
							snapshot: acquired.snapshot,
							live: acquired.live
						});
					} catch (error) {
						failed.push({
							code,
							error: error instanceof Error ? error.message : String(error)
						});
					}
				}
				if (successful.length < 2) throw new Error(`fund_compare needs at least two successful funds; failed: ${failed.map((failure) => `${failure.code}: ${failure.error}`).join("; ") || "none"}`);
				onProgress("sealing comparison");
				const now = Date.now();
				let version = versionStamp(now);
				let cursor = now;
				while (existsSync(path.join(reportRootAbs, "compare", version))) {
					cursor += 1e3;
					version = versionStamp(cursor);
				}
				const versionDir = path.join(reportRootAbs, "compare", version);
				const snapshotsDir = path.join(versionDir, "snapshots");
				await mkdir(snapshotsDir, { recursive: true });
				const comparison = compareSnapshots(successful.map((entry) => entry.snapshot), deps.config.riskFreeRate, window);
				const artifactFunds = [];
				const valueFunds = [];
				for (const entry of successful) {
					const row = comparison.rows.find((candidate) => candidate.code === entry.code);
					if (row === void 0) continue;
					const snapshotFile = `snapshots/${entry.code}.json`;
					const snapshotJson = JSON.stringify(entry.snapshot, null, 2);
					await writeFile(path.join(versionDir, snapshotFile), snapshotJson, "utf8");
					const snapshotSha256 = sha256Of(snapshotJson);
					artifactFunds.push({
						code: entry.code,
						name: entry.snapshot.name,
						snapshotFile,
						snapshotSha256,
						live: entry.live,
						gaps: row.gaps,
						headline: row.headline,
						window: row.window
					});
					valueFunds.push({
						code: entry.code,
						name: entry.snapshot.name,
						snapshotPath: path.relative(workspace, path.join(versionDir, snapshotFile)).split(path.sep).join("/"),
						snapshotSha256,
						live: entry.live,
						gaps: row.gaps,
						headline: row.headline,
						window: row.window
					});
				}
				const artifact = {
					schema: "dsh-fund-research/compare@v1",
					version,
					generatedAt: now,
					asOf: asOfDate ?? null,
					riskFreeRate: deps.config.riskFreeRate,
					commonEndDate: comparison.commonEndDate,
					window: {
						key: windowKey,
						label: window.label
					},
					funds: artifactFunds,
					commonHoldings: comparison.commonHoldings,
					alignmentGaps: comparison.gaps,
					failed
				};
				const dataPathAbs = path.join(versionDir, "comparison.json");
				const reportPathAbs = path.join(versionDir, "report.md");
				const manifestPathAbs = path.join(versionDir, "manifest.json");
				const dataJson = JSON.stringify(artifact, null, 2);
				await writeFile(dataPathAbs, dataJson, "utf8");
				const dataSha256 = sha256Of(dataJson);
				const report = renderCompareReport(artifact, "report.md", "comparison.json", "manifest.json");
				await writeFile(reportPathAbs, report, "utf8");
				const reportSha256 = sha256Of(report);
				const manifest = {
					schema: "dsh-fund-research/compare-manifest@v1",
					version,
					generatedAt: now,
					generator: deps.generator,
					reportSha256,
					dataSha256,
					funds: artifactFunds.map((fund) => ({
						code: fund.code,
						snapshotFile: fund.snapshotFile,
						snapshotSha256: fund.snapshotSha256
					}))
				};
				const manifestJson = JSON.stringify(manifest, null, 2);
				await writeFile(manifestPathAbs, manifestJson, "utf8");
				const manifestSha256 = sha256Of(manifestJson);
				const rel = (absolute) => path.relative(workspace, absolute).split(path.sep).join("/");
				const gaps = [.../* @__PURE__ */ new Set([...comparison.rows.flatMap((row) => row.gaps), ...comparison.gaps])];
				return {
					kind: "comparison",
					version,
					reportPath: rel(reportPathAbs),
					dataPath: rel(dataPathAbs),
					manifestPath: rel(manifestPathAbs),
					reportSha256,
					dataSha256,
					manifestSha256,
					commonEndDate: comparison.commonEndDate,
					windowKey,
					windowLabel: window.label,
					asOfDate: asOfDate ?? null,
					funds: valueFunds,
					commonHoldings: comparison.commonHoldings,
					gaps,
					failed
				};
			};
			if (args.background === true) return startBackgroundJob(deps.ctx, {
				kind: FUND_COMPARE_JOB_KIND,
				label: `fund_compare ${codes.join(",")}`,
				owner: exec.agent?.id,
				run: (signal, onProgress) => pipeline(exec.agent, signal, onProgress),
				render: renderCompareValue,
				detail: (value) => `comparison ${value.version}`
			});
			return await pipeline(exec.agent, exec.signal);
		}
	});
}
// src/portfolio.ts
/** Aggregate top-10 holdings with each fund's portfolio weight. */
function weightedExposures(inputs, limit) {
	const map = /* @__PURE__ */ new Map();
	for (const input of inputs) for (const row of input.snapshot.raw.holdings?.rows ?? []) {
		const entry = map.get(row.code) ?? {
			name: row.name,
			weightedNavPct: 0,
			funds: []
		};
		entry.name = row.name;
		entry.weightedNavPct += input.weight * row.navPct;
		entry.funds.push({
			code: input.code,
			weight: input.weight,
			navPct: row.navPct
		});
		map.set(row.code, entry);
	}
	return [...map.entries()].map(([code, entry]) => ({
		code,
		name: entry.name,
		weightedNavPct: Math.round(entry.weightedNavPct * 1e4) / 1e4,
		funds: entry.funds
	})).sort((a, b) => b.weightedNavPct - a.weightedNavPct || a.code.localeCompare(b.code)).slice(0, limit);
}
/**
* Analyze a weighted fund portfolio over a common aligned window.
* @param inputs - weighted snapshots; weights must be positive and sum to one.
* @param riskFreeRate - annual risk-free rate for Sharpe.
* @param window - aligned window definition.
* @param exposureLimit - maximum exposed top holdings (default 20).
* @returns the deterministic portfolio analysis.
*/
function analyzePortfolio(inputs, riskFreeRate, window, exposureLimit = 20) {
	if (inputs.length === 0) throw new Error("portfolio needs at least one fund");
	const totalWeight = inputs.reduce((sum, input) => sum + input.weight, 0);
	if (!Number.isFinite(totalWeight) || Math.abs(totalWeight - 1) > 1e-6) throw new Error(`portfolio weights must sum to 1, got ${totalWeight}`);
	for (const input of inputs) if (!Number.isFinite(input.weight) || input.weight <= 0) throw new Error(`portfolio weight for ${input.code} must be positive`);
	const snapshots = inputs.map((input) => input.snapshot);
	const commonEnd = commonNavEnd(snapshots);
	const comparison = compareSnapshots(snapshots, riskFreeRate, window);
	const rateMaps = snapshots.map((snapshot) => alignedNavPoints(snapshot, commonEnd, window)).map((points) => new Map(points.map((point) => [point.t, point.nav])));
	const commonDates = [...rateMaps[0].keys()].filter((date) => rateMaps.every((map) => map.has(date))).sort((a, b) => a - b);
	let portfolioWindow = null;
	const extraGaps = [];
	if (commonDates.length < 2) extraGaps.push("portfolio-window");
	else {
		const points = [{
			t: commonDates[0],
			nav: 1,
			dailyReturn: 0
		}];
		let value = 1;
		for (let index = 1; index < commonDates.length; index++) {
			const date = commonDates[index];
			const previousDate = commonDates[index - 1];
			let periodReturn = 0;
			for (const [fundIndex, input] of inputs.entries()) {
				const map = rateMaps[fundIndex];
				const previous = map.get(previousDate);
				const current = map.get(date);
				if (previous === void 0 || current === void 0 || previous <= 0) throw new Error(`portfolio NAV missing for ${input.code} on the common date series`);
				periodReturn += input.weight * (current / previous - 1);
			}
			value *= 1 + periodReturn;
			points.push({
				t: date,
				nav: value,
				dailyReturn: periodReturn * 100
			});
		}
		portfolioWindow = compactComparisonWindow(windowMetrics(points, window.label, riskFreeRate));
	}
	return {
		commonEnd,
		commonEndDate: comparison.commonEndDate,
		window,
		rows: comparison.rows,
		portfolioWindow,
		exposures: weightedExposures(inputs, exposureLimit),
		gaps: [.../* @__PURE__ */ new Set([...comparison.gaps, ...extraGaps])]
	};
}
/** Canonical output schema for `fund_portfolio`. */
const FUND_PORTFOLIO_SCHEMA = {
	type: "object",
	properties: {
		kind: {
			type: "string",
			const: "portfolio",
			required: true
		},
		version: {
			type: "string",
			required: true
		},
		reportPath: {
			type: "string",
			required: true
		},
		dataPath: {
			type: "string",
			required: true
		},
		manifestPath: {
			type: "string",
			required: true
		},
		reportSha256: {
			type: "string",
			required: true
		},
		dataSha256: {
			type: "string",
			required: true
		},
		manifestSha256: {
			type: "string",
			required: true
		},
		commonEndDate: {
			type: "string",
			required: true
		},
		windowKey: {
			type: "string",
			enum: [
				"1y",
				"3y",
				"all"
			],
			required: true
		},
		windowLabel: {
			type: "string",
			required: true
		},
		asOfDate: {
			oneOf: [{ type: "string" }, { type: "null" }],
			required: true
		},
		funds: {
			type: "array",
			items: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					name: {
						type: "string",
						required: true
					},
					weight: {
						type: "number",
						required: true
					},
					snapshotPath: {
						type: "string",
						required: true
					},
					snapshotSha256: {
						type: "string",
						required: true
					},
					live: {
						type: "boolean",
						required: true
					},
					gaps: {
						type: "array",
						items: { type: "string" },
						required: true
					},
					headline: requiredHeadlineSchema,
					window: {
						oneOf: [COMPARISON_WINDOW_SCHEMA, { type: "null" }],
						required: true
					}
				},
				additionalProperties: false
			},
			required: true
		},
		portfolioWindow: {
			oneOf: [COMPARISON_WINDOW_SCHEMA, { type: "null" }],
			required: true
		},
		exposures: {
			type: "array",
			items: {
				type: "object",
				properties: {
					code: {
						type: "string",
						required: true
					},
					name: {
						type: "string",
						required: true
					},
					weightedNavPct: {
						type: "number",
						required: true
					},
					funds: {
						type: "array",
						items: {
							type: "object",
							properties: {
								code: {
									type: "string",
									required: true
								},
								weight: {
									type: "number",
									required: true
								},
								navPct: {
									type: "number",
									required: true
								}
							},
							additionalProperties: false
						},
						required: true
					}
				},
				additionalProperties: false
			},
			required: true
		},
		gaps: {
			type: "array",
			items: { type: "string" },
			required: true
		}
	},
	additionalProperties: false
};
// src/tools/portfolio.ts
/**
* The `fund_portfolio` tool: analyze a user-weighted portfolio of one to eight
* funds over one common aligned window, including a constant-weight portfolio
* NAV series and weighted top-10 holding exposure. All inputs must resolve; the
* tool does not silently renormalize missing funds. Research only — no
* allocation recommendation.
* @module dsh-fund-research/tools/portfolio
*/
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
const FUND_PORTFOLIO_JOB_KIND = "fund-portfolio";
/** Percent formatter. */
function pct(value) {
	return value === null || value === void 0 ? "—" : `${value}%`;
}
/** Render the human portfolio report. */
function renderPortfolioReport(artifact) {
	const lines = [
		"# 多基金组合透视",
		"",
		"> 仅供研究参考，不构成投资建议。组合权重由用户提供，工具不做配置推荐；历史业绩不预示未来表现。",
		"",
		`- 对齐截止日：**${artifact.commonEndDate}**`,
		`- 对比窗口：**${artifact.window.label}**`,
		`- 无风险利率：${artifact.riskFreeRate}（配置项）`,
		`- asOf 截点：${artifact.asOf ?? "无"}`,
		"",
		"## 组合权重与最新概况",
		"",
		"| 基金 | 代码 | 权重 | 最新净值 | 净值日期 | 规模（亿） | 经理 |",
		"|---|---|---|---|---|---|---|"
	];
	for (const fund of artifact.funds) lines.push(`| ${fund.headline.name} | ${fund.code} | ${fund.weight} | ${fund.headline.latestNav} | ${fund.headline.latestDate} | ${fund.headline.latestScaleYi ?? "—"} | ${fund.headline.manager.name || "—"} |`);
	lines.push("", "## 对齐窗口业绩", "", "| 组合/基金 | 区间 | 交易日 | 区间收益 | 年化收益 | 年化波动 | 最大回撤 | Sharpe |", "|---|---|---|---|---|---|---|---|");
	const portfolio = artifact.portfolioWindow;
	lines.push(`| **组合（常数权重）** | ${portfolio === null ? "数据不足" : `${portfolio.start} ~ ${portfolio.end}`} | ${portfolio?.days ?? "—"} | ${pct(portfolio?.periodReturnPct)} | ${pct(portfolio?.annualizedReturnPct)} | ${pct(portfolio?.volatilityPct)} | ${pct(portfolio?.maxDrawdownPct)} | ${portfolio?.sharpe ?? "—"} |`);
	for (const fund of artifact.funds) {
		const w = fund.window;
		lines.push(`| ${fund.headline.name} | ${w === null ? "数据不足" : `${w.start} ~ ${w.end}`} | ${w?.days ?? "—"} | ${pct(w?.periodReturnPct)} | ${pct(w?.annualizedReturnPct)} | ${pct(w?.volatilityPct)} | ${pct(w?.maxDrawdownPct)} | ${w?.sharpe ?? "—"} |`);
	}
	lines.push("", "## 加权前十大重仓暴露", "");
	if (artifact.exposures.length === 0) lines.push("**数据缺口**：没有可用的前十大重仓数据，无法计算加权暴露。");
	else {
		lines.push("| 股票 | 代码 | 加权暴露（百分点） | 明细（基金权重 × 该股占基金净值比） |", "|---|---|---|---|");
		for (const exposure of artifact.exposures) lines.push(`| ${exposure.name} | ${exposure.code} | ${exposure.weightedNavPct} | ${exposure.funds.map((fund) => `${fund.code}:${fund.weight}×${fund.navPct}%`).join("、")} |`);
		lines.push("", "注：加权暴露 = Σ(基金权重 × 该基金前十大重仓中该股的 NAV 权重)，不是完整持仓穿透；未进入前十大重仓的持仓和现金不在其中。");
	}
	lines.push("", "## 数据缺口", "");
	const gaps = [];
	for (const fund of artifact.funds) if (fund.gaps.length > 0) gaps.push(`- ${fund.code} ${fund.headline.name}：${fund.gaps.join("、")}`);
	for (const gap of artifact.alignmentGaps) gaps.push(`- ${gap}`);
	lines.push(gaps.length === 0 ? "未声明数据缺口。" : gaps.join("\n"));
	lines.push("", "## 数据源与可重算路径", "", "- 本报告：report.md", "- 机器数据：portfolio.json（组合权重、窗口指标、暴露与各基金 headline）", "- 组合清单：manifest.json（报告、数据与全部快照哈希）", "");
	for (const fund of artifact.funds) lines.push(`- ${fund.code} ${fund.headline.name}：snapshots/${fund.code}.json，sha256 ${fund.snapshotSha256}`);
	lines.push("", "## 统计口径与限制", "", "- 组合 NAV 为**常数权重**序列：在共同交易日的每个区间按基金区间收益加权，隐含区间末再平衡；未计申购赎回费、税费和滑点。", "- 共同日期取各基金在该窗口内都有的净值日期；缺失日期会使组合窗口缩短，并在缺口里声明。", "- 单基金区间收益、年化收益、波动率、最大回撤和 Sharpe 的口径与 dsh-fund-research 主报告一致。", "- 加权暴露只基于公开前十大重仓；持仓披露有季度滞后；不构成投资建议。", "", "> 仅供研究参考，不构成投资建议。");
	return `${lines.join("\n")}\n`;
}
/** Render the model-facing portfolio summary. */
function renderPortfolioValue(value) {
	const lines = [`基金组合透视 ${value.funds.map((fund) => `${fund.code}@${fund.weight}`).join(" / ")} — 仅供研究参考，不构成投资建议`, `对齐截止 ${value.commonEndDate}，窗口 ${value.windowLabel}；报告 ${value.reportPath}`];
	for (const fund of value.funds) {
		const w = fund.window;
		lines.push(`- ${fund.code} ${fund.name}（权重 ${fund.weight}）：${w === null ? "窗口数据不足" : `${w.periodReturnPct}%`}`);
	}
	if (value.portfolioWindow !== null) lines.push(`组合（常数权重）：${value.portfolioWindow.periodReturnPct}% / 最大回撤 ${value.portfolioWindow.maxDrawdownPct}% / Sharpe ${value.portfolioWindow.sharpe}`);
	else lines.push("组合窗口数据不足。");
	if (value.exposures.length > 0) lines.push(`加权前十大重仓：${value.exposures.slice(0, 5).map((exposure) => `${exposure.name}(${exposure.weightedNavPct}%)`).join("、")}`);
	if (value.gaps.length > 0) lines.push(`数据缺口：${value.gaps.join("、")}`);
	return lines.join("\n");
}
/** Render either a completed portfolio analysis or the background-job handle. */
function renderPortfolioOutput(value) {
	if (value.kind === "background") return `fund_portfolio 后台任务已启动（jobId ${value.jobId}）；完成后读取 job 输出。`;
	return renderPortfolioValue(value);
}
/** Compact window for the browser card. */
function cardWindow(window) {
	return window === null ? null : {
		label: window.label,
		periodReturnPct: window.periodReturnPct,
		maxDrawdownPct: window.maxDrawdownPct,
		sharpe: window.sharpe
	};
}
/**
* Build the `fund_portfolio` tool definition.
* @param deps - shared tool dependencies.
* @returns the registry-ready tool definition.
*/
function buildPortfolioTool(deps) {
	return defineTool({
		name: "fund_portfolio",
		description: "Analyze a user-weighted portfolio of one to eight Chinese public funds over one common aligned window (1y/3y/all): aligned per-fund metrics, a constant-weight portfolio NAV series and weighted…",
		parameters: {
			holdings: {
				type: "array",
				required: true,
				description: "Portfolio holdings: [{ code: six-digit fund code, weight: positive fraction }]; weights must sum to 1.",
				items: {
					type: "object",
					properties: {
						code: {
							type: "string",
							required: true,
							description: "Six-digit fund code."
						},
						weight: {
							type: "number",
							required: true,
							description: "Portfolio weight as a fraction (e.g. 0.5)."
						}
					},
					additionalProperties: false
				}
			},
			window: {
				type: "string",
				enum: [
					"1y",
					"3y",
					"all"
				],
				description: "Aligned lookback window (1y, 3y, or all available history). Default 1y."
			},
			offline: {
				type: "boolean",
				description: "Read snapshots from the storage domain/disk only (no network). Defaults to the plugin config."
			},
			asOfDate: {
				type: "string",
				description: "ISO 8601 date (YYYY-MM-DD) cutoff: only NAV points on or before it are used. Empty = no cutoff. Future dates fail loudly."
			},
			background: {
				type: "boolean",
				description: "Run as a background job (returns a job id handle). Default false."
			}
		},
		output: {
			schema: { oneOf: [FUND_PORTFOLIO_SCHEMA, BACKGROUND_VALUE_SCHEMA] },
			render: (_args, value) => [{
				type: "text",
				text: renderPortfolioOutput(value)
			}],
			presentationMeta: (_args, value) => {
				if (value.kind === "background") return {
					kind: "background",
					jobId: value.jobId
				};
				const current = value;
				return {
					kind: "portfolio",
					version: current.version,
					reportPath: current.reportPath,
					manifestPath: current.manifestPath,
					commonEndDate: current.commonEndDate,
					windowLabel: current.windowLabel,
					asOfDate: current.asOfDate,
					gaps: current.gaps,
					portfolioWindow: cardWindow(current.portfolioWindow),
					funds: current.funds.map((fund) => ({
						code: fund.code,
						name: fund.name,
						weight: fund.weight,
						snapshotPath: fund.snapshotPath,
						live: fund.live,
						gaps: fund.gaps,
						window: cardWindow(fund.window),
						latestNav: fund.headline.latestNav,
						latestDate: fund.headline.latestDate,
						manager: fund.headline.manager.name
					})),
					exposures: current.exposures.slice(0, 12)
				};
			}
		},
		presentCall: (args) => ({
			card: "generic",
			title: `fund_portfolio ${args.holdings.map((item) => `${item.code}@${item.weight}`).join(",")}`,
			kind: "fetch"
		}),
		async execute(args, exec) {
			const rawHoldings = Array.isArray(args.holdings) ? args.holdings : [];
			if (rawHoldings.length < 1 || rawHoldings.length > 8) throw new Error("fund_portfolio needs 1-8 holdings");
			const seen = /* @__PURE__ */ new Set();
			const parsed = [];
			let total = 0;
			for (const item of rawHoldings) {
				const code = typeof item.code === "string" ? item.code : "";
				assertFundCode(code);
				if (seen.has(code)) throw new Error(`fund_portfolio duplicate code ${code}`);
				seen.add(code);
				if (!Number.isFinite(item.weight) || item.weight <= 0) throw new Error(`fund_portfolio weight for ${code} must be positive`);
				parsed.push({
					code,
					weight: item.weight
				});
				total += item.weight;
			}
			if (Math.abs(total - 1) > 1e-6) throw new Error(`fund_portfolio weights must sum to 1, got ${total}`);
			const windowKey = args.window ?? "1y";
			const window = COMPARISON_WINDOWS[windowKey];
			if (window === void 0) throw new Error("fund_portfolio window must be one of 1y, 3y, all");
			const asOfDate = parseAsOfDate(args.asOfDate);
			const offline = args.offline ?? deps.config.offline;
			const pipeline = async (agent, signal, onProgress = () => void 0) => {
				onProgress("resolving workspace");
				const workspace = await resolveWorkspaceOf(deps.ctx, agent, signal);
				const reportRootAbs = reportRootOf(deps.config, workspace);
				const inputs = [];
				const liveByCode = /* @__PURE__ */ new Map();
				const failures = [];
				for (const [index, item] of parsed.entries()) {
					onProgress(`acquiring ${item.code} (${index + 1}/${parsed.length})`);
					try {
						const acquired = await acquireSnapshot(deps.store, item.code, {
							offline,
							reportRootAbs,
							signal,
							...asOfDate === void 0 ? {} : { asOfDate }
						});
						inputs.push({
							code: item.code,
							weight: item.weight,
							snapshot: acquired.snapshot
						});
						liveByCode.set(item.code, acquired.live);
					} catch (error) {
						failures.push({
							code: item.code,
							error: error instanceof Error ? error.message : String(error)
						});
					}
				}
				if (failures.length > 0) throw new Error(`fund_portfolio requires every holding; failed: ${failures.map((failure) => `${failure.code}: ${failure.error}`).join("; ")}`);
				onProgress("sealing portfolio");
				const now = Date.now();
				let version = versionStamp(now);
				let cursor = now;
				while (existsSync(path.join(reportRootAbs, "portfolio", version))) {
					cursor += 1e3;
					version = versionStamp(cursor);
				}
				const versionDir = path.join(reportRootAbs, "portfolio", version);
				const snapshotsDir = path.join(versionDir, "snapshots");
				await mkdir(snapshotsDir, { recursive: true });
				const result = analyzePortfolio(inputs, deps.config.riskFreeRate, window);
				const artifactFunds = [];
				const valueFunds = [];
				for (const input of inputs) {
					const row = result.rows.find((candidate) => candidate.code === input.code);
					if (row === void 0) continue;
					const snapshotFile = `snapshots/${input.code}.json`;
					const snapshotJson = JSON.stringify(input.snapshot, null, 2);
					await writeFile(path.join(versionDir, snapshotFile), snapshotJson, "utf8");
					const snapshotSha256 = sha256Of(snapshotJson);
					artifactFunds.push({
						code: input.code,
						name: input.snapshot.name,
						weight: input.weight,
						snapshotFile,
						snapshotSha256,
						live: liveByCode.get(input.code) ?? false,
						gaps: row.gaps,
						headline: row.headline,
						window: row.window
					});
					valueFunds.push({
						code: input.code,
						name: input.snapshot.name,
						weight: input.weight,
						snapshotPath: path.relative(workspace, path.join(versionDir, snapshotFile)).split(path.sep).join("/"),
						snapshotSha256,
						live: liveByCode.get(input.code) ?? false,
						gaps: row.gaps,
						headline: row.headline,
						window: row.window
					});
				}
				const artifact = {
					schema: "dsh-fund-research/portfolio@v1",
					version,
					generatedAt: now,
					asOf: asOfDate ?? null,
					riskFreeRate: deps.config.riskFreeRate,
					commonEndDate: result.commonEndDate,
					window: {
						key: windowKey,
						label: window.label
					},
					funds: artifactFunds,
					portfolioWindow: result.portfolioWindow,
					exposures: result.exposures,
					alignmentGaps: result.gaps
				};
				const dataPathAbs = path.join(versionDir, "portfolio.json");
				const reportPathAbs = path.join(versionDir, "report.md");
				const manifestPathAbs = path.join(versionDir, "manifest.json");
				const dataJson = JSON.stringify(artifact, null, 2);
				await writeFile(dataPathAbs, dataJson, "utf8");
				const dataSha256 = sha256Of(dataJson);
				const report = renderPortfolioReport(artifact);
				await writeFile(reportPathAbs, report, "utf8");
				const reportSha256 = sha256Of(report);
				const manifest = {
					schema: "dsh-fund-research/portfolio-manifest@v1",
					version,
					generatedAt: now,
					generator: deps.generator,
					reportSha256,
					dataSha256,
					funds: artifactFunds.map((fund) => ({
						code: fund.code,
						weight: fund.weight,
						snapshotFile: fund.snapshotFile,
						snapshotSha256: fund.snapshotSha256
					}))
				};
				const manifestJson = JSON.stringify(manifest, null, 2);
				await writeFile(manifestPathAbs, manifestJson, "utf8");
				const manifestSha256 = sha256Of(manifestJson);
				const rel = (absolute) => path.relative(workspace, absolute).split(path.sep).join("/");
				const gaps = [.../* @__PURE__ */ new Set([...result.rows.flatMap((row) => row.gaps), ...result.gaps])];
				return {
					kind: "portfolio",
					version,
					reportPath: rel(reportPathAbs),
					dataPath: rel(dataPathAbs),
					manifestPath: rel(manifestPathAbs),
					reportSha256,
					dataSha256,
					manifestSha256,
					commonEndDate: result.commonEndDate,
					windowKey,
					windowLabel: window.label,
					asOfDate: asOfDate ?? null,
					funds: valueFunds,
					portfolioWindow: result.portfolioWindow,
					exposures: result.exposures,
					gaps
				};
			};
			if (args.background === true) return startBackgroundJob(deps.ctx, {
				kind: FUND_PORTFOLIO_JOB_KIND,
				label: `fund_portfolio ${parsed.map((item) => `${item.code}@${item.weight}`).join(",")}`,
				owner: exec.agent?.id,
				run: (signal, onProgress) => pipeline(exec.agent, signal, onProgress),
				render: renderPortfolioValue,
				detail: (value) => `portfolio ${value.version}`
			});
			return await pipeline(exec.agent, exec.signal);
		}
	});
}
// src/projection.ts
/**
* Session projection for the fund-research tool results. The fold is pure and
* synchronous: it follows tool/call and tool/result events, keeps at most 30
* bounded artifacts, and exposes only a client-safe summary to the Web report
* index. Durability comes from the session log plus the projection cache.
* @module dsh-fund-research/projection
*/
/** The projection key. */
const FUND_RESEARCH_PROJECTION_KEY = "fundResearch";
const TOOL_NAMES = /* @__PURE__ */ new Set([
	"fund_research",
	"fund_snapshot",
	"fund_search",
	"fund_compare",
	"fund_portfolio"
]);
const countsSchema = z$2.object({
	reports: z$2.number(),
	summaries: z$2.number(),
	comparisons: z$2.number(),
	portfolios: z$2.number(),
	snapshots: z$2.number(),
	searches: z$2.number(),
	backgrounds: z$2.number()
}).strict();
const artifactSchema = z$2.object({
	kind: z$2.enum([
		"report",
		"summary",
		"comparison",
		"portfolio",
		"snapshot",
		"search",
		"background"
	]),
	at: z$2.number(),
	title: z$2.string(),
	code: z$2.string().optional(),
	name: z$2.string().optional(),
	version: z$2.string().optional(),
	reportPath: z$2.string().optional(),
	manifestPath: z$2.string().optional(),
	asOfDate: z$2.string().nullable().optional(),
	gaps: z$2.array(z$2.string()),
	windowLabel: z$2.string().optional(),
	count: z$2.number().optional(),
	failed: z$2.number().optional(),
	jobId: z$2.string().optional()
}).strict();
const viewSchema = z$2.object({
	artifacts: z$2.array(artifactSchema),
	counts: countsSchema
}).strict();
const stateSchema = z$2.object({
	artifacts: z$2.array(artifactSchema),
	counts: countsSchema,
	pending: z$2.record(z$2.string(), z$2.literal(true))
}).strict();
/** Empty counts. */
function emptyCounts() {
	return {
		reports: 0,
		summaries: 0,
		comparisons: 0,
		portfolios: 0,
		snapshots: 0,
		searches: 0,
		backgrounds: 0
	};
}
/** Empty projection state. */
function emptyState() {
	return {
		artifacts: [],
		counts: emptyCounts(),
		pending: {}
	};
}
/** Read a string field from an unknown record. */
function field(record, key) {
	const value = record[key];
	return typeof value === "string" ? value : void 0;
}
/** Read an array of strings from an unknown record. */
function strings(record, key) {
	const value = record[key];
	return Array.isArray(value) ? value.filter((entry) => typeof entry === "string") : [];
}
/** Read an array of records from an unknown record. */
function records(record, key) {
	const value = record[key];
	return Array.isArray(value) ? value.filter((entry) => entry !== null && typeof entry === "object") : [];
}
/** Read a numeric field from an unknown record. */
function numeric(record, key) {
	const value = record[key];
	return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
/** Build a report artifact from common report fields. */
function reportArtifact(record, at, fallbackTitle) {
	const code = field(record, "code");
	const name = field(record, "name");
	return {
		kind: "report",
		at,
		title: code === void 0 && name === void 0 ? fallbackTitle : `报告 ${code ?? ""} ${name ?? ""}`.trim(),
		...code === void 0 ? {} : { code },
		...name === void 0 ? {} : { name },
		...field(record, "version") === void 0 ? {} : { version: field(record, "version") },
		...field(record, "reportPath") === void 0 ? {} : { reportPath: field(record, "reportPath") },
		...field(record, "manifestPath") === void 0 ? {} : { manifestPath: field(record, "manifestPath") },
		...typeof record.asOfDate === "string" ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {},
		gaps: strings(record, "gaps")
	};
}
/**
* Convert one tool-result presentation meta into bounded session artifacts.
* @param meta - the presentation meta from the tool result.
* @param at - committed event time.
* @returns zero or more artifacts; unknown kinds are ignored.
*/
function artifactsOf(meta, at) {
	if (meta === null || typeof meta !== "object") return [];
	const record = meta;
	const kind = field(record, "kind");
	if (kind === "sealed") return [reportArtifact(record, at, "基金研究报告")];
	if (kind === "summary") {
		const funds = records(record, "funds");
		const artifacts = [{
			kind: "summary",
			at,
			title: `基金研究汇总（${funds.length} 只）`,
			count: funds.length,
			failed: numeric(record, "failed") ?? 0,
			gaps: []
		}];
		for (const fund of funds) {
			if (field(fund, "error") !== void 0 && field(fund, "error") !== null) continue;
			if (field(fund, "reportPath") === void 0) continue;
			artifacts.push(reportArtifact(fund, at, "基金研究报告"));
		}
		return artifacts;
	}
	if (kind === "comparison") return [{
		kind: "comparison",
		at,
		title: `基金对比 ${records(record, "funds").map((fund) => field(fund, "code")).filter((code) => code !== void 0).join(" / ")}`.trim(),
		...field(record, "version") === void 0 ? {} : { version: field(record, "version") },
		...field(record, "reportPath") === void 0 ? {} : { reportPath: field(record, "reportPath") },
		...field(record, "manifestPath") === void 0 ? {} : { manifestPath: field(record, "manifestPath") },
		...typeof record.asOfDate === "string" ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {},
		gaps: strings(record, "gaps"),
		...field(record, "windowLabel") === void 0 ? {} : { windowLabel: field(record, "windowLabel") },
		...Array.isArray(record.failed) ? { failed: record.failed.length } : {}
	}];
	if (kind === "portfolio") return [{
		kind: "portfolio",
		at,
		title: `基金组合 ${records(record, "funds").map((fund) => `${field(fund, "code") ?? "?"}@${numeric(fund, "weight") ?? "?"}`).join(" / ")}`.trim(),
		...field(record, "version") === void 0 ? {} : { version: field(record, "version") },
		...field(record, "reportPath") === void 0 ? {} : { reportPath: field(record, "reportPath") },
		...field(record, "manifestPath") === void 0 ? {} : { manifestPath: field(record, "manifestPath") },
		...typeof record.asOfDate === "string" ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {},
		gaps: strings(record, "gaps"),
		...field(record, "windowLabel") === void 0 ? {} : { windowLabel: field(record, "windowLabel") }
	}];
	if (kind === "snapshot") {
		const code = field(record, "code");
		const name = field(record, "name");
		return [{
			kind: "snapshot",
			at,
			title: `快照 ${code ?? ""} ${name ?? ""}`.trim(),
			...code === void 0 ? {} : { code },
			...name === void 0 ? {} : { name },
			...field(record, "version") === void 0 ? {} : { version: field(record, "version") },
			...field(record, "cardPath") === void 0 ? {} : { reportPath: field(record, "cardPath") },
			...typeof record.asOfDate === "string" ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {},
			gaps: strings(record, "gaps")
		}];
	}
	if (kind === "search") return [{
		kind: "search",
		at,
		title: `搜索 ${field(record, "query") ?? ""}`,
		count: numeric(record, "count") ?? 0,
		gaps: []
	}];
	if (kind === "background") {
		const jobId = field(record, "jobId");
		return [{
			kind: "background",
			at,
			title: `后台任务 ${jobId ?? ""}`.trim(),
			gaps: [],
			...jobId === void 0 ? {} : { jobId }
		}];
	}
	return [];
}
/** The projection definition. */
const fundResearchProjectionDefinition = {
	key: FUND_RESEARCH_PROJECTION_KEY,
	stateVersion: 1,
	stateSchema,
	init: () => emptyState(),
	apply: (state, event) => {
		if (event.type === "tool/call") {
			if (!TOOL_NAMES.has(event.data.name)) return state;
			if (state.pending[event.data.callId] === true) return state;
			return {
				...state,
				pending: {
					...state.pending,
					[event.data.callId]: true
				}
			};
		}
		if (event.type !== "tool/result") return state;
		const callId = event.data.message.source.callId;
		if (state.pending[callId] !== true) return state;
		const pending = { ...state.pending };
		delete pending[callId];
		const artifacts = artifactsOf(event.data.meta, event.time);
		if (artifacts.length === 0) return {
			...state,
			pending
		};
		const counts = { ...state.counts };
		for (const artifact of artifacts) if (artifact.kind === "report") counts.reports += 1;
		else if (artifact.kind === "summary") counts.summaries += 1;
		else if (artifact.kind === "comparison") counts.comparisons += 1;
		else if (artifact.kind === "portfolio") counts.portfolios += 1;
		else if (artifact.kind === "snapshot") counts.snapshots += 1;
		else if (artifact.kind === "search") counts.searches += 1;
		else counts.backgrounds += 1;
		return {
			...state,
			pending,
			artifacts: [...state.artifacts, ...artifacts].slice(-30),
			counts
		};
	},
	wire: {
		viewSchema,
		summary: false,
		view: (state) => {
			const cached = viewCache.get(state);
			if (cached !== void 0) return cached;
			const view = {
				artifacts: state.artifacts,
				counts: state.counts
			};
			viewCache.set(state, view);
			return view;
		}
	}
};
/** Per-state view cache so unchanged states preserve the view reference. */
const viewCache = /* @__PURE__ */ new WeakMap();
// src/version.ts
/** The plugin version, kept in sync with package.json by hand. */
const VERSION = "0.6.6";
// src/reports.ts
/**
* Read-only report lookup over the sealed workspace artifacts. Shared by the
* optional `ctx.fundResearch` service and the `/fund-research` command.
* @module dsh-fund-research/reports
*/
/** Read the manifest beside one sealed report; malformed/missing manifests become gaps. */
async function manifestSummary(reportRootAbs, code, version, reportSha256, sealedAt, cwd) {
	const reportAbs = path.join(reportRootAbs, code, version, "report.md");
	const manifestAbs = path.join(reportRootAbs, code, version, "manifest.json");
	let name = null;
	let gaps = [];
	try {
		const parsed = JSON.parse(await readFile(manifestAbs, "utf8"));
		if (parsed !== null && typeof parsed === "object") {
			const record = parsed;
			if (typeof record.name === "string") name = record.name;
			if (Array.isArray(record.gaps)) gaps = record.gaps.filter((gap) => typeof gap === "string");
		}
	} catch {}
	return {
		code,
		name,
		version,
		sealedAt,
		reportSha256,
		reportPath: path.relative(cwd, reportAbs).split(path.sep).join("/"),
		gaps
	};
}
/**
* List the latest sealed report per fund, newest first, optionally filtered
* by a code/name substring.
* @param config - resolved plugin config.
* @param cwd - session workspace root.
* @param limit - maximum number of funds to return (1..100).
* @param filter - optional case-insensitive substring.
* @returns report summaries, newest first.
*/
async function listFundReports(config, cwd, limit = 20, filter = "") {
	const root = reportRootOf(config, cwd);
	const records = await readTracking(root);
	const latest = /* @__PURE__ */ new Map();
	for (const record of records) {
		const previous = latest.get(record.code);
		if (previous === void 0 || record.recordedAt >= previous.recordedAt) latest.set(record.code, record);
	}
	const needle = filter.trim().toLowerCase();
	return (await Promise.all([...latest.values()].map((record) => manifestSummary(root, record.code, record.version, record.reportSha256, record.sealedAt, cwd)))).filter((summary) => needle === "" || summary.code.includes(needle) || (summary.name ?? "").toLowerCase().includes(needle)).sort((a, b) => b.sealedAt - a.sealedAt).slice(0, Math.max(1, Math.min(100, Math.trunc(limit))));
}
/** Read the newest sealed snapshot for one fund from the workspace (none -> null). */
async function latestFundSnapshot(config, cwd, code) {
	return readDiskSnapshot(reportRootOf(config, cwd), code, void 0, config.riskFreeRate);
}
/** Read one fund's compact headline from the newest sealed snapshot. */
async function latestFundHeadline(config, cwd, code) {
	const snapshot = await latestFundSnapshot(config, cwd, code);
	return snapshot === null ? null : headlineOf(snapshot);
}
// src/commands.ts
function isCommandsLike(value) {
	if (typeof value !== "object" || value === null) return false;
	return typeof value.register === "function";
}
/** Validate a fund code in a command argument without throwing. */
function commandCode(value) {
	if (value === void 0 || !/^\d{6}$/u.test(value)) return null;
	return value;
}
/** Render the compact brief used by `latest` and `headline`. */
function renderBrief(code, headline, reportPath) {
	if (headline === null) return `No sealed snapshot found for fund ${code}. Run fund_research once, then try again.`;
	const window = headline.windows.find((entry) => entry.label === "近1年") ?? headline.windows[0];
	const lines = [`${headline.name}（${code}）`, `最新净值 ${headline.latestNav}（${headline.latestDate}）`];
	if (window !== void 0) lines.push(`${window.label}：收益 ${window.periodReturnPct}% / 最大回撤 ${window.maxDrawdownPct}% / Sharpe ${window.sharpe}`);
	if (headline.manager.name !== "") lines.push(`基金经理：${headline.manager.name}`);
	if (headline.holdings !== null && headline.holdings.top.length > 0) lines.push(`前三大重仓：${headline.holdings.top.slice(0, 3).map((row) => `${row.name} ${row.navPct}%`).join("、")}`);
	if (headline.manager.tenureReturnPct !== null) lines.push(`经理任期回报（数据源口径）：${headline.manager.tenureReturnPct}%`);
	if (reportPath !== null) lines.push(`报告：${reportPath}`);
	return lines.join("\n");
}
/**
* Register the optional command on a context that already provides `commands`.
* @param ctx - the command-service context.
* @param config - resolved plugin config.
*/
function registerFundResearchCommand(ctx, config) {
	const commands = ctx.get("commands");
	if (!isCommandsLike(commands)) return;
	ctx.effect(() => commands.register({
		name: "fund-research",
		description: "List sealed fund reports or show the latest report headline for one fund",
		async handler(invocation) {
			const cwd = await resolveWorkspaceOf(ctx, invocation.agent, invocation.signal);
			const input = invocation.rawInput.trim();
			const tokens = input === "" ? [] : input.split(/\s+/u);
			const action = tokens[0] ?? "list";
			const rest = tokens.slice(1);
			if (action === "list") {
				const filter = rest.join(" ");
				const reports = await listFundReports(config, cwd, 20, filter);
				if (reports.length === 0) return {
					kind: "success",
					text: filter === "" ? "No sealed fund reports found in this workspace." : `No sealed fund report matches ${JSON.stringify(filter)}.`
				};
				return {
					kind: "success",
					text: reports.map((report) => `${report.code} ${report.name ?? ""} ${report.version}${report.gaps.length === 0 ? "" : ` gaps=${report.gaps.join(",")}`} → ${report.reportPath}`).join("\n")
				};
			}
			if (action === "latest" || action === "headline") {
				const code = commandCode(rest[0]);
				if (code === null) return {
					kind: "error",
					text: "Usage: /fund-research latest|headline <six-digit fund code>"
				};
				const headline = await latestFundHeadline(config, cwd, code);
				const reports = action === "latest" ? await listFundReports(config, cwd, 20, code) : [];
				return {
					kind: "success",
					text: renderBrief(code, headline, action === "latest" ? reports.find((report) => report.code === code)?.reportPath ?? null : null)
				};
			}
			return {
				kind: "error",
				text: "Usage: /fund-research [list [filter] | latest <code> | headline <code>]"
			};
		}
	}), "dsh-fund-research: command");
}
// src/service.ts
/**
* Read-only programmatic surface (`ctx.fundResearch`) for sibling plugins and
* future UI. It reads the same sealed workspace artifacts as the tools; it does
* not fetch, bypass provenance checks or write files.
* @module dsh-fund-research/service
*/
/** Service facade over the plugin's read-only sealed-artifact lookup. */
var FundResearchService = class extends Service {
	config;
	/**
	* @param ctx - service context.
	* @param config - resolved plugin config.
	*/
	constructor(ctx, config) {
		super(ctx, "fundResearch");
		this.config = config;
	}
	/**
	* List the latest sealed report per fund in one workspace, newest first.
	* @param cwd - session workspace root.
	* @param filter - optional code/name substring.
	* @param limit - maximum funds to return (default 20).
	* @returns report summaries.
	*/
	async listReports(cwd, filter = "", limit = 20) {
		return listFundReports(this.config, cwd, limit, filter);
	}
	/**
	* Read one fund's newest sealed snapshot from the workspace.
	* @param cwd - session workspace root.
	* @param code - six-digit fund code.
	* @returns the sealed snapshot, or `null` when none is present for the
	* configured risk-free rate.
	*/
	async latestSnapshot(cwd, code) {
		return latestFundSnapshot(this.config, cwd, code);
	}
	/**
	* Read one fund's compact headline from the newest sealed snapshot.
	* @param cwd - session workspace root.
	* @param code - six-digit fund code.
	* @returns the headline, or `null` when no matching snapshot exists.
	*/
	async latestHeadline(cwd, code) {
		return latestFundHeadline(this.config, cwd, code);
	}
};
// src/nav-integrity.ts
/** Canonical NAV basis required for multi-period performance & drawdown metrics. */
const NAV_BASIS_ADJUSTED = "复权单位净值";
const MS_PER_DAY = 864e5;
/** Format UTC timestamp (ms) as `YYYY-MM-DD`. */
function toIsoDate(ms) {
	return new Date(ms).toISOString().slice(0, 10);
}
/**
* Evaluate NAV basis, `as_of_date`, `benchmark_code`, and T+1/T+2 staleness.
* Default max lag is 4 calendar days (covers weekend + T+1/T+2 settlement).
*/
function evaluateNavIntegrity(navTrend, options) {
	const navBasis = options.navBasis ?? "复权单位净值";
	const maxLag = options.maxLagCalendarDays ?? 4;
	const warnings = [];
	if (navBasis !== "复权单位净值") warnings.push(`nav_basis is ${navBasis}; expected ${NAV_BASIS_ADJUSTED} for split/dividend-adjusted performance`);
	if (options.benchmarkCode.trim() === "") warnings.push("benchmark_code is empty");
	const latest = navTrend.at(-1);
	if (latest === void 0) {
		warnings.push("navTrend is empty");
		return {
			navBasis,
			asOfDate: options.asOfDate,
			benchmarkCode: options.benchmarkCode,
			latestNavDate: null,
			lagCalendarDays: Number.POSITIVE_INFINITY,
			staleFlag: true,
			warnings
		};
	}
	const asOfMs = Date.parse(`${options.asOfDate}T00:00:00Z`);
	const latestNavDate = toIsoDate(latest.t);
	const lagCalendarDays = Number.isFinite(asOfMs) ? Math.max(0, Math.floor((asOfMs - latest.t) / MS_PER_DAY)) : 0;
	const staleFlag = lagCalendarDays > maxLag;
	if (staleFlag) warnings.push(`stale NAV: latest ${latestNavDate} lags as_of_date ${options.asOfDate} by ${lagCalendarDays} days (T+1/T+2 threshold ${maxLag}d)`);
	return {
		navBasis,
		asOfDate: options.asOfDate,
		benchmarkCode: options.benchmarkCode,
		latestNavDate,
		lagCalendarDays,
		staleFlag,
		warnings
	};
}
/**
* Execute an async worker across items with bounded concurrency (clamped to
* 1..3) and optional polite rate-limit jitter, preserving input order.
*/
async function mapWithConcurrencyLimit(items, worker, options = {}) {
	if (items.length === 0) return [];
	const concurrency = Math.max(1, Math.min(3, Math.floor(options.concurrency ?? 2)));
	const minDelayMs = Math.max(0, options.minDelayMs ?? 0);
	const jitterMs = Math.max(0, options.jitterMs ?? 0);
	const sleepImpl = options.sleepImpl ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
	const randomImpl = options.randomImpl ?? Math.random;
	const results = new Array(items.length);
	let nextIndex = 0;
	const runWorker = async () => {
		while (true) {
			const current = nextIndex;
			if (current >= items.length) return;
			nextIndex += 1;
			if (current > 0 && (minDelayMs > 0 || jitterMs > 0)) {
				const delay = minDelayMs + Math.floor(randomImpl() * jitterMs);
				if (delay > 0) await sleepImpl(delay);
			}
			results[current] = await worker(items[current], current);
		}
	};
	const workerCount = Math.min(concurrency, items.length);
	await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
	return results;
}
// src/index.ts
/**
* `dsh-fund-research` — deterministic research reports for Chinese public
* mutual funds. Collects public data from Tiantian Fund / Eastmoney endpoints
* (polite, keyed-off, no login), computes manager profile / holdings
* penetration / simplified style attribution / performance decomposition as
* pure functions, verifies every key report number against the sealed source
* snapshot (via the optional `dsh-data-quality` service or the built-in
* fallback), and seals versioned Markdown reports with a traceability table
* under the workspace report root. Research only — no trading, no investment
* advice.
*
* Function plugin — no default export (the Loader unwraps
* `exports.default ?? exports`, and a stray default would discard
* `name`/`inject`/`Config`/`apply`).
* @module dsh-fund-research
*/
const name = "dsh-fund-research";
/**
* Hard services: the tool registry and the durable snapshot domain (shipped
* profiles compose the storage stack via `dsh-base`; the bundle patch mounts
* only this plugin row). `jobs`, `skills`, `systemPrompt`, and `dataQuality`
* stay optional `ctx.get` lookups so the plugin still activates in leaner
* compositions.
*/
const inject = ["tools", "storageDomain"];
/** Directory of this module: `src/` under tsx, `lib/` when built. */
const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
/** The bundled skill root (`skills/` sits beside `src/` and `lib/`). */
function bundledSkillsRoot() {
	const candidate = join(MODULE_DIR, "..", "skills");
	return existsSync(join(candidate, "fund-research", "SKILL.md")) ? candidate : void 0;
}
/**
* Mount the plugin: resolve config (fail loud), open the snapshot domain,
* register the five tools, the read-only service, optional commands, a short
* prompt section, and the bundled methodology skill. With `enabled: false`
* nothing registers and the plugin stays inert.
* @param ctx - the plugin context (host).
* @param config - raw plugin config.
*/
async function apply(ctx, config = {}) {
	const resolved = resolveConfig(config);
	const logger = ctx.logger(name);
	if (!resolved.enabled) {
		logger.info("disabled: enabled is false — no fund-research capabilities are mounted");
		return;
	}
	const fiber = ctx.fiber;
	if (fiber?.isDisposed || fiber?.signal?.aborted || fiber?.uid === null) return;
	const domain = await ctx.storageDomain.open(fundResearchDomainSpec);
	if (fiber?.isDisposed || fiber?.signal?.aborted || fiber?.uid === null) {
		await domain.close();
		return;
	}
	ctx.effect(() => async () => {
		await domain.close();
	}, "dsh-fund-research: storage domain");
	const deps = {
		ctx,
		config: resolved,
		store: {
			domain,
			config: resolved,
			fetcher: new PoliteFetcher({
				requestIntervalMs: resolved.requestIntervalMs,
				timeoutMs: resolved.timeoutMs,
				retries: resolved.retries
			})
		},
		logger,
		generator: `dsh-fund-research@${VERSION}`
	};
	ctx.effect(() => ctx.tools.register(buildSnapshotTool(deps)), "dsh-fund-research: fund_snapshot tool");
	ctx.effect(() => ctx.tools.register(buildResearchTool(deps)), "dsh-fund-research: fund_research tool");
	ctx.effect(() => ctx.tools.register(buildSearchTool(deps)), "dsh-fund-research: fund_search tool");
	ctx.effect(() => ctx.tools.register(buildCompareTool(deps)), "dsh-fund-research: fund_compare tool");
	ctx.effect(() => ctx.tools.register(buildPortfolioTool(deps)), "dsh-fund-research: fund_portfolio tool");
	ctx.plugin(FundResearchService, resolved);
	const parentFiber = ctx.fiber;
	ctx.inject(["commands"], (child) => {
		const childFiber = child.fiber;
		if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || childFiber?.isDisposed || childFiber?.signal?.aborted) return;
		registerFundResearchCommand(child, resolved);
	});
	ctx.inject(["sessionProjections"], async (scope) => {
		const scopeFiber = scope.fiber;
		if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return;
		try {
			const handle = await scope.sessionProjections.register(fundResearchProjectionDefinition);
			if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) {
				await handle.dispose();
				return;
			}
			scope.effect(() => async () => {
				await handle.dispose();
			}, "dsh-fund-research: session projection");
		} catch (error) {
			logger.warn(`session projection unavailable: ${error instanceof Error ? error.message : String(error)}`);
		}
	});
	ctx.inject(["settings"], (child) => {
		const childFiber = child.fiber;
		if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || childFiber?.isDisposed || childFiber?.signal?.aborted) return;
		const settings = child.get("settings");
		if (settings === void 0) return;
		child.effect(() => settings.configure({ auto: false }, ctx.fiber), "dsh-fund-research: settings presentation");
	});
	const tools = ctx.tools;
	ctx.inject(["systemPrompt"], (scope) => {
		const scopeFiber = scope.fiber;
		if (parentFiber?.isDisposed || parentFiber?.signal?.aborted || scopeFiber?.isDisposed || scopeFiber?.signal?.aborted) return;
		const systemPrompt = scope.get("systemPrompt");
		if (systemPrompt === void 0 || typeof systemPrompt.section !== "function") return;
		scope.effect(() => systemPrompt.section({
			name: "fund-research",
			order: 1900,
			text: ({ scope: viewScope }) => {
				if (!resolved.promptSection) return "";
				const snapshot = tools.get("fund_snapshot", viewScope) !== void 0;
				const research = tools.get("fund_research", viewScope) !== void 0;
				if (!snapshot && !research) return "";
				return "处理中国公募基金任务时，用 fund_search 定位基金代码；用 fund_snapshot / fund_research 获取快照与版本化报告；跨基金比较用 fund_compare（先对齐共同截止日与窗口），按用户权重分析组合用 fund_portfolio。指标由插件确定性计算，引用结论时保留数据截止（asOf）、窗口与缺口声明；结论仅供研究参考，不构成投资建议。方法论见 fund-research skill。";
			}
		}), "dsh-fund-research: prompt section");
	});
	const skillsRoot = bundledSkillsRoot();
	if (skillsRoot === void 0) {
		logger.info("bundled methodology skill not present; skipping the skills provider");
		return;
	}
	ctx.inject(["skills"], async (scope) => {
		const skills = scope.get("skills");
		if (skills === void 0 || typeof skills.registerProvider !== "function") return;
		try {
			const filesystem = await import("@deepseek-ai/dsh-skill-filesystem");
			const scopeFiber = scope.fiber;
			if (scopeFiber?.isDisposed || scopeFiber?.signal?.aborted || (typeof scopeFiber?.isLive === "boolean" ? !scopeFiber.isLive : scopeFiber?.uid === null)) return;
			scope.effect(() => skills.registerProvider((control) => new filesystem.FileSystemSkillProvider(scope, control, {
				providerName: "dsh-fund-research",
				includeDefaultRoots: false,
				customSkillDirs: [skillsRoot],
				watch: false
			})), "dsh-fund-research: skill provider");
		} catch (error) {
			logger.warn(`skill provider unavailable: ${error instanceof Error ? error.message : String(error)}`);
		}
	});
}
export { AI_ASSISTED_NOTICE, ALL_SECTIONS, BUILTIN_INDUSTRY_MAP, CALENDAR_DAYS_PER_YEAR, COLLECTOR_HEADERS, COMPARISON_WINDOWS, Config, DISCLAIMER, DRAFT_WATERMARK, FUND_COMPARE_JOB_KIND, FUND_PORTFOLIO_JOB_KIND, FUND_REPORT_JOB_KIND, FUND_REVIEW_JOB_KIND, FundResearchService, NAV_BASIS_ADJUSTED, OfflineGapError, PIPELINE_STAGES, PoliteFetcher, REPORT_EVENT, RUN_STATE_SCHEMA, ResumeFingerprintMismatchError, SIZE_BANDS, SNAPSHOT_EVENT, SNAPSHOT_SCHEMA, SOURCES_DISCOVERY_SCHEMA, STANDARD_WINDOWS, SourceFetchError, SourceParseError, TRACKING_LINE_SCHEMA, TRADING_DAYS_PER_YEAR, UNMAPPED_INDUSTRY, VALUE_BANDS, VERSION, WALK_FORWARD_WINDOW_DAYS, YI_YUAN, acquireSnapshot, analyzePortfolio, appendTrackingRecord, apply, applyAsOfCutoff, applyDraftWatermark, assembleAppendix, assertFundCode, benchmarkMetrics, buildBody, buildCompareTool, buildPortfolioTool, buildResearchTool, buildSearchTool, buildSnapshotTool, buildSourcesDiscovery, buildTrackingRecord, builtinVerifyCitations, collectFund, compareSnapshots, comparisonFactsOf, computationParameters, computeMetrics, dateOf, decomposePerformance, emitAuditEvent, evaluateNavIntegrity, extractVar, fundResearchDomainSpec, fundSnapshotSchema, headlineOf, holdingsMetrics, inject, managerMetrics, mapWithConcurrencyLimit, markStageDone, name, newRunState, parseAsOfDate, parseHoldingsPage, parseManagerPage, parsePingzhongdata, parseQuote, parseSearchPage, quoteUrl, readDiskSnapshot, readDomainSnapshot, readRunStateMap, readTracking, renderComparisonSection, renderReviewNote, renderSnapshotCard, renderSourcesDiscoverySection, renderWalkForwardSection, reportRootOf, resolveConfig, resolvePath, resolveWorkspaceOf, reviewSealedReport, round4, runFingerprint, runResearch, runResearchFanOut, runSnapshotCard, runStatePath, sealReport, sealSnapshot, searchUrl, secidOf, sha256Of, sizeBandOf, snapshotRecordSchema, sourceQualityOf, sourceUrls, storeSnapshot, styleMetrics, trackingPath, valueBandOf, verifyCitations, versionStamp, walkForwardSummary, windowMetrics, workspaceOf, writeRunStateMap };
