/**
 * First-party analytics for halalottawa.ca: event collection (/api/track), admin reports
 * (/api/admin/analytics*), Google Analytics 4 / Search Console / Bing / CrUX connectors,
 * and the weekly summary email (/api/cron/weekly-analytics).
 *
 * Storage: Firestore collection `analytics_daily`, one document per day per shard
 * (`YYYY-MM-DD_N`, N = 0..SHARDS-1) holding nested counters. Shards avoid write contention
 * on one document. No personal data (no IP, no user id, no full URL query) is ever stored.
 */
import crypto from "node:crypto";
import type express from "express";
import { getListingUrl } from "./src/utils/url";

type Deps = {
  ensureFirebaseAdmin: () => Promise<any>;
  requireAdminAuth: (req: express.Request, res: express.Response) => Promise<any>;
  getCachedListingsData: () => Promise<any[]>;
  isListingClosedOrDeleted: (l: any) => boolean;
};

const SHARDS = 4;
const COLLECTION = "analytics_daily";
const SITE = "https://www.halalottawa.ca";
const TZ = "America/Toronto";

export const TARGET_KEYWORDS: { keyword: string; page: string }[] = [
  { keyword: "halal ottawa", page: "/" },
  { keyword: "halal restaurants ottawa", page: "/restaurants" },
  { keyword: "halal grocery ottawa", page: "/grocery" },
  { keyword: "islamic schools ottawa", page: "/schools" },
  { keyword: "halal butchers ottawa", page: "/butchers" },
  { keyword: "halal meat ottawa", page: "/butchers" },
  { keyword: "mosques ottawa", page: "/mosques" },
  { keyword: "islamic clothing ottawa", page: "/clothing" },
  { keyword: "modest clothing ottawa", page: "/clothing" },
];

// ---------- helpers ----------
const BOT_UA_RE = /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|monitor|curl|wget|python|axios|scrapy|httpclient/i;
const AI_BOTS: [string, RegExp][] = [
  ["gptbot", /GPTBot/i],
  ["oai_searchbot", /OAI-SearchBot/i],
  ["chatgpt_user", /ChatGPT-User/i],
  ["claudebot", /ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i],
  ["perplexitybot", /PerplexityBot|Perplexity-User/i],
  ["google_extended", /Google-Extended/i],
  ["googlebot", /Googlebot/i],
  ["bingbot", /bingbot/i],
  ["applebot", /Applebot/i],
  ["bytespider", /Bytespider/i],
  ["ccbot", /CCBot/i],
  ["meta_ai", /meta-externalagent|FacebookBot/i],
  ["duckassist", /DuckAssistBot/i],
  ["youbot", /YouBot/i],
];

export const EVENT_TYPES = new Set([
  "pv", // page view (place = page type)
  "view", // listing view
  "phone", "directions", "website", "email", "social", "order", "menu",
  "share", "save", "photo", "review", "faq", "map", "nearme", "filter", "more",
  "search", "card", "list_business", "add_request", "claim", "newsletter", "push", "signup", "login",
  "next", "engage", "scroll75", "session", "stage",
]);
export const CONTACT_TYPES = new Set(["phone", "directions", "website", "email", "social", "order", "menu"]);

const clean = (v: any, max = 80): string =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 _\-\/]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
const key = (v: any, max = 80) => clean(v, max).replace(/[ \/]/g, "_") || "unknown";

export function torontoParts(d: Date = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", weekday: "short", hour12: false,
  });
  const p: Record<string, string> = {};
  f.formatToParts(d).forEach((x) => (p[x.type] = x.value));
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, dow: dow < 0 ? 0 : dow };
}

function dateList(days: number, endOffsetDays = 0): string[] {
  const out: string[] = [];
  const now = Date.now();
  for (let i = days - 1 + endOffsetDays; i >= endOffsetDays; i--) {
    out.push(torontoParts(new Date(now - i * 86400000)).date);
  }
  return out;
}

/** Deep-merge numeric counters: target += source. */
function addInto(target: any, source: any) {
  if (!source || typeof source !== "object") return target;
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === "number") target[k] = (target[k] || 0) + v;
    else if (v && typeof v === "object" && !Array.isArray(v)) {
      if (!target[k] || typeof target[k] !== "object") target[k] = {};
      addInto(target[k], v);
    }
  }
  return target;
}

/** Build a nested object of FieldValue.increment() from a flat map "a.b.c" -> n. */
function nestIncrements(flat: Record<string, number>, FieldValue: any) {
  const root: any = {};
  for (const [path, n] of Object.entries(flat)) {
    const parts = path.split("\u0001");
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      cur[parts[i]] = cur[parts[i]] || {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = FieldValue.increment(n);
  }
  return root;
}

const sum = (o: any) => Object.values(o || {}).reduce((a: number, b: any) => a + (typeof b === "number" ? b : 0), 0) as number;
const topN = (o: any, n = 10) =>
  Object.entries(o || {})
    .filter(([, v]) => typeof v === "number")
    .sort((a: any, b: any) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => ({ key: k, value: v as number }));
const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

// ---------- Google service-account auth (GA4, Search Console, CrUX) ----------
let tokenCache: { token: string; exp: number } | null = null;
function serviceAccount(): any | null {
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) return null;
    const sa = JSON.parse(raw);
    return sa?.client_email && sa?.private_key ? sa : null;
  } catch {
    return null;
  }
}
async function googleToken(): Promise<string | null> {
  if (tokenCache && tokenCache.exp > Date.now() + 60000) return tokenCache.token;
  const sa = serviceAccount();
  if (!sa) return null;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: any) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/cloud-platform",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  if (!r.ok) return null;
  const j: any = await r.json();
  tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return tokenCache.token;
}
export function serviceAccountEmail(): string | null {
  return serviceAccount()?.client_email || null;
}

async function gFetch(url: string, body?: any): Promise<{ ok: boolean; status: number; data: any }> {
  const token = await googleToken();
  if (!token) return { ok: false, status: 0, data: { error: "no_service_account" } };
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  try {
    data = await r.json();
  } catch {}
  return { ok: r.ok, status: r.status, data };
}

const gaDate = (offsetDays: number) => torontoParts(new Date(Date.now() - offsetDays * 86400000)).date;

// GA4 Data API ----------------------------------------------------------
function gaRows(rep: any): { dims: string[]; mets: number[] }[] {
  return (rep?.rows || []).map((r: any) => ({
    dims: (r.dimensionValues || []).map((d: any) => d.value),
    mets: (r.metricValues || []).map((m: any) => Number(m.value) || 0),
  }));
}

async function gaBatch(propertyId: string, requests: any[]) {
  const out: any[] = [];
  for (let i = 0; i < requests.length; i += 5) {
    const r = await gFetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`, {
      requests: requests.slice(i, i + 5),
    });
    if (!r.ok) throw Object.assign(new Error(r.data?.error?.message || `GA4 error ${r.status}`), { status: r.status });
    out.push(...(r.data.reports || []));
  }
  return out;
}

/** GA4 property: GA4_PROPERTY_ID if set, otherwise found through the Analytics Admin API. */
let gaPropertyResolved: { id: string; at: number } | null = null;
async function gaPropertyId(): Promise<string> {
  const fromEnv = (process.env.GA4_PROPERTY_ID || "").replace(/\D/g, "");
  if (fromEnv) return fromEnv;
  if (gaPropertyResolved && (gaPropertyResolved.id || Date.now() - gaPropertyResolved.at < 10 * 60000)) return gaPropertyResolved.id;
  const r = await gFetch("https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200");
  const props: { property: string; displayName: string }[] = (r.data?.accountSummaries || []).flatMap((a: any) => a.propertySummaries || []);
  const pick = props.find((p) => /halal/i.test(p.displayName || "")) || (props.length === 1 ? props[0] : null);
  const id = pick ? String(pick.property).replace(/\D/g, "") : "";
  gaPropertyResolved = { id, at: Date.now() };
  return id;
}

async function gaReport(days: number) {
  if (!serviceAccount()) return { status: "setup", message: "Service account missing." };
  const propertyId = await gaPropertyId();
  if (!propertyId) return { status: "setup", message: "The server account has no access to a Google Analytics property yet." };
  const cur = { startDate: gaDate(days - 1), endDate: "today" };
  const prev = { startDate: gaDate(days * 2 - 1), endDate: gaDate(days) };
  const lim = (n: number) => ({ limit: String(n) });
  const aiFilter = {
    filter: { fieldName: "sessionSource", stringFilter: { matchType: "PARTIAL_REGEXP", value: "chatgpt|openai|perplexity|gemini|bard|copilot|claude|you\\.com|phind|poe" } },
  };
  try {
    const reps = await gaBatch(propertyId, [
      { dateRanges: [cur, prev], metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }, { name: "sessions" }, { name: "userEngagementDuration" }, { name: "newUsers" }, { name: "engagementRate" }] },
      { dateRanges: [cur], dimensions: [{ name: "date" }], metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }], orderBys: [{ dimension: { dimensionName: "date" } }] },
      { dateRanges: [cur], dimensions: [{ name: "sessionDefaultChannelGroup" }], metrics: [{ name: "activeUsers" }], ...lim(10) },
      { dateRanges: [cur], dimensions: [{ name: "sessionSource" }], metrics: [{ name: "sessions" }], ...lim(15) },
      { dateRanges: [cur], dimensions: [{ name: "landingPagePlusQueryString" }], metrics: [{ name: "sessions" }], ...lim(15) },
      { dateRanges: [cur], dimensions: [{ name: "pagePath" }], metrics: [{ name: "screenPageViews" }, { name: "userEngagementDuration" }, { name: "activeUsers" }], ...lim(25) },
      { dateRanges: [cur], dimensions: [{ name: "city" }], metrics: [{ name: "activeUsers" }], ...lim(10) },
      { dateRanges: [cur], dimensions: [{ name: "deviceCategory" }], metrics: [{ name: "activeUsers" }] },
      { dateRanges: [cur], dimensions: [{ name: "newVsReturning" }], metrics: [{ name: "activeUsers" }] },
      { dateRanges: [cur], dimensions: [{ name: "dayOfWeek" }, { name: "hour" }], metrics: [{ name: "sessions" }], ...lim(200) },
      { dateRanges: [cur, prev], dimensions: [{ name: "sessionSource" }], metrics: [{ name: "sessions" }], dimensionFilter: aiFilter, ...lim(20) },
      { dateRanges: [cur], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], ...lim(50) },
      { dateRanges: [cur], dimensions: [{ name: "country" }], metrics: [{ name: "activeUsers" }], ...lim(8) },
      { dateRanges: [cur], dimensions: [{ name: "browser" }], metrics: [{ name: "activeUsers" }], ...lim(6) },
      { dateRanges: [cur], dimensions: [{ name: "pagePath" }], metrics: [{ name: "eventCount" }], dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "scroll" } } }, ...lim(25) },
    ]);
    const tot = gaRows(reps[0]);
    const getTot = (i: number, range: number) => {
      // with two dateRanges GA adds a "dateRange" dimension; rows ordered by range
      const row = tot.find((r) => r.dims[0] === (range === 0 ? "date_range_0" : "date_range_1")) || tot[range];
      return row ? row.mets[i] : 0;
    };
    const users = getTot(0, 0), usersPrev = getTot(0, 1);
    const pv = getTot(1, 0), pvPrev = getTot(1, 1);
    const sessions = getTot(2, 0), sessionsPrev = getTot(2, 1);
    const eng = getTot(3, 0), engPrev = getTot(3, 1);
    const scroll: Record<string, number> = {};
    gaRows(reps[14]).forEach((r) => (scroll[r.dims[0]] = r.mets[0]));
    const aiRows = gaRows(reps[10]);
    const ai: Record<string, { cur: number; prev: number }> = {};
    aiRows.forEach((r) => {
      const src = r.dims[0];
      const range = r.dims[1];
      ai[src] = ai[src] || { cur: 0, prev: 0 };
      if (range === "date_range_1") ai[src].prev += r.mets[0];
      else ai[src].cur += r.mets[0];
    });
    return {
      status: "ok",
      totals: {
        users, usersPrev, usersChange: pct(users, usersPrev),
        pageViews: pv, pageViewsPrev: pvPrev, pageViewsChange: pct(pv, pvPrev),
        sessions, sessionsPrev, sessionsChange: pct(sessions, sessionsPrev),
        avgEngagedSeconds: users ? Math.round(eng / users) : 0,
        avgEngagedSecondsPrev: usersPrev ? Math.round(engPrev / usersPrev) : 0,
        newUsers: getTot(4, 0),
        engagementRate: Math.round(getTot(5, 0) * 1000) / 10,
      },
      daily: gaRows(reps[1]).map((r) => ({ date: r.dims[0], users: r.mets[0], pageViews: r.mets[1] })),
      channels: gaRows(reps[2]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      sources: gaRows(reps[3]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      landing: gaRows(reps[4]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      pages: gaRows(reps[5]).map((r) => ({
        key: r.dims[0], views: r.mets[0], avgSeconds: r.mets[2] ? Math.round(r.mets[1] / r.mets[2]) : 0, users: r.mets[2], scrolls: scroll[r.dims[0]] || 0,
      })),
      cities: gaRows(reps[6]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      devices: gaRows(reps[7]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      newVsReturning: gaRows(reps[8]).map((r) => ({ key: r.dims[0] || "unknown", value: r.mets[0] })),
      heatmap: gaRows(reps[9]).map((r) => ({ dow: Number(r.dims[0]), hour: Number(r.dims[1]), value: r.mets[0] })),
      aiReferrals: Object.entries(ai).map(([k, v]) => ({ key: k, value: v.cur, prev: v.prev })).sort((a, b) => b.value - a.value),
      events: gaRows(reps[11]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      countries: gaRows(reps[12]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      browsers: gaRows(reps[13]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
    };
  } catch (e: any) {
    return { status: e?.status === 403 ? "denied" : "error", message: e?.message || "GA4 request failed" };
  }
}

async function gaPage(pathName: string, days: number) {
  if (!serviceAccount()) return { status: "setup" };
  const propertyId = await gaPropertyId();
  if (!propertyId) return { status: "setup" };
  const cur = { startDate: gaDate(days - 1), endDate: "today" };
  const pf = { filter: { fieldName: "pagePath", stringFilter: { matchType: "EXACT", value: pathName } } };
  try {
    const reps = await gaBatch(propertyId, [
      { dateRanges: [cur], metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }, { name: "userEngagementDuration" }], dimensionFilter: pf },
      { dateRanges: [cur], dimensions: [{ name: "sessionSource" }], metrics: [{ name: "screenPageViews" }], dimensionFilter: pf, limit: "10" },
      { dateRanges: [cur], metrics: [{ name: "sessions" }], dimensionFilter: { filter: { fieldName: "landingPage", stringFilter: { matchType: "EXACT", value: pathName } } } },
      { dateRanges: [cur], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], dimensionFilter: pf, limit: "30" },
      { dateRanges: [cur], dimensions: [{ name: "date" }], metrics: [{ name: "screenPageViews" }], dimensionFilter: pf, orderBys: [{ dimension: { dimensionName: "date" } }] },
    ]);
    const t = gaRows(reps[0])[0]?.mets || [0, 0, 0];
    const ev = gaRows(reps[3]);
    return {
      status: "ok",
      views: t[0], users: t[1], avgSeconds: t[1] ? Math.round(t[2] / t[1]) : 0,
      entries: gaRows(reps[2])[0]?.mets[0] || 0,
      scrolls: ev.find((r) => r.dims[0] === "scroll")?.mets[0] || 0,
      sources: gaRows(reps[1]).map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      events: ev.map((r) => ({ key: r.dims[0], value: r.mets[0] })),
      daily: gaRows(reps[4]).map((r) => ({ date: r.dims[0], value: r.mets[0] })),
    };
  } catch (e: any) {
    return { status: "error", message: e?.message };
  }
}

// Search Console ----------------------------------------------------------
let gscSiteResolved: string | null = null;
async function gscSite(): Promise<string | null> {
  if (process.env.GSC_SITE_URL) return process.env.GSC_SITE_URL;
  if (gscSiteResolved) return gscSiteResolved;
  const r = await gFetch("https://www.googleapis.com/webmasters/v3/sites");
  if (!r.ok) return null;
  const sites: string[] = (r.data?.siteEntry || []).map((s: any) => s.siteUrl);
  gscSiteResolved =
    sites.find((s) => s === "sc-domain:halalottawa.ca") ||
    sites.find((s) => s.includes("www.halalottawa.ca")) ||
    sites.find((s) => s.includes("halalottawa.ca")) ||
    null;
  return gscSiteResolved;
}
async function gscQuery(site: string, body: any) {
  const r = await gFetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, body);
  if (!r.ok) throw Object.assign(new Error(r.data?.error?.message || `Search Console error ${r.status}`), { status: r.status });
  return (r.data?.rows || []) as { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }[];
}
// GSC data lags ~2-3 days
const gscRange = (days: number, shift = 0) => ({ startDate: gaDate(days + 2 + shift - 1), endDate: gaDate(2 + shift) });
const r1 = (n: number) => Math.round(n * 10) / 10;

async function gscReport(days: number) {
  if (!serviceAccount()) return { status: "setup", message: "Service account missing." };
  const site = await gscSite();
  if (!site) return { status: "setup", message: "The service account has no access to the Search Console property yet." };
  const cur = gscRange(days), prev = gscRange(days, days);
  try {
    const [totC, totP, byDate, byQuery, byQueryPrev, byPage, byDevice, byCountry] = await Promise.all([
      gscQuery(site, { ...cur }),
      gscQuery(site, { ...prev }),
      gscQuery(site, { ...cur, dimensions: ["date"] }),
      gscQuery(site, { ...cur, dimensions: ["query"], rowLimit: 1000 }),
      gscQuery(site, { ...prev, dimensions: ["query"], rowLimit: 1000 }),
      gscQuery(site, { ...cur, dimensions: ["page"], rowLimit: 500 }),
      gscQuery(site, { ...cur, dimensions: ["device"] }),
      gscQuery(site, { ...cur, dimensions: ["country"], rowLimit: 5 }),
    ]);
    const prevQ = new Map(byQueryPrev.map((r) => [r.keys![0], r]));
    const targets = await Promise.all(
      TARGET_KEYWORDS.map(async (t) => {
        const filt = { dimensionFilterGroups: [{ filters: [{ dimension: "query", operator: "equals", expression: t.keyword }] }] };
        const [daily, pages, prevRows] = await Promise.all([
          gscQuery(site, { ...cur, dimensions: ["date"], ...filt }),
          gscQuery(site, { ...cur, dimensions: ["page"], ...filt, rowLimit: 5 }),
          gscQuery(site, { ...prev, ...filt }),
        ]);
        const clicks = daily.reduce((a, r) => a + r.clicks, 0);
        const impr = daily.reduce((a, r) => a + r.impressions, 0);
        const pos = impr ? daily.reduce((a, r) => a + r.position * r.impressions, 0) / impr : null;
        const p = prevRows[0];
        const bestPage = pages.sort((a, b) => b.impressions - a.impressions)[0]?.keys?.[0]?.replace(SITE, "") || null;
        return {
          keyword: t.keyword, targetPage: t.page, rankingPage: bestPage,
          position: pos != null ? r1(pos) : null, positionPrev: p ? r1(p.position) : null,
          change: pos != null && p ? r1(p.position - pos) : null,
          clicks, impressions: impr, ctr: impr ? r1((clicks / impr) * 100) : 0,
          trend: daily.map((r) => ({ date: r.keys![0], position: r1(r.position) })),
        };
      })
    );
    let sitemaps: any[] = [];
    try {
      const sm = await gFetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps`);
      sitemaps = (sm.data?.sitemap || []).map((s: any) => ({
        path: s.path, lastDownloaded: s.lastDownloaded, errors: Number(s.errors || 0), warnings: Number(s.warnings || 0),
        submitted: (s.contents || []).reduce((a: number, c: any) => a + Number(c.submitted || 0), 0),
        indexed: (s.contents || []).reduce((a: number, c: any) => a + Number(c.indexed || 0), 0),
      }));
    } catch {}
    const t0 = totC[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const p0 = totP[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 };
    const queries = byQuery.map((r) => {
      const p = prevQ.get(r.keys![0]);
      return { query: r.keys![0], clicks: r.clicks, impressions: r.impressions, ctr: r1(r.ctr * 100), position: r1(r.position), change: p ? r1(p.position - r.position) : null };
    });
    return {
      status: "ok", site, range: cur,
      totals: {
        clicks: t0.clicks, clicksPrev: p0.clicks, clicksChange: pct(t0.clicks, p0.clicks),
        impressions: t0.impressions, impressionsPrev: p0.impressions, impressionsChange: pct(t0.impressions, p0.impressions),
        ctr: r1(t0.ctr * 100), position: r1(t0.position), positionPrev: r1(p0.position), positionChange: p0.position ? r1(p0.position - t0.position) : null,
      },
      daily: byDate.map((r) => ({ date: r.keys![0], clicks: r.clicks, impressions: r.impressions, position: r1(r.position) })),
      targets,
      topQueries: queries.slice(0, 50),
      opportunities: queries.filter((q) => q.position >= 8 && q.position <= 20).sort((a, b) => b.impressions - a.impressions).slice(0, 25),
      lowCtr: queries.filter((q) => q.position <= 7 && q.impressions >= 50 && q.ctr < 2).sort((a, b) => b.impressions - a.impressions).slice(0, 15),
      risingQueries: queries.filter((q) => (q.change || 0) >= 3).sort((a, b) => (b.change || 0) - (a.change || 0)).slice(0, 15),
      fallingQueries: queries.filter((q) => (q.change || 0) <= -3).sort((a, b) => (a.change || 0) - (b.change || 0)).slice(0, 15),
      pages: byPage.map((r) => ({ page: r.keys![0].replace(SITE, "") || "/", clicks: r.clicks, impressions: r.impressions, ctr: r1(r.ctr * 100), position: r1(r.position) })).slice(0, 100),
      devices: byDevice.map((r) => ({ key: r.keys![0], clicks: r.clicks, impressions: r.impressions })),
      countries: byCountry.map((r) => ({ key: r.keys![0], clicks: r.clicks, impressions: r.impressions })),
      sitemaps,
    };
  } catch (e: any) {
    return { status: e?.status === 403 ? "denied" : "error", message: e?.message || "Search Console request failed" };
  }
}

async function gscPage(pathName: string, days: number) {
  if (!serviceAccount()) return { status: "setup" };
  const site = await gscSite();
  if (!site) return { status: "setup" };
  const filt = { dimensionFilterGroups: [{ filters: [{ dimension: "page", operator: "equals", expression: `${SITE}${pathName}` }] }] };
  try {
    const [q, tot, totPrev] = await Promise.all([
      gscQuery(site, { ...gscRange(days), dimensions: ["query"], rowLimit: 25, ...filt }),
      gscQuery(site, { ...gscRange(days), ...filt }),
      gscQuery(site, { ...gscRange(days, days), ...filt }),
    ]);
    const t = tot[0], p = totPrev[0];
    return {
      status: "ok",
      clicks: t?.clicks || 0, impressions: t?.impressions || 0, position: t ? r1(t.position) : null,
      positionChange: t && p ? r1(p.position - t.position) : null,
      queries: q.map((r) => ({ query: r.keys![0], clicks: r.clicks, impressions: r.impressions, position: r1(r.position) })),
    };
  } catch (e: any) {
    return { status: "error", message: e?.message };
  }
}

// Bing Webmaster ----------------------------------------------------------
async function bingReport(days: number) {
  const apikey = process.env.BING_WEBMASTER_API_KEY;
  if (!apikey) return { status: "setup", message: "BING_WEBMASTER_API_KEY is not set." };
  const siteUrl = encodeURIComponent(process.env.BING_SITE_URL || `${SITE}/`);
  const base = "https://ssl.bing.com/webmaster/api.svc/json";
  const parseDate = (s: string) => Number((/\d+/.exec(s || "") || ["0"])[0]);
  try {
    const [rt, qs, ci] = await Promise.all([
      fetch(`${base}/GetRankAndTrafficStats?siteUrl=${siteUrl}&apikey=${apikey}`).then((r) => r.json()),
      fetch(`${base}/GetQueryStats?siteUrl=${siteUrl}&apikey=${apikey}`).then((r) => r.json()),
      fetch(`${base}/GetCrawlIssues?siteUrl=${siteUrl}&apikey=${apikey}`).then((r) => r.json()).catch(() => ({ d: [] })),
    ]);
    const since = Date.now() - days * 86400000;
    const sincePrev = Date.now() - days * 2 * 86400000;
    const rows = (rt?.d || []) as any[];
    const cur = rows.filter((r) => parseDate(r.Date) >= since);
    const prev = rows.filter((r) => parseDate(r.Date) >= sincePrev && parseDate(r.Date) < since);
    const s = (a: any[], k: string) => a.reduce((x, r) => x + (Number(r[k]) || 0), 0);
    const queries = ((qs?.d || []) as any[])
      .map((q) => ({ query: q.Query, clicks: q.Clicks, impressions: q.Impressions, position: r1(Number(q.AvgImpressionPosition) || 0) }))
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 25);
    return {
      status: "ok",
      clicks: s(cur, "Clicks"), clicksPrev: s(prev, "Clicks"), clicksChange: pct(s(cur, "Clicks"), s(prev, "Clicks")),
      impressions: s(cur, "Impressions"), impressionsPrev: s(prev, "Impressions"),
      daily: cur.map((r) => ({ date: new Date(parseDate(r.Date)).toISOString().slice(0, 10), clicks: r.Clicks, impressions: r.Impressions })),
      queries,
      crawlIssues: (ci?.d || []).length,
      targets: TARGET_KEYWORDS.map((t) => {
        const q = ((qs?.d || []) as any[]).find((x) => String(x.Query).toLowerCase() === t.keyword);
        return { keyword: t.keyword, position: q ? r1(Number(q.AvgImpressionPosition)) : null, clicks: q?.Clicks || 0, impressions: q?.Impressions || 0 };
      }),
    };
  } catch (e: any) {
    return { status: "error", message: e?.message || "Bing request failed" };
  }
}

// Chrome UX Report (real-user speed) ----------------------------------------
async function cruxReport() {
  const key = process.env.CRUX_API_KEY;
  const body = { origin: SITE, formFactor: "PHONE" };
  const url = `https://chromeuxreport.googleapis.com/v1/records:queryRecord${key ? `?key=${key}` : ""}`;
  try {
    let data: any = null;
    let ok = false;
    if (key) {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      ok = r.ok;
      data = await r.json();
    } else {
      const r = await gFetch(url, body);
      ok = r.ok;
      data = r.data;
    }
    if (!ok) return { status: key ? "error" : "setup", message: data?.error?.message || "CRUX_API_KEY is not set." };
    const m = data?.record?.metrics || {};
    const p75 = (k: string) => m[k]?.percentiles?.p75 ?? null;
    return {
      status: "ok",
      lcp: p75("largest_contentful_paint"), inp: p75("interaction_to_next_paint"), cls: p75("cumulative_layout_shift"),
      fcp: p75("first_contentful_paint"), ttfb: p75("experimental_time_to_first_byte"),
    };
  } catch (e: any) {
    return { status: "error", message: e?.message };
  }
}

// ---------- module ----------
export function registerAnalyticsRoutes(app: express.Express, deps: Deps) {
  const cache = new Map<string, { at: number; data: any }>();
  const cached = async <T>(k: string, ttlMs: number, fn: () => Promise<T>): Promise<T> => {
    const hit = cache.get(k);
    if (hit && Date.now() - hit.at < ttlMs) return hit.data;
    const data = await fn();
    cache.set(k, { at: Date.now(), data });
    return data;
  };

  // In-memory buffer of server-side counters (bots, errors) flushed with the next write.
  const serverBuffer: Record<string, number> = {};
  let lastServerFlush = Date.now();
  const bump = (path: string[], n = 1) => {
    const k = path.join("\u0001");
    serverBuffer[k] = (serverBuffer[k] || 0) + n;
  };
  async function flushServerBuffer(force = false) {
    if (!Object.keys(serverBuffer).length) return;
    if (!force && Date.now() - lastServerFlush < 60000 && Object.keys(serverBuffer).length < 200) return;
    const admin = await deps.ensureFirebaseAdmin();
    if (!admin?.db) return;
    const snapshot = { ...serverBuffer };
    Object.keys(serverBuffer).forEach((k) => delete serverBuffer[k]);
    lastServerFlush = Date.now();
    const { date } = torontoParts();
    try {
      await admin.db.collection(COLLECTION).doc(`${date}_${Math.floor(Math.random() * SHARDS)}`)
        .set({ ...nestIncrements(snapshot, admin.FieldValue), date }, { merge: true });
    } catch {}
  }

  /** Express middleware: counts AI/search crawler hits and llms.txt fetches. */
  app.use((req, res, next) => {
    try {
      const p = req.path || "/";
      if (!p.startsWith("/api/") && !p.startsWith("/assets/") && req.method === "GET") {
        const ua = String(req.headers["user-agent"] || "");
        for (const [name, re] of AI_BOTS) {
          if (re.test(ua)) {
            bump(["bots", name]);
            if (/llms(-full)?\.txt$/.test(p)) bump(["llms", name]);
            break;
          }
        }
        if (/llms(-full)?\.txt$/.test(p)) bump(["llms_total"]);
        res.on("finish", () => {
          if (res.statusCode === 404 || res.statusCode === 410) {
            bump(["err", String(res.statusCode)]);
            if (!BOT_UA_RE.test(ua)) bump(["errp", String(res.statusCode), key(p, 100)]);
          } else if (res.statusCode >= 500) {
            bump(["err", "5xx"]);
          }
          flushServerBuffer().catch(() => {});
        });
      }
    } catch {}
    next();
  });

  // ----- collection -----
  app.post("/api/track", expressJson(), async (req, res) => {
    res.status(204).end();
    try {
      const ua = String(req.headers["user-agent"] || "");
      if (!ua || BOT_UA_RE.test(ua)) return;
      const body: any = req.body || {};
      const events: any[] = Array.isArray(body.events) ? body.events.slice(0, 40) : [];
      if (!events.length) return;
      const ctx = body.ctx || {};
      const src = key(ctx.src || "direct", 30);
      const entry = key(ctx.entry || "other", 30);
      const device = /mobile|android|iphone|ipad/i.test(ua) ? (/ipad|tablet/i.test(ua) ? "tablet" : "mobile") : "desktop";
      const { hour, dow } = torontoParts();
      const listings = await deps.getCachedListingsData();
      const bySlug = new Map(listings.map((l: any) => [String(l.slug || l.id), l]));
      const flat: Record<string, number> = {};
      const inc = (path: (string | number)[], n = 1) => {
        const k = path.map(String).join("\u0001");
        flat[k] = (flat[k] || 0) + n;
      };
      for (const e of events) {
        const type = String(e?.t || "");
        if (!EVENT_TYPES.has(type)) continue;
        const place = key(e.p || "other", 30);
        const slug = e.s ? String(e.s).toLowerCase().slice(0, 120) : "";
        const listing = slug ? bySlug.get(slug) : null;
        const validSlug = listing ? slug : "";
        const cat = listing ? key(Array.isArray(listing.category) ? listing.category[0] : listing.category, 30) : "";
        switch (type) {
          case "session":
            inc(["t", "session"]);
            inc(["src", src]);
            inc(["dev", device]);
            inc(["land", key(e.path || "/", 100)]);
            inc(["hv", `${dow}_${hour}`]);
            inc(["fn", "all", "visit"]);
            inc(["fn", src, "visit"]);
            break;
          case "stage": {
            const stage = ["browse", "listing", "contact"].includes(e.v) ? e.v : null;
            if (stage) {
              inc(["fn", "all", stage]);
              inc(["fn", src, stage]);
              if (stage === "contact") inc(["paths", `${src}>${entry}>${key(e.a || "contact", 20)}`]);
            }
            break;
          }
          case "pv":
            inc(["t", "pv"]);
            inc(["pt", place]);
            inc(["pp", key(e.path || "/", 100)]);
            break;
          case "scroll75":
            inc(["sc", place]);
            inc(["scp", key(e.path || "/", 100)]);
            break;
          case "search": {
            const q = key(e.q, 60);
            if (q && q !== "unknown") {
              inc(["t", "search"]);
              inc(["sq", q]);
              if (Number(e.n) === 0) inc(["sz", q]);
            }
            break;
          }
          case "card":
            if (validSlug) {
              inc(["t", "card"]);
              inc(["cards", key(e.path || place, 100), validSlug]);
            }
            break;
          case "next":
            if (validSlug) inc(["l", validSlug, `nx_${key(e.v || "other", 20)}`]);
            break;
          case "engage":
            if (validSlug) {
              inc(["l", validSlug, "eng_n"]);
              inc(["l", validSlug, "eng_s"], Math.max(0, Math.min(900, Math.round(Number(e.sec) || 0))));
              if (e.hrs) inc(["l", validSlug, "hrs"]);
            }
            break;
          default: {
            inc(["t", type]);
            inc(["pl", place, type]);
            if (validSlug) {
              inc(["l", validSlug, type]);
              if (type === "view") inc(["l", validSlug, `src_${src}`]);
              if (cat) inc(["c", cat, type]);
            }
            if (CONTACT_TYPES.has(type)) {
              inc(["t", "contact"]);
              inc(["hm", `${dow}_${hour}`]);
              inc(["cd", device]);
              if (validSlug) inc(["l", validSlug, "contact"]);
              if (cat) inc(["c", cat, "contact"]);
              if (e.u && validSlug) {
                inc(["t", "cu"]);
                inc(["l", validSlug, "cu"]);
                if (cat) inc(["c", cat, "cu"]);
              }
            }
            if (type === "filter" || type === "social" || type === "order") inc(["detail", type, key(e.v || "other", 40)]);
          }
        }
      }
      if (!Object.keys(flat).length) return;
      // piggy-back server counters
      Object.entries(serverBuffer).forEach(([k, v]) => (flat[k] = (flat[k] || 0) + v));
      Object.keys(serverBuffer).forEach((k) => delete serverBuffer[k]);
      lastServerFlush = Date.now();
      const admin = await deps.ensureFirebaseAdmin();
      if (!admin?.db) return;
      const { date } = torontoParts();
      await admin.db
        .collection(COLLECTION)
        .doc(`${date}_${Math.floor(Math.random() * SHARDS)}`)
        .set({ ...nestIncrements(flat, admin.FieldValue), date }, { merge: true });
    } catch {
      /* never fail the client */
    }
  });

  // ----- reading -----
  async function loadDays(dates: string[]) {
    const admin = await deps.ensureFirebaseAdmin();
    if (!admin?.db) return { total: {}, byDate: {} as Record<string, any> };
    const refs = dates.flatMap((d) => Array.from({ length: SHARDS }, (_, i) => admin.db.collection(COLLECTION).doc(`${d}_${i}`)));
    const total: any = {};
    const byDate: Record<string, any> = {};
    for (let i = 0; i < refs.length; i += 300) {
      const snaps = await admin.db.getAll(...refs.slice(i, i + 300));
      snaps.forEach((s: any) => {
        if (!s.exists) return;
        const d = s.data();
        const date = d.date || s.id.split("_")[0];
        byDate[date] = addInto(byDate[date] || {}, d);
        addInto(total, d);
      });
    }
    return { total, byDate };
  }

  async function collectionStats(days: number) {
    const admin = await deps.ensureFirebaseAdmin();
    if (!admin?.db) return null;
    const since = Date.now() - days * 86400000;
    const toMs = (v: any) => {
      if (!v) return 0;
      if (typeof v === "string") return Date.parse(v) || 0;
      if (typeof v === "number") return v;
      if (v.toMillis) return v.toMillis();
      if (v._seconds) return v._seconds * 1000;
      return 0;
    };
    const grab = async (name: string, fields: string[]) => {
      try {
        const snap = await admin.db.collection(name).select(...fields).get();
        return snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      } catch {
        return [];
      }
    };
    const [users, reviews, comments, subscribers, saved, plans, claims, news, shortLinks, events, jobs, feedback] = await Promise.all([
      grab("users", ["createdAt", "role", "consentToUpdates", "fcmToken", "fcmTokens", "pushEnabled", "notificationsEnabled", "lastLoginAt", "lastLogin"]),
      grab("reviews", ["createdAt", "rating", "listingId", "listingSlug"]),
      grab("comments", ["createdAt", "newsId", "articleId"]),
      grab("subscribers", ["createdAt", "subscribedAt", "status"]),
      grab("saved_items", ["createdAt", "itemId", "listingId", "itemType", "type"]),
      grab("plan_requests", ["createdAt", "status", "requestType", "plan"]),
      grab("claim_requests", ["createdAt", "status"]),
      grab("news", ["createdAt", "publishedAt", "slug", "title", "isApproved", "views"]),
      grab("short_links", ["slug", "clicks", "url", "targetUrl", "createdAt"]),
      grab("events", ["createdAt"]),
      grab("jobs", ["createdAt"]),
      grab("feedback", ["createdAt", "status", "read"]),
    ]);
    const newIn = (arr: any[], f = "createdAt") => arr.filter((x) => toMs(x[f] || x.subscribedAt || x.publishedAt) >= since).length;
    const savedCounts: Record<string, number> = {};
    saved.forEach((s: any) => {
      const id = String(s.listingId || s.itemId || "");
      if (id && (s.itemType || s.type || "listing") !== "news") savedCounts[id] = (savedCounts[id] || 0) + 1;
    });
    const ratings = reviews.map((r: any) => Number(r.rating) || 0).filter((n: number) => n > 0);
    return {
      users: { total: users.length, new: newIn(users), admins: users.filter((u: any) => u.role === "admin").length, consent: users.filter((u: any) => u.consentToUpdates).length },
      push: { total: users.filter((u: any) => u.fcmToken || (Array.isArray(u.fcmTokens) && u.fcmTokens.length) || u.pushEnabled || u.notificationsEnabled).length },
      reviews: { total: reviews.length, new: newIn(reviews), avg: ratings.length ? Math.round((ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length) * 10) / 10 : null },
      comments: { total: comments.length, new: newIn(comments) },
      subscribers: { total: subscribers.length, new: newIn(subscribers) },
      saved: { total: saved.length, new: newIn(saved), topIds: topN(savedCounts, 10) },
      plans: { total: plans.length, pending: plans.filter((p: any) => (p.status || "pending") === "pending").length, new: newIn(plans) },
      claims: { total: claims.length, pending: claims.filter((p: any) => (p.status || "pending") === "pending").length },
      news: { total: news.length, new: newIn(news), pending: news.filter((n: any) => n.isApproved === false).length, list: news.map((n: any) => ({ slug: n.slug, title: n.title })) },
      shortLinks: shortLinks.map((s: any) => ({ slug: s.slug || s.id, clicks: Number(s.clicks) || 0, url: s.url || s.targetUrl || "" })).sort((a: any, b: any) => b.clicks - a.clicks).slice(0, 15),
      events: { total: events.length },
      jobs: { total: jobs.length },
      feedback: { total: feedback.length, unread: feedback.filter((f: any) => !f.read && (f.status || "new") !== "resolved").length },
    };
  }

  function listingInventory(all: any[], firstParty: any, days: number) {
    const live = all.filter((l) => !deps.isListingClosedOrDeleted(l));
    const approved = live.filter((l) => l.isApproved !== false);
    const pending = live.filter((l) => l.isApproved === false);
    const since = Date.now() - days * 86400000;
    const sixMonths = Date.now() - 182 * 86400000;
    const catOf = (l: any) => (Array.isArray(l.category) ? l.category[0] : l.category) || "Other";
    const cats: Record<string, any> = {};
    const suburbs: Record<string, number> = {};
    const halal = { certified: 0, initiative: 0, selfDeclared: 0, none: 0 };
    const quality = { noPhoto: [] as string[], noPhone: [] as string[], noHours: [] as string[], noWebsite: [] as string[], shortDesc: [] as string[], stale: [] as string[], noCoords: [] as string[] };
    const l = firstParty?.l || {};
    approved.forEach((x) => {
      const c = catOf(x);
      const slug = String(x.slug || x.id);
      const st = l[slug] || {};
      cats[c] = cats[c] || { listings: 0, views: 0, contacts: 0, newListings: 0 };
      cats[c].listings++;
      cats[c].views += st.view || 0;
      cats[c].contacts += st.contact || 0;
      cats[c].cu = (cats[c].cu || 0) + (st.cu || 0);
      const created = Date.parse(x.createdAt || "") || 0;
      if (created >= since) cats[c].newListings++;
      if (x.suburb) suburbs[x.suburb] = (suburbs[x.suburb] || 0) + 1;
      const cert = x.halalCertifier || x.certifier || x.halalCertification;
      const verified = x.halalVerifier || x.verifiedBy || x.ottawaHalalInitiative;
      if (cert) halal.certified++;
      else if (verified) halal.initiative++;
      else if (x.claimHalal || x.halalClaim) halal.selfDeclared++;
      else halal.none++;
      if (!x.photo && !(Array.isArray(x.photos) && x.photos.length)) quality.noPhoto.push(slug);
      if (!x.phoneNumber) quality.noPhone.push(slug);
      if (!x.openingHours) quality.noHours.push(slug);
      if (!x.website) quality.noWebsite.push(slug);
      if (String(x.description || "").length < 250) quality.shortDesc.push(slug);
      const updated = Date.parse(x.contentUpdatedAt || x.updatedAt || x.createdAt || "") || 0;
      if (updated && updated < sixMonths) quality.stale.push(slug);
      if (!x.lat || !x.lng) quality.noCoords.push(slug);
    });
    const noViews = approved.filter((x) => !(l[String(x.slug || x.id)]?.view)).map((x) => String(x.slug || x.id));
    const viewsNoContact = approved
      .map((x) => ({ slug: String(x.slug || x.id), views: l[String(x.slug || x.id)]?.view || 0, contacts: l[String(x.slug || x.id)]?.contact || 0 }))
      .filter((x) => x.views >= 15 && x.contacts === 0)
      .sort((a, b) => b.views - a.views)
      .slice(0, 20);
    return {
      total: approved.length,
      pending: pending.length,
      newInPeriod: approved.filter((x) => (Date.parse(x.createdAt || "") || 0) >= since).length,
      featured: approved.filter((x) => x.isFeatured).length,
      claimed: approved.filter((x) => x.ownerId || x.claimedBy || x.isClaimed).length,
      paid: approved.filter((x) => x.plan && x.plan !== "basic").length,
      categories: Object.entries(cats).map(([k, v]) => ({ key: k, ...v, rate: v.views ? Math.min(100, Math.round(((v.cu || 0) / v.views) * 1000) / 10) : 0 })).sort((a: any, b: any) => b.listings - a.listings),
      suburbs: topN(suburbs, 15),
      halal,
      quality: Object.fromEntries(Object.entries(quality).map(([k, v]) => [k, { count: v.length, slugs: v.slice(0, 50) }])),
      noViews: { count: noViews.length, slugs: noViews.slice(0, 50) },
      viewsNoContact,
    };
  }

  function summarizeFirstParty(cur: any, prev: any, all: any[], byDate: Record<string, any>, dates: string[]) {
    const t = cur.t || {}, tp = prev.t || {};
    const bySlug = new Map(all.map((x: any) => [String(x.slug || x.id), x]));
    const meta = (slug: string) => {
      const x: any = bySlug.get(slug);
      return x ? { name: x.name, category: (Array.isArray(x.category) ? x.category[0] : x.category) || "", suburb: x.suburb || "", path: listingPath(x) } : { name: slug, category: "", suburb: "", path: "" };
    };
    const types = ["view", "phone", "directions", "website", "email", "social", "order", "menu", "share", "save", "photo", "review", "contact", "card"];
    const totals: Record<string, { cur: number; prev: number; change: number | null }> = {};
    [...types, "pv", "session", "search", "faq", "map", "nearme", "filter", "more", "list_business", "add_request", "claim", "newsletter", "push", "signup", "login"].forEach((k) => {
      totals[k] = { cur: t[k] || 0, prev: tp[k] || 0, change: pct(t[k] || 0, tp[k] || 0) };
    });
    const l = cur.l || {}, lp = prev.l || {};
    const listingRows = Object.entries(l)
      .map(([slug, st]: any) => {
        const p = lp[slug] || {};
        return {
          slug, ...meta(slug),
          ...Object.fromEntries(types.map((k) => [k, st[k] || 0])),
          viewsPrev: p.view || 0, contactsPrev: p.contact || 0,
          visitorsContacted: st.cu || 0,
          rate: st.view ? Math.min(100, Math.round(((st.cu || 0) / st.view) * 1000) / 10) : 0,
          avgSeconds: st.eng_n ? Math.round((st.eng_s || 0) / st.eng_n) : null,
          hoursSeen: st.eng_n ? Math.round(((st.hrs || 0) / st.eng_n) * 100) : null,
        };
      })
      .filter((r: any) => bySlug.has(r.slug))
      .sort((a: any, b: any) => b.view - a.view);
    const topPerAction = types
      .filter((k) => !["view", "contact", "card"].includes(k))
      .map((k) => {
        const best = listingRows.reduce((a: any, b: any) => ((b as any)[k] > ((a as any)?.[k] || 0) ? b : a), null as any);
        return best && best[k] ? { action: k, slug: best.slug, name: best.name, count: best[k] } : null;
      })
      .filter(Boolean);
    const daily = dates.map((d) => {
      const x = byDate[d] || {};
      const tt = x.t || {};
      return { date: d, pv: tt.pv || 0, sessions: tt.session || 0, views: tt.view || 0, phone: tt.phone || 0, directions: tt.directions || 0, website: tt.website || 0, contact: tt.contact || 0 };
    });
    const fn = cur.fn || {};
    const funnel = Object.entries(fn).map(([src, v]: any) => ({ source: src, visit: v.visit || 0, browse: v.browse || 0, listing: v.listing || 0, contact: v.contact || 0 }))
      .sort((a: any, b: any) => (a.source === "all" ? -1 : b.source === "all" ? 1 : b.visit - a.visit));
    const grid = (o: any) => {
      const out: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
      Object.entries(o || {}).forEach(([k, v]: any) => {
        const [d, h] = k.split("_").map(Number);
        if (out[d] && h >= 0 && h < 24) out[d][h] += v;
      });
      return out;
    };
    const cardsByPage = Object.entries(cur.cards || {}).map(([page, v]: any) => ({
      page: page.replace(/_/g, "/"), clicks: sum(v), top: topN(v, 5).map((x) => ({ slug: x.key, name: meta(x.key).name, value: x.value })),
    })).sort((a: any, b: any) => b.clicks - a.clicks);
    return {
      totals,
      daily,
      listings: listingRows,
      topPerAction,
      byCategory: Object.entries(cur.c || {}).map(([k, v]: any) => ({ key: k, ...v, rate: v.view ? Math.min(100, Math.round(((v.cu || 0) / v.view) * 1000) / 10) : 0 })).sort((a: any, b: any) => (b.view || 0) - (a.view || 0)),
      byPlace: Object.entries(cur.pl || {}).map(([k, v]: any) => ({ key: k, ...v, contact: ["phone", "directions", "website", "email", "social", "order", "menu"].reduce((a, x) => a + (v[x] || 0), 0) })).sort((a: any, b: any) => b.contact - a.contact),
      pageTypes: topN(cur.pt, 20),
      pages: topN(cur.pp, 50).map((x) => ({ path: x.key.replace(/_/g, "/"), value: x.value, scrolled: (cur.scp || {})[x.key] || 0 })),
      sources: topN(cur.src, 15),
      landing: topN(cur.land, 15).map((x) => ({ key: x.key.replace(/_/g, "/"), value: x.value })),
      devices: topN(cur.dev, 5),
      contactDevices: topN(cur.cd, 5),
      funnel,
      heatContacts: grid(cur.hm),
      heatVisits: grid(cur.hv),
      paths: topN(cur.paths, 15),
      searches: topN(cur.sq, 30).map((x) => ({ query: x.key.replace(/_/g, " "), value: x.value, zero: (cur.sz || {})[x.key] || 0 })),
      zeroSearches: topN(cur.sz, 30).map((x) => ({ query: x.key.replace(/_/g, " "), value: x.value })),
      cards: cardsByPage.slice(0, 20),
      filters: topN(cur.detail?.filter, 15),
      socialNetworks: topN(cur.detail?.social, 10),
      orderPlatforms: topN(cur.detail?.order, 10),
      bots: topN(cur.bots, 20),
      botsPrev: prev.bots || {},
      llms: { total: (cur.llms_total || 0), byBot: topN(cur.llms, 10) },
      errors: { e404: cur.err?.["404"] || 0, e410: cur.err?.["410"] || 0, e5xx: cur.err?.["5xx"] || 0, top404: topN(cur.errp?.["404"], 10).map((x) => ({ path: x.key.replace(/_/g, "/"), value: x.value })), top410: topN(cur.errp?.["410"], 10).map((x) => ({ path: x.key.replace(/_/g, "/"), value: x.value })) },
      scroll: topN(cur.sc, 10),
    };
  }

  function buildAlerts(fp: any, gsc: any, inv: any) {
    const alerts: { level: "good" | "bad" | "info"; text: string }[] = [];
    if (gsc?.status === "ok") {
      (gsc.targets || []).forEach((t: any) => {
        if (t.change != null && t.change <= -3) alerts.push({ level: "bad", text: `"${t.keyword}" dropped ${Math.abs(t.change)} positions (now ${t.position}).` });
        if (t.change != null && t.change >= 3) alerts.push({ level: "good", text: `"${t.keyword}" climbed ${t.change} positions (now ${t.position}).` });
        if (t.position != null && t.position <= 3) alerts.push({ level: "good", text: `"${t.keyword}" is in the top 3 (position ${t.position}).` });
        if (t.rankingPage && t.targetPage && t.rankingPage !== t.targetPage && !(t.targetPage === "/" && t.rankingPage === "")) alerts.push({ level: "info", text: `"${t.keyword}" ranks with ${t.rankingPage} instead of ${t.targetPage}.` });
      });
      if (gsc.totals?.clicksChange != null && gsc.totals.clicksChange <= -20) alerts.push({ level: "bad", text: `Google clicks fell ${Math.abs(gsc.totals.clicksChange)}% vs the previous period.` });
      if (gsc.totals?.clicksChange != null && gsc.totals.clicksChange >= 30) alerts.push({ level: "good", text: `Google clicks rose ${gsc.totals.clicksChange}% vs the previous period.` });
    }
    const t = fp.totals || {};
    if (t.contact?.change != null && t.contact.change <= -25 && t.contact.prev >= 20) alerts.push({ level: "bad", text: `Contact clicks fell ${Math.abs(t.contact.change)}%.` });
    if (t.contact?.change != null && t.contact.change >= 25 && t.contact.cur >= 20) alerts.push({ level: "good", text: `Contact clicks rose ${t.contact.change}%.` });
    (inv.viewsNoContact || []).slice(0, 5).forEach((x: any) => alerts.push({ level: "info", text: `${x.slug}: ${x.views} views but no contact clicks. Check its phone, hours and website.` }));
    (fp.zeroSearches || []).slice(0, 3).forEach((x: any) => x.value >= 3 && alerts.push({ level: "info", text: `${x.value} searches for "${x.query}" found nothing.` }));
    if ((fp.errors?.e404 || 0) >= 50) alerts.push({ level: "bad", text: `${fp.errors.e404} visits hit a 404 page. Top: ${fp.errors.top404?.[0]?.path || "?"}` });
    if (inv.pending) alerts.push({ level: "info", text: `${inv.pending} listing(s) waiting for approval.` });
    return alerts;
  }

  function listingPath(x: any) {
    return getListingUrl(x);
  }

  const rangeDays = (v: any) => {
    const n = Number(v);
    return [1, 7, 28, 90, 365].includes(n) ? n : 28;
  };

  app.get("/api/admin/analytics", async (req, res) => {
    const user = await deps.requireAdminAuth(req, res);
    if (!user) return;
    const days = rangeDays(req.query.range);
    const fresh = req.query.fresh === "1";
    if (fresh) cache.clear();
    try {
      const data = await cached(`main_${days}`, 5 * 60000, async () => {
        await flushServerBuffer(true);
        const curDates = dateList(days);
        const prevDates = dateList(days, days);
        const [curD, prevD, all, stats, ga, gsc, bing, crux] = await Promise.all([
          loadDays(curDates),
          loadDays(prevDates),
          deps.getCachedListingsData(),
          collectionStats(days),
          cached(`ga_${days}`, 30 * 60000, () => gaReport(days)),
          cached(`gsc_${days}`, 60 * 60000, () => gscReport(days)),
          cached(`bing_${days}`, 60 * 60000, () => bingReport(days)),
          cached(`crux`, 6 * 3600000, () => cruxReport()),
        ]);
        const fp = summarizeFirstParty(curD.total, prevD.total, all, curD.byDate, curDates);
        const inv = listingInventory(all, curD.total, days);
        const bySlug = new Map(all.map((x: any) => [String(x.id), x]));
        if (stats?.saved?.topIds) {
          (stats.saved as any).top = stats.saved.topIds.map((x: any) => {
            const l: any = bySlug.get(x.key) || all.find((y: any) => y.slug === x.key);
            return { slug: l?.slug || x.key, name: l?.name || x.key, value: x.value };
          });
        }
        return {
          generatedAt: new Date().toISOString(),
          range: days,
          firstPartySince: Object.keys(curD.byDate).sort()[0] || null,
          firstParty: fp,
          inventory: inv,
          community: stats,
          ga, gsc, bing, crux,
          alerts: buildAlerts(fp, gsc, inv),
          setup: {
            serviceAccountEmail: serviceAccountEmail(),
            ga4PropertyId: !!process.env.GA4_PROPERTY_ID,
            bingKey: !!process.env.BING_WEBMASTER_API_KEY,
            cruxKey: !!process.env.CRUX_API_KEY,
            resend: !!process.env.RESEND_API_KEY && !!process.env.ANALYTICS_REPORT_EMAIL,
          },
          deploy: { commit: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7), message: process.env.VERCEL_GIT_COMMIT_MESSAGE || "", env: process.env.VERCEL_ENV || "" },
        };
      });
      res.setHeader("Cache-Control", "private, no-store");
      res.json(data);
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "Analytics failed" });
    }
  });

  app.get("/api/admin/analytics/listing", async (req, res) => {
    const user = await deps.requireAdminAuth(req, res);
    if (!user) return;
    const days = rangeDays(req.query.range);
    const slug = String(req.query.slug || "").toLowerCase();
    try {
      const all = await deps.getCachedListingsData();
      const x: any = all.find((l: any) => String(l.slug || l.id) === slug);
      if (!x) return res.status(404).json({ error: "Listing not found" });
      const curDates = dateList(days);
      const [curD, prevD] = await Promise.all([loadDays(curDates), loadDays(dateList(days, days))]);
      const st = curD.total.l?.[slug] || {};
      const sp = prevD.total.l?.[slug] || {};
      const pathName = listingPath(x);
      const [ga, gsc] = await Promise.all([gaPage(pathName, days), gscPage(pathName, days)]);
      const cat = (Array.isArray(x.category) ? x.category[0] : x.category) || "";
      const sameCat = all.filter((y: any) => ((Array.isArray(y.category) ? y.category[0] : y.category) || "") === cat && !deps.isListingClosedOrDeleted(y));
      const ranked = sameCat
        .map((y: any) => ({ slug: String(y.slug || y.id), views: curD.total.l?.[String(y.slug || y.id)]?.view || 0 }))
        .sort((a, b) => b.views - a.views);
      const srcs = Object.entries(st).filter(([k]) => k.startsWith("src_")).map(([k, v]) => ({ key: k.slice(4), value: v as number })).sort((a, b) => b.value - a.value);
      const next = Object.entries(st).filter(([k]) => k.startsWith("nx_")).map(([k, v]) => ({ key: k.slice(3), value: v as number }));
      const nextTotal = next.reduce((a, b) => a + b.value, 0) + (st.cu || 0);
      res.setHeader("Cache-Control", "private, no-store");
      res.json({
        listing: { slug, name: x.name, category: cat, suburb: x.suburb || "", path: pathName, address: x.address || "", phone: x.phoneNumber || "", website: x.website || "", photo: x.photo || "", plan: x.plan || "basic" },
        range: days,
        stats: st,
        prev: sp,
        change: { views: pct(st.view || 0, sp.view || 0), contacts: pct(st.contact || 0, sp.contact || 0) },
        rate: st.view ? Math.min(100, Math.round(((st.cu || 0) / st.view) * 1000) / 10) : 0,
        visitorsContacted: st.cu || 0,
        avgSeconds: st.eng_n ? Math.round((st.eng_s || 0) / st.eng_n) : null,
        hoursSeen: st.eng_n ? Math.round(((st.hrs || 0) / st.eng_n) * 100) : null,
        rank: { position: ranked.findIndex((r) => r.slug === slug) + 1, of: ranked.length, category: cat },
        sources: srcs,
        next: [...next, { key: "contacted", value: st.cu || 0 }].map((n) => ({ ...n, share: nextTotal ? Math.round((n.value / nextTotal) * 100) : 0 })),
        leftSite: Math.max(0, (st.view || 0) - nextTotal),
        daily: curDates.map((d) => {
          const v = curD.byDate[d]?.l?.[slug] || {};
          return { date: d, views: v.view || 0, contacts: v.contact || 0 };
        }),
        ga, gsc,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "Listing analytics failed" });
    }
  });

  app.get("/api/admin/analytics/page", async (req, res) => {
    const user = await deps.requireAdminAuth(req, res);
    if (!user) return;
    const days = rangeDays(req.query.range);
    let p = String(req.query.path || "/").split("?")[0];
    if (!p.startsWith("/")) p = "/" + p;
    try {
      const curDates = dateList(days);
      const curD = await loadDays(curDates);
      const k = key(p, 100);
      const [ga, gsc] = await Promise.all([gaPage(p, days), gscPage(p, days)]);
      const cards = curD.total.cards?.[k] || {};
      const all = await deps.getCachedListingsData();
      const nameOf = (s: string) => (all.find((l: any) => String(l.slug || l.id) === s) as any)?.name || s;
      res.setHeader("Cache-Control", "private, no-store");
      res.json({
        path: p, range: days,
        views: curD.total.pp?.[k] || 0,
        entries: curD.total.land?.[k] || 0,
        scrolled: curD.total.scp?.[k] || 0,
        cardClicks: sum(cards),
        topCards: topN(cards, 10).map((x) => ({ slug: x.key, name: nameOf(x.key), value: x.value })),
        daily: curDates.map((d) => ({ date: d, value: curD.byDate[d]?.pp?.[k] || 0 })),
        ga, gsc,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "Page analytics failed" });
    }
  });

  // Weekly summary email (Vercel cron, Mondays). Needs RESEND_API_KEY + ANALYTICS_REPORT_EMAIL.
  app.get("/api/cron/weekly-analytics", async (req, res) => {
    const secret = process.env.CRON_SECRET;
    const auth = String(req.headers.authorization || "");
    const ua = String(req.headers["user-agent"] || "");
    if (secret ? auth !== `Bearer ${secret}` : !/vercel-cron/i.test(ua)) return res.status(401).json({ error: "Unauthorized" });
    const apiKey = process.env.RESEND_API_KEY;
    const to = process.env.ANALYTICS_REPORT_EMAIL;
    if (!apiKey || !to) return res.json({ skipped: "RESEND_API_KEY or ANALYTICS_REPORT_EMAIL not set" });
    try {
      const admin = await deps.ensureFirebaseAdmin();
      const lockRef = admin?.db?.collection("settings").doc("analytics_weekly_email");
      const lock = lockRef ? await lockRef.get() : null;
      if (lock?.exists && Date.now() - (Date.parse(lock.data()?.sentAt || "") || 0) < 5 * 86400000) return res.json({ skipped: "already sent this week" });
      const days = 7;
      const curDates = dateList(days);
      const [curD, prevD, all, gsc] = await Promise.all([loadDays(curDates), loadDays(dateList(days, days)), deps.getCachedListingsData(), gscReport(days)]);
      const fp = summarizeFirstParty(curD.total, prevD.total, all, curD.byDate, curDates);
      const inv = listingInventory(all, curD.total, days);
      const alerts = buildAlerts(fp, gsc, inv);
      const t = fp.totals;
      const fmt = (x: any) => `${x.cur}${x.change != null ? ` (${x.change > 0 ? "+" : ""}${x.change}%)` : ""}`;
      const row = (a: string, b: string) => `<tr><td style="padding:4px 12px 4px 0;color:#555">${a}</td><td style="padding:4px 0;font-weight:600">${b}</td></tr>`;
      const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
      const html = `<div style="font-family:Arial,sans-serif;max-width:600px">
<h2 style="margin:0 0 4px">Halal Ottawa: last 7 days</h2><p style="color:#777;margin:0 0 16px">${curDates[0]} to ${curDates[curDates.length - 1]}</p>
<table>${row("Page views", fmt(t.pv))}${row("Visits", fmt(t.session))}${row("Listing views", fmt(t.view))}${row("Contact clicks", fmt(t.contact))}${row("Phone / directions / website", `${t.phone.cur} / ${t.directions.cur} / ${t.website.cur}`)}${
        gsc?.status === "ok" ? row("Google clicks", `${gsc.totals.clicks}${gsc.totals.clicksChange != null ? ` (${gsc.totals.clicksChange > 0 ? "+" : ""}${gsc.totals.clicksChange}%)` : ""}`) + row("Google avg position", String(gsc.totals.position)) : ""
      }</table>
${gsc?.status === "ok" ? `<h3>Target keywords</h3><table>${gsc.targets.map((k: any) => row(esc(k.keyword), k.position != null ? `${k.position}${k.change ? ` (${k.change > 0 ? "+" : ""}${k.change})` : ""}` : "not ranking")).join("")}</table>` : ""}
<h3>Top listings</h3><table>${fp.listings.slice(0, 5).map((r: any) => row(esc(r.name), `${r.view} views, ${r.contact} contacts`)).join("")}</table>
${alerts.length ? `<h3>Alerts</h3><ul>${alerts.slice(0, 8).map((a) => `<li>${esc(a.text)}</li>`).join("")}</ul>` : ""}
<p><a href="${SITE}/admin/analytics">Open the full dashboard</a></p></div>`;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.ANALYTICS_REPORT_FROM || "Halal Ottawa <onboarding@resend.dev>", to: to.split(",").map((s) => s.trim()), subject: `Halal Ottawa weekly analytics: ${t.contact.cur} contacts, ${t.view.cur} listing views`, html }),
      });
      if (!r.ok) return res.status(502).json({ error: `Resend ${r.status}` });
      if (lockRef) await lockRef.set({ sentAt: new Date().toISOString() }, { merge: true });
      res.json({ sent: true });
    } catch (e: any) {
      res.status(500).json({ error: e?.message || "weekly email failed" });
    }
  });
}

/** Accepts JSON sent as application/json or text/plain (navigator.sendBeacon). */
function expressJson() {
  return (req: any, res: any, next: any) => {
    if (req.body && typeof req.body === "object") return next();
    let data = "";
    let size = 0;
    req.setEncoding("utf8");
    req.on("data", (c: string) => {
      size += c.length;
      if (size > 16000) {
        req.destroy();
        return;
      }
      data += c;
    });
    req.on("end", () => {
      try {
        req.body = data ? JSON.parse(data) : {};
      } catch {
        req.body = {};
      }
      next();
    });
    req.on("error", () => next());
  };
}
