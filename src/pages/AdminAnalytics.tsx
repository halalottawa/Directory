import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, RefreshCw, Printer, ExternalLink, AlertTriangle, CheckCircle2, Info, Search } from 'lucide-react';
import { SEO } from '../components/SEO';
import { auth } from '../firebase';

// ---------------------------------------------------------------- helpers
type Any = any;
const RANGES = [
  { v: 1, label: 'Today' },
  { v: 7, label: '7 days' },
  { v: 28, label: '28 days' },
  { v: 90, label: '3 months' },
  { v: 365, label: '12 months' },
];
const nf = new Intl.NumberFormat('en-CA');
const fmt = (n: any) => (n == null || Number.isNaN(Number(n)) ? '–' : nf.format(Math.round(Number(n))));
const secs = (s: any) => (s == null ? '–' : s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);
const ACTION_LABELS: Record<string, string> = {
  view: 'Listing views', phone: 'Phone taps', directions: 'Directions', website: 'Website clicks', email: 'Email clicks',
  social: 'Social clicks', order: 'Order / delivery', menu: 'Menu opens', share: 'Shares', save: 'Saves', review: 'Reviews written',
  contact: 'All contacts', card: 'Listing card clicks', pv: 'Page views', session: 'Visits', search: 'Searches', faq: 'FAQ opens',
  map: 'Map opens', nearme: '"Near me" uses', filter: 'Filters used', more: '"Show more" clicks', list_business: '"List your business" clicks',
  add_request: 'Listings submitted', claim: 'Claims',
};
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

async function api(path: string) {
  const token = await auth.currentUser?.getIdToken();
  const r = await fetch(path, { headers: { Authorization: `Bearer ${token || ''}` } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || `Request failed (${r.status})`);
  return j;
}

function toCsv(rows: Any[], cols?: string[]) {
  if (!rows?.length) return '';
  const keys = cols || Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object');
  const esc = (v: any) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(','), ...rows.map((r) => keys.map((k) => esc(r[k])).join(','))].join('\n');
}
function downloadCsv(name: string, rows: Any[], cols?: string[]) {
  const blob = new Blob([toCsv(rows, cols)], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- small UI
const Section: React.FC<{ id: string; n: number; title: string; note?: React.ReactNode; children: React.ReactNode }> = ({ id, n, title, note, children }) => (
  <section id={id} className="space-y-3 scroll-mt-24">
    <div className="flex items-end justify-between gap-3 ml-2">
      <h2 className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">{n} · {title}</h2>
      {note && <div className="text-[11px] text-gray-400 text-right">{note}</div>}
    </div>
    {children}
  </section>
);
const Card: React.FC<{ title?: string; right?: React.ReactNode; className?: string; children: React.ReactNode }> = ({ title, right, className = '', children }) => (
  <div className={`bg-white rounded-3xl border border-gray-100 shadow-sm p-5 ${className}`}>
    {(title || right) && (
      <div className="flex items-center justify-between gap-2 mb-3">
        {title && <h3 className="text-sm font-bold text-gray-900">{title}</h3>}
        {right}
      </div>
    )}
    {children}
  </div>
);
const Delta: React.FC<{ v: number | null | undefined; invert?: boolean; suffix?: string }> = ({ v, invert, suffix = '%' }) => {
  if (v == null) return null;
  const good = invert ? v < 0 : v > 0;
  if (v === 0) return <span className="text-[11px] text-gray-400">0{suffix}</span>;
  return <span className={`text-[11px] font-bold ${good ? 'text-emerald-600' : 'text-red-600'}`}>{v > 0 ? '+' : ''}{v}{suffix}</span>;
};
const Kpi: React.FC<{ label: string; value: React.ReactNode; delta?: number | null; sub?: React.ReactNode; invert?: boolean; suffix?: string }> = ({ label, value, delta, sub, invert, suffix }) => (
  <div className="bg-gray-50 rounded-2xl p-3.5 min-w-0">
    <div className="text-[11px] text-gray-500 truncate">{label}</div>
    <div className="text-xl font-bold text-gray-900 leading-tight mt-0.5">{value}</div>
    <div className="flex items-center gap-1.5 mt-0.5 min-h-[16px]">
      <Delta v={delta} invert={invert} suffix={suffix} />
      {sub && <span className="text-[11px] text-gray-400 truncate">{sub}</span>}
    </div>
  </div>
);
const Grid: React.FC<{ min?: number; children: React.ReactNode }> = ({ min = 140, children }) => (
  <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }}>{children}</div>
);
const CsvBtn: React.FC<{ name: string; rows: Any[]; cols?: string[] }> = ({ name, rows, cols }) =>
  rows?.length ? (
    <button type="button" onClick={() => downloadCsv(name, rows, cols)} className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 hover:text-gray-900">
      <Download className="w-3 h-3" aria-hidden="true" /> CSV
    </button>
  ) : null;
const Empty: React.FC<{ children?: React.ReactNode }> = ({ children }) => <p className="text-xs text-gray-400 py-3">{children || 'No data yet for this period.'}</p>;

type Col = { k: string; label: string; right?: boolean; render?: (r: Any) => React.ReactNode; w?: string };
const Table: React.FC<{ rows: Any[]; cols: Col[]; limit?: number; empty?: string }> = ({ rows, cols, limit = 10, empty }) => {
  const [all, setAll] = useState(false);
  const [sortK, setSortK] = useState<string | null>(null);
  const [desc, setDesc] = useState(true);
  const sorted = useMemo(() => {
    if (!sortK) return rows || [];
    return [...(rows || [])].sort((a, b) => {
      const x = a[sortK], y = b[sortK];
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
      return desc ? -c : c;
    });
  }, [rows, sortK, desc]);
  if (!rows?.length) return <Empty>{empty}</Empty>;
  const shown = all ? sorted : sorted.slice(0, limit);
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-gray-400 text-left">
            {cols.map((c) => (
              <th key={c.k} className={`font-medium py-1.5 px-1 whitespace-nowrap ${c.right ? 'text-right' : ''}`} style={c.w ? { width: c.w } : undefined}>
                <button type="button" className="hover:text-gray-700" onClick={() => { setDesc(sortK === c.k ? !desc : true); setSortK(c.k); }}>
                  {c.label}{sortK === c.k ? (desc ? ' ↓' : ' ↑') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i} className="border-t border-gray-50">
              {cols.map((c) => (
                <td key={c.k} className={`py-1.5 px-1 ${c.right ? 'text-right tabular-nums' : ''} ${c.k === cols[0].k ? 'max-w-[260px] truncate' : ''}`}>
                  {c.render ? c.render(r) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : r[c.k] ?? '–'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 text-[11px] font-bold text-gray-500 hover:text-gray-900">
          {all ? 'Show less' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
};

const KeyList: React.FC<{ rows: { key: string; value: number }[]; label?: string; valueLabel?: string; total?: number; limit?: number; format?: (k: string) => string }> = ({ rows, label = 'Name', valueLabel = 'Count', total, limit = 8, format }) => {
  const t = total ?? rows?.reduce((a, b) => a + b.value, 0) ?? 0;
  return (
    <Table
      rows={(rows || []).map((r) => ({ ...r, share: t ? Math.round((r.value / t) * 100) : 0 }))}
      limit={limit}
      cols={[
        { k: 'key', label, render: (r) => (format ? format(r.key) : r.key) },
        { k: 'value', label: valueLabel, right: true },
        { k: 'share', label: '%', right: true, w: '48px', render: (r) => `${r.share}%` },
      ]}
    />
  );
};

// ---------------------------------------------------------------- charts (plain SVG)
const COLORS = ['#e90b35', '#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2'];
const LineChart: React.FC<{ data: Any[]; series: { k: string; label: string; color?: string }[]; x: string; height?: number; invertY?: boolean }> = ({ data, series, x, height = 140, invertY }) => {
  const [hover, setHover] = useState<number | null>(null);
  if (!data?.length) return <Empty />;
  const W = 700, H = height, P = 6;
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.k]) || 0)));
  const min = invertY ? Math.min(...data.flatMap((d) => series.map((s) => Number(d[s.k]) || max))) : 0;
  const sx = (i: number) => P + (i * (W - P * 2)) / Math.max(1, data.length - 1);
  const sy = (v: number) => (invertY ? P + ((v - min) / Math.max(1, max - min)) * (H - P * 2) : H - P - (v / max) * (H - P * 2));
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} role="img" aria-label={`Chart of ${series.map((s) => s.label).join(', ')}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGElement).getBoundingClientRect();
          setHover(Math.round(((e.clientX - r.left) / r.width) * (data.length - 1)));
        }}>
        <line x1="0" y1={H - 1} x2={W} y2={H - 1} stroke="#f1f1f1" />
        {series.map((s, si) => (
          <polyline key={s.k} fill="none" stroke={s.color || COLORS[si]} strokeWidth="2" strokeLinejoin="round"
            points={data.map((d, i) => `${sx(i)},${sy(Number(d[s.k]) || (invertY ? max : 0))}`).join(' ')} />
        ))}
        {hover != null && data[hover] && <line x1={sx(hover)} x2={sx(hover)} y1="0" y2={H} stroke="#d1d5db" strokeDasharray="3 3" />}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 mt-1">
        <div className="flex flex-wrap gap-3">
          {series.map((s, si) => (
            <span key={s.k} className="inline-flex items-center gap-1"><span className="w-3 h-0.5 inline-block" style={{ background: s.color || COLORS[si] }} />{s.label}</span>
          ))}
        </div>
        <span>
          {hover != null && data[hover]
            ? `${data[hover][x]}: ${series.map((s) => `${s.label} ${fmt(data[hover][s.k])}`).join(' · ')}`
            : `${data[0][x]} → ${data[data.length - 1][x]}`}
        </span>
      </div>
    </div>
  );
};
const Spark: React.FC<{ values: number[]; invert?: boolean }> = ({ values, invert }) => {
  if (!values?.length) return <span className="text-gray-300">–</span>;
  const max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 60},${invert ? 2 + ((v - min) / Math.max(0.1, max - min)) * 12 : 14 - ((v - min) / Math.max(0.1, max - min)) * 12}`).join(' ');
  const better = invert ? values[values.length - 1] <= values[0] : values[values.length - 1] >= values[0];
  return <svg width="60" height="16" aria-hidden="true"><polyline fill="none" stroke={better ? '#059669' : '#dc2626'} strokeWidth="1.5" points={pts} /></svg>;
};
const Bars: React.FC<{ rows: { label: string; value: number; sub?: string }[]; color?: string }> = ({ rows, color = '#bfdbfe' }) => {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="relative h-7 rounded-lg bg-gray-50 overflow-hidden">
            <div className="absolute inset-y-0 left-0 rounded-lg" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: color }} />
            <div className="relative h-full flex items-center justify-between px-2.5 text-[12px]">
              <span className="font-medium text-gray-800 truncate">{r.label}</span>
              <span className="tabular-nums text-gray-700">{fmt(r.value)}{r.sub ? <span className="text-gray-400"> · {r.sub}</span> : null}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
const Heatmap: React.FC<{ grid: number[][]; label: string }> = ({ grid, label }) => {
  const max = Math.max(1, ...grid.flat());
  const total = grid.flat().reduce((a, b) => a + b, 0);
  if (!total) return <Empty />;
  let best = { d: 0, h: 0, v: 0 };
  grid.forEach((row, d) => row.forEach((v, h) => v > best.v && (best = { d, h, v })));
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="text-[10px] text-gray-400 border-separate" style={{ borderSpacing: 2 }}>
          <tbody>
            {grid.map((row, d) => (
              <tr key={d}>
                <td className="pr-1">{DOW[d]}</td>
                {row.map((v, h) => (
                  <td key={h} title={`${DOW[d]} ${h}:00 · ${v}`} className="w-4 h-4 rounded-sm" style={{ background: v ? `rgba(233,11,53,${0.12 + (v / max) * 0.88})` : '#f3f4f6', minWidth: 14 }} />
                ))}
              </tr>
            ))}
            <tr>
              <td />
              {Array.from({ length: 24 }, (_, h) => <td key={h} className="text-center">{h % 3 === 0 ? h : ''}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-gray-500 mt-1">Busiest for {label}: {DOW[best.d]} around {best.h}:00 (Ottawa time).</p>
    </div>
  );
};

const SetupNote: React.FC<{ part: Any; what: string; steps: React.ReactNode }> = ({ part, what, steps }) => {
  if (part?.status === 'ok') return null;
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[12px] text-amber-900 space-y-1">
      <p className="font-bold">{what}: {part?.status === 'denied' ? 'access denied' : part?.status === 'error' ? 'error' : 'not connected yet'}</p>
      {part?.message && <p className="opacity-80">{part.message}</p>}
      <div>{steps}</div>
    </div>
  );
};

// ---------------------------------------------------------------- listing report
const ListingReport: React.FC<{ slug: string; range: number; printMode?: boolean }> = ({ slug, range, printMode }) => {
  const [d, setD] = useState<Any>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setD(null);
    setErr('');
    api(`/api/admin/analytics/listing?slug=${encodeURIComponent(slug)}&range=${range}`).then(setD).catch((e) => setErr(e.message));
  }, [slug, range]);
  if (err) return <Card><p className="text-sm text-red-600">{err}</p></Card>;
  if (!d) return <Card><p className="text-sm text-gray-400">Loading {slug}…</p></Card>;
  const s = d.stats || {};
  const actions = ['phone', 'directions', 'website', 'email', 'social', 'order', 'menu', 'share', 'save', 'review'];
  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-gray-900">{d.listing.name}</h3>
            <p className="text-xs text-gray-500">{d.listing.category} · {d.listing.suburb || d.listing.address} · last {range === 1 ? 'day' : `${range} days`}</p>
          </div>
          {!printMode && (
            <div className="flex gap-2">
              <a href={d.listing.path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50"><ExternalLink className="w-3.5 h-3.5" aria-hidden="true" /> View page</a>
              <Link to={`/admin/analytics?report=${encodeURIComponent(slug)}&range=${range}`} target="_blank" className="inline-flex items-center gap-1 text-xs font-bold px-3 py-2 rounded-xl bg-gray-900 text-white hover:bg-gray-800"><Printer className="w-3.5 h-3.5" aria-hidden="true" /> Owner report (PDF)</Link>
            </div>
          )}
        </div>
        <div className="mt-4">
          <Grid min={120}>
            <Kpi label="Views" value={fmt(s.view)} delta={d.change.views} />
            <Kpi label="Contact clicks" value={fmt(s.contact)} delta={d.change.contacts} sub={`${fmt(d.visitorsContacted)} visitors`} />
            <Kpi label="Contact rate" value={`${d.rate}%`} sub="of views led to a contact" />
            <Kpi label="Avg time on page" value={secs(d.avgSeconds)} />
            <Kpi label="Saw the hours" value={d.hoursSeen != null ? `${d.hoursSeen}%` : '–'} />
            <Kpi label={`Rank in ${d.rank.category || 'category'}`} value={d.rank.position ? `#${d.rank.position}` : '–'} sub={`of ${d.rank.of}, by views`} />
            <Kpi label="Google position" value={d.gsc?.status === 'ok' && d.gsc.position != null ? d.gsc.position : '–'} delta={d.gsc?.positionChange} suffix="" />
            <Kpi label="Google clicks" value={d.gsc?.status === 'ok' ? fmt(d.gsc.clicks) : '–'} sub={d.gsc?.status === 'ok' ? `${fmt(d.gsc.impressions)} impressions` : undefined} />
          </Grid>
        </div>
      </Card>
      <Card title="Views and contacts per day">
        <LineChart data={d.daily} x="date" series={[{ k: 'views', label: 'Views', color: '#2563eb' }, { k: 'contacts', label: 'Contacts', color: '#059669' }]} />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Actions">
          <Bars rows={actions.filter((a) => s[a] || ['phone', 'directions', 'website'].includes(a)).map((a) => ({ label: ACTION_LABELS[a], value: s[a] || 0 }))} color="#bbf7d0" />
        </Card>
        <Card title="How visitors found it">
          <KeyList rows={d.sources} label="Source" valueLabel="Views" />
        </Card>
        <Card title="Google searches showing this page" right={d.gsc?.status === 'ok' ? <CsvBtn name={`${slug}-queries`} rows={d.gsc.queries} /> : null}>
          {d.gsc?.status === 'ok' ? (
            <Table rows={d.gsc.queries} cols={[{ k: 'query', label: 'Search' }, { k: 'clicks', label: 'Clicks', right: true }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'position', label: 'Pos.', right: true }]} />
          ) : <Empty>Connect Search Console to see this.</Empty>}
        </Card>
        <Card title="Where viewers went next">
          <Table rows={[...d.next, { key: 'left_the_site', value: d.leftSite, share: s.view ? Math.round((d.leftSite / s.view) * 100) : 0 }]}
            cols={[{ k: 'key', label: 'Next step', render: (r) => String(r.key).replace(/_/g, ' ') }, { k: 'value', label: 'Visitors', right: true }, { k: 'share', label: '%', right: true, render: (r) => `${r.share}%` }]} />
        </Card>
      </div>
      {d.ga?.status === 'ok' && (
        <Card title="Google Analytics for this page">
          <Grid min={120}>
            <Kpi label="Page views" value={fmt(d.ga.views)} />
            <Kpi label="Users" value={fmt(d.ga.users)} />
            <Kpi label="Entries" value={fmt(d.ga.entries)} />
            <Kpi label="Avg engaged time" value={secs(d.ga.avgSeconds)} />
            <Kpi label="Scrolled 90%" value={fmt(d.ga.scrolls)} />
          </Grid>
        </Card>
      )}
    </div>
  );
};

const OwnerReportPage: React.FC<{ slug: string; range: number }> = ({ slug, range }) => (
  <div className="max-w-3xl mx-auto p-6 space-y-4 print:p-0">
    <SEO title="Listing report" description="Listing performance report" noindex />
    <div className="flex items-center justify-between print:hidden">
      <Link to="/admin/analytics" className="text-sm font-bold text-gray-600 inline-flex items-center gap-1"><ArrowLeft className="w-4 h-4" aria-hidden="true" /> Analytics</Link>
      <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 text-sm font-bold px-4 py-2 rounded-xl bg-gray-900 text-white"><Printer className="w-4 h-4" aria-hidden="true" /> Print or save as PDF</button>
    </div>
    <div className="flex items-center justify-between border-b pb-3">
      <div>
        <p className="text-[11px] uppercase tracking-widest text-gray-400">Halal Ottawa · listing report</p>
        <p className="text-xs text-gray-500">www.halalottawa.ca · generated {new Date().toLocaleDateString('en-CA')}</p>
      </div>
    </div>
    <ListingReport slug={slug} range={range} printMode />
    <p className="text-[11px] text-gray-400">Views and actions are counted on halalottawa.ca, without bots. A phone tap means someone tapped the number; it doesn't confirm that the call went through. Google figures come from Google Search Console.</p>
  </div>
);

// ---------------------------------------------------------------- page report
const PageReport: React.FC<{ range: number }> = ({ range }) => {
  const [path, setPath] = useState('/restaurants');
  const [d, setD] = useState<Any>(null);
  const [err, setErr] = useState('');
  const load = (p: string) => {
    setErr('');
    setD(null);
    api(`/api/admin/analytics/page?path=${encodeURIComponent(p)}&range=${range}`).then(setD).catch((e) => setErr(e.message));
  };
  useEffect(() => { load(path); /* eslint-disable-next-line */ }, [range]);
  return (
    <Card title="Page report" right={
      <form onSubmit={(e) => { e.preventDefault(); load(path); }} className="flex gap-2">
        <input value={path} onChange={(e) => setPath(e.target.value)} className="text-xs px-3 py-1.5 border border-gray-200 rounded-xl w-56" aria-label="Page path" placeholder="/restaurants/shawarma" />
        <button className="text-xs font-bold px-3 py-1.5 rounded-xl bg-gray-900 text-white">Open</button>
      </form>}>
      {err && <p className="text-xs text-red-600">{err}</p>}
      {!d && !err && <p className="text-xs text-gray-400">Loading…</p>}
      {d && (
        <div className="space-y-3">
          <Grid min={110}>
            <Kpi label="Page views" value={fmt(d.ga?.status === 'ok' ? d.ga.views : d.views)} sub={d.ga?.status === 'ok' ? 'Google Analytics' : 'site counter'} />
            <Kpi label="Entries" value={fmt(d.ga?.status === 'ok' ? d.ga.entries : d.entries)} />
            <Kpi label="Avg engaged time" value={d.ga?.status === 'ok' ? secs(d.ga.avgSeconds) : '–'} />
            <Kpi label="Scrolled 75%+" value={fmt(d.scrolled)} sub={d.views ? `${Math.round((d.scrolled / d.views) * 100)}%` : undefined} />
            <Kpi label="Listing card clicks" value={fmt(d.cardClicks)} />
            <Kpi label="Google position" value={d.gsc?.status === 'ok' && d.gsc.position != null ? d.gsc.position : '–'} delta={d.gsc?.positionChange} suffix="" />
          </Grid>
          <div className="grid gap-4 md:grid-cols-2">
            <div><p className="text-xs font-bold mb-1">Most clicked listings on this page</p><Table rows={d.topCards} cols={[{ k: 'name', label: 'Listing' }, { k: 'value', label: 'Clicks', right: true }]} /></div>
            <div><p className="text-xs font-bold mb-1">Google searches</p>{d.gsc?.status === 'ok' ? <Table rows={d.gsc.queries} cols={[{ k: 'query', label: 'Search' }, { k: 'clicks', label: 'Clicks', right: true }, { k: 'position', label: 'Pos.', right: true }]} /> : <Empty>Connect Search Console to see this.</Empty>}</div>
          </div>
          <LineChart data={d.daily} x="date" series={[{ k: 'value', label: 'Views (site counter)', color: '#2563eb' }]} height={100} />
        </div>
      )}
    </Card>
  );
};

// ---------------------------------------------------------------- main page
const NAV = [
  ['overview', 'Overview'], ['alerts', 'Alerts'], ['interactions', 'Interactions'], ['funnel', 'Funnel'], ['traffic', 'Traffic'], ['audience', 'Audience'],
  ['ai', 'AI & GEO'], ['google', 'Google'], ['bing', 'Bing'], ['listings', 'Listings'], ['categories', 'Categories'], ['search', 'Site search'],
  ['pages', 'Pages'], ['content', 'News & content'], ['community', 'Community'], ['business', 'Business'], ['technical', 'Technical'], ['setup', 'Setup'],
];

export const AdminAnalytics: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const range = Number(params.get('range')) || 28;
  const report = params.get('report');
  const [data, setData] = useState<Any>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [listingSlug, setListingSlug] = useState<string | null>(params.get('listing'));
  const [compare, setCompare] = useState<string[]>([]);
  const [listingFilter, setListingFilter] = useState('');
  const [catFilter, setCatFilter] = useState('All');

  const load = useCallback((fresh = false) => {
    setLoading(true);
    setErr('');
    api(`/api/admin/analytics?range=${range}${fresh ? '&fresh=1' : ''}`)
      .then(setData)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(() => { if (!report) load(); }, [load, report]);
  // Speed scores come from Google PageSpeed (slow): fetched separately once the page has loaded
  useEffect(() => {
    if (!data || data.crux?.status === 'ok') return;
    let alive = true;
    api('/api/admin/analytics/speed').then((crux) => { if (alive) setData((d: Any) => (d ? { ...d, crux } : d)); }).catch(() => {});
    return () => { alive = false; };
  }, [data?.generatedAt]);

  if (report) return <OwnerReportPage slug={report} range={range} />;

  const fp = data?.firstParty;
  const t = fp?.totals || {};
  const ga = data?.ga, gsc = data?.gsc, bing = data?.bing, crux = data?.crux, inv = data?.inventory, com = data?.community;
  const gaOk = ga?.status === 'ok', gscOk = gsc?.status === 'ok';
  const setRange = (v: number) => { const p = new URLSearchParams(params); p.set('range', String(v)); setParams(p); };
  const cats: string[] = ['All', ...Array.from(new Set<string>((fp?.listings || []).map((r: Any) => r.category).filter(Boolean)))];
  const listingRows = (fp?.listings || []).filter((r: Any) => (catFilter === 'All' || r.category === catFilter) && (!listingFilter || String(r.name).toLowerCase().includes(listingFilter.toLowerCase())));
  const since = data?.firstPartySince;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-8 pb-24">
      <SEO title="Analytics" description="Halal Ottawa admin analytics" noindex />
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin" className="text-xs font-bold text-gray-500 hover:text-gray-900 inline-flex items-center gap-1"><ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" /> Admin dashboard</Link>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          {data && <p className="text-[11px] text-gray-400">Updated {new Date(data.generatedAt).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit' })}{since ? ` · site counters since ${since}` : ' · site counters start today'}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {RANGES.map((r) => (
            <button key={r.v} type="button" onClick={() => setRange(r.v)} aria-pressed={range === r.v}
              className={`px-3.5 py-2 rounded-full text-xs font-bold ${range === r.v ? 'bg-gray-900 text-white' : 'bg-white border border-gray-100 text-gray-500 hover:bg-gray-50'}`}>{r.label}</button>
          ))}
          <button type="button" onClick={() => load(true)} disabled={loading} className="p-2 rounded-full bg-white border border-gray-100 text-gray-500 hover:bg-gray-50" aria-label="Refresh">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>
      <nav className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sticky top-16 z-10 bg-gray-50/90 backdrop-blur py-2" aria-label="Sections">
        {NAV.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="px-3 py-1.5 rounded-full bg-white border border-gray-100 text-[11px] font-bold text-gray-600 whitespace-nowrap hover:bg-gray-100">{label}</a>
        ))}
      </nav>

      {err && <Card><p className="text-sm text-red-600">{err}</p></Card>}
      {!data && !err && <Card><p className="text-sm text-gray-400">Loading analytics…</p></Card>}

      {data && (
        <>
          {/* 1 overview */}
          <Section id="overview" n={1} title="Overview" note={range === 1 ? 'Today vs yesterday' : `vs the previous ${range} days`}>
            <Grid min={130}>
              <Kpi label={gaOk ? "Visitors" : "Visits"} value={gaOk ? fmt(ga.totals.users) : fmt(t.session?.cur)} delta={gaOk ? ga.totals.usersChange : t.session?.change} sub={gaOk ? undefined : 'site visits'} />
              <Kpi label="Page views" value={gaOk ? fmt(ga.totals.pageViews) : fmt(t.pv?.cur)} delta={gaOk ? ga.totals.pageViewsChange : t.pv?.change} />
              <Kpi label="Avg engaged time" value={gaOk ? secs(ga.totals.avgEngagedSeconds) : '–'} />
              <Kpi label="Listing views" value={fmt(t.view?.cur)} delta={t.view?.change} />
              <Kpi label="Contact clicks" value={fmt(t.contact?.cur)} delta={t.contact?.change} sub="calls, maps, sites…" />
              <Kpi label="Google clicks" value={gscOk ? fmt(gsc.totals.clicks) : '–'} delta={gscOk ? gsc.totals.clicksChange : null} />
              <Kpi label="Google impressions" value={gscOk ? fmt(gsc.totals.impressions) : '–'} delta={gscOk ? gsc.totals.impressionsChange : null} />
              <Kpi label="Avg Google position" value={gscOk ? gsc.totals.position : '–'} delta={gscOk ? gsc.totals.positionChange : null} suffix="" />
              <Kpi label="Bing clicks" value={bing?.status === 'ok' ? fmt(bing.clicks) : '–'} delta={bing?.status === 'ok' ? bing.clicksChange : null} />
              <Kpi label="Listings live" value={fmt(inv.total)} sub={`+${inv.newInPeriod} in period`} />
              <Kpi label="To moderate" value={fmt((inv.pending || 0) + (com?.news?.pending || 0) + (com?.plans?.pending || 0) + (com?.claims?.pending || 0))} sub="listings, news, requests" />
              <Kpi label="AI assistant visits" value={gaOk ? fmt(ga.aiReferrals.reduce((a: number, b: Any) => a + b.value, 0)) : fmt(fp.sources.filter((s: Any) => ['chatgpt', 'perplexity', 'gemini', 'copilot', 'claude'].includes(s.key)).reduce((a: number, b: Any) => a + b.value, 0))} />
            </Grid>
            <Card title="Traffic and contacts per day">
              {gaOk ? (
                <LineChart data={ga.daily.map((d: Any) => ({ ...d, date: `${d.date.slice(0, 4)}-${d.date.slice(4, 6)}-${d.date.slice(6)}`, contact: fp.daily.find((x: Any) => x.date === `${d.date.slice(0, 4)}-${d.date.slice(4, 6)}-${d.date.slice(6)}`)?.contact || 0 }))}
                  x="date" series={[{ k: 'pageViews', label: 'Page views', color: '#2563eb' }, { k: 'users', label: 'Visitors', color: '#059669' }, { k: 'contact', label: 'Contacts', color: '#e90b35' }]} />
              ) : (
                <LineChart data={fp.daily} x="date" series={[{ k: 'pv', label: 'Page views', color: '#2563eb' }, { k: 'views', label: 'Listing views', color: '#059669' }, { k: 'contact', label: 'Contacts', color: '#e90b35' }]} />
              )}
            </Card>
          </Section>

          {/* 2 alerts */}
          <Section id="alerts" n={2} title="Alerts">
            <Card>
              {data.alerts.length ? (
                <ul className="space-y-1.5">
                  {data.alerts.map((a: Any, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-[13px]">
                      {a.level === 'bad' ? <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" /> : a.level === 'good' ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" aria-hidden="true" />}
                      <span>{a.text}</span>
                    </li>
                  ))}
                </ul>
              ) : <Empty>Nothing to flag.</Empty>}
            </Card>
          </Section>

          {/* 3 interactions */}
          <Section id="interactions" n={3} title="Site interactions" note="Counted on halalottawa.ca, bots excluded">
            <Grid min={125}>
              {['view', 'phone', 'directions', 'website', 'email', 'social', 'order', 'menu', 'share', 'save', 'review', 'card', 'search', 'filter', 'map', 'nearme', 'faq', 'more', 'list_business', 'add_request'].map((k) => (
                <Kpi key={k} label={ACTION_LABELS[k]} value={fmt(t[k]?.cur)} delta={t[k]?.change} />
              ))}
            </Grid>
            <Card title="Contact actions per day">
              <LineChart data={fp.daily} x="date" series={[{ k: 'directions', label: 'Directions', color: '#059669' }, { k: 'phone', label: 'Phone', color: '#7c3aed' }, { k: 'website', label: 'Website', color: '#d97706' }]} />
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="By category" right={<CsvBtn name="interactions-by-category" rows={fp.byCategory} />}>
                <Table rows={fp.byCategory} cols={[{ k: 'key', label: 'Category' }, { k: 'view', label: 'Views', right: true }, { k: 'contact', label: 'Contacts', right: true }, { k: 'phone', label: 'Calls', right: true }, { k: 'directions', label: 'Maps', right: true }, { k: 'rate', label: 'Rate', right: true, render: (r) => `${r.rate}%` }]} />
              </Card>
              <Card title="Where the click happened">
                <Table rows={fp.byPlace} cols={[{ k: 'key', label: 'Page type', render: (r) => String(r.key).replace(/_/g, ' ') }, { k: 'contact', label: 'Contacts', right: true }, { k: 'share', label: 'Shares', right: true }, { k: 'save', label: 'Saves', right: true }]} />
              </Card>
              <Card title="Top listing per action">
                <Table rows={fp.topPerAction} cols={[{ k: 'action', label: 'Action', render: (r) => ACTION_LABELS[r.action] || r.action }, { k: 'name', label: 'Listing', render: (r) => <button type="button" className="text-blue-600 hover:underline text-left" onClick={() => { setListingSlug(r.slug); document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' }); }}>{r.name}</button> }, { k: 'count', label: 'Count', right: true }]} />
              </Card>
              <Card title="Social networks and order platforms clicked">
                <div className="grid grid-cols-2 gap-3">
                  <KeyList rows={fp.socialNetworks} label="Network" limit={6} />
                  <KeyList rows={fp.orderPlatforms} label="Platform" limit={6} />
                </div>
              </Card>
            </div>
          </Section>

          {/* 4 funnel */}
          <Section id="funnel" n={4} title="Funnel, timing and paths" note="One count per visit">
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="From visit to contact">
                {(() => {
                  const all = fp.funnel.find((f: Any) => f.source === 'all');
                  if (!all?.visit) return <Empty />;
                  const steps = [['Visited the site', all.visit], ['Opened a category or searched', all.browse], ['Opened a listing', all.listing], ['Contacted a business', all.contact]] as [string, number][];
                  const drops = steps.slice(1).map((s, i) => ({ i, drop: steps[i][1] ? 1 - s[1] / steps[i][1] : 0 }));
                  const worst = drops.sort((a, b) => b.drop - a.drop)[0];
                  return (
                    <div className="space-y-2">
                      <Bars rows={steps.map(([l, v]) => ({ label: l, value: v, sub: `${Math.round((v / all.visit) * 100)}%` }))} />
                      {worst && <p className="text-[11px] text-gray-500">Biggest drop: "{steps[worst.i][0]}" → "{steps[worst.i + 1][0]}" ({Math.round(worst.drop * 100)}% lost).</p>}
                    </div>
                  );
                })()}
              </Card>
              <Card title="Funnel by traffic source" right={<CsvBtn name="funnel-by-source" rows={fp.funnel} />}>
                <Table rows={fp.funnel.filter((f: Any) => f.source !== 'all')} cols={[{ k: 'source', label: 'Source' }, { k: 'visit', label: 'Visits', right: true }, { k: 'listing', label: 'Listing', right: true }, { k: 'contact', label: 'Contact', right: true }, { k: 'rate', label: 'Rate', right: true, render: (r) => (r.visit ? `${Math.round((r.contact / r.visit) * 100)}%` : '–') }]} />
              </Card>
              <Card title="When people contact businesses">
                <Heatmap grid={fp.heatContacts} label="contacts" />
              </Card>
              <Card title={gaOk ? 'When people visit (Google Analytics)' : 'When people visit'}>
                {gaOk ? (
                  <Heatmap label="visits" grid={(() => { const g = Array.from({ length: 7 }, () => Array(24).fill(0)); ga.heatmap.forEach((c: Any) => { const d = (c.dow + 6) % 7; if (g[d]) g[d][c.hour] += c.value; }); return g; })()} />
                ) : <Heatmap grid={fp.heatVisits} label="visits" />}
              </Card>
              <Card title="Paths that end in a contact" className="md:col-span-2">
                <Table rows={fp.paths.map((p: Any) => ({ path: p.key.replace(/>/g, ' → ').replace(/_/g, ' '), value: p.value }))} cols={[{ k: 'path', label: 'Source → landing page → action' }, { k: 'value', label: 'Contacts', right: true }]} />
              </Card>
            </div>
          </Section>

          {/* 5 traffic */}
          <Section id="traffic" n={5} title="Traffic" note={gaOk ? 'Google Analytics' : 'Site counters (connect Google Analytics for more)'}>
            <SetupNote part={ga} what="Google Analytics" steps={<span>See the Setup section at the bottom of this page.</span>} />
            <div className="grid gap-4 md:grid-cols-3">
              <Card title="Channels"><KeyList rows={gaOk ? ga.channels : fp.sources} label="Channel" valueLabel="Visitors" /></Card>
              <Card title="Referrers"><KeyList rows={gaOk ? ga.sources : fp.sources} label="Source" valueLabel="Visits" /></Card>
              <Card title="Landing pages"><KeyList rows={gaOk ? ga.landing : fp.landing} label="Page" valueLabel="Entries" /></Card>
            </div>
            {gaOk && (
              <Card title="Top pages" right={<CsvBtn name="top-pages" rows={ga.pages} />}>
                <Table rows={ga.pages} limit={15} cols={[{ k: 'key', label: 'Page' }, { k: 'views', label: 'Views', right: true }, { k: 'users', label: 'Users', right: true }, { k: 'avgSeconds', label: 'Avg time', right: true, render: (r) => secs(r.avgSeconds) }, { k: 'scrolls', label: 'Scrolled 90%', right: true }]} />
              </Card>
            )}
          </Section>

          {/* 6 audience */}
          <Section id="audience" n={6} title="Audience">
            <div className="grid gap-4 md:grid-cols-3">
              <Card title="Cities">{gaOk ? <KeyList rows={ga.cities} label="City" valueLabel="Users" /> : <Empty>Needs Google Analytics.</Empty>}</Card>
              <Card title="Devices"><KeyList rows={gaOk ? ga.devices : fp.devices} label="Device" valueLabel={gaOk ? 'Users' : 'Visits'} /></Card>
              <Card title="New vs returning">{gaOk ? <KeyList rows={ga.newVsReturning} label="Type" valueLabel="Users" /> : <Empty>Needs Google Analytics.</Empty>}</Card>
              <Card title="Countries">{gaOk ? <KeyList rows={ga.countries} label="Country" valueLabel="Users" /> : <Empty>Needs Google Analytics.</Empty>}</Card>
              <Card title="Browsers">{gaOk ? <KeyList rows={ga.browsers} label="Browser" valueLabel="Users" /> : <Empty>Needs Google Analytics.</Empty>}</Card>
              <Card title="Contacts by device"><KeyList rows={fp.contactDevices} label="Device" valueLabel="Contacts" /></Card>
            </div>
          </Section>

          {/* 7 AI & GEO */}
          <Section id="ai" n={7} title="AI & GEO" note="Crawlers: only requests that reach the server (cached pages are not counted)">
            <div className="grid gap-4 md:grid-cols-3">
              <Card title="Visits from AI assistants">
                {gaOk ? <Table rows={ga.aiReferrals} cols={[{ k: 'key', label: 'Source' }, { k: 'value', label: 'Visits', right: true }, { k: 'prev', label: 'Before', right: true }]} empty="No AI referrals in this period." /> : <KeyList rows={fp.sources.filter((s: Any) => ['chatgpt', 'perplexity', 'gemini', 'copilot', 'claude'].includes(s.key))} label="Assistant" valueLabel="Visits" />}
              </Card>
              <Card title="Crawler visits">
                <Table rows={fp.bots.map((b: Any) => ({ ...b, prev: fp.botsPrev?.[b.key] || 0 }))} cols={[{ k: 'key', label: 'Bot', render: (r) => String(r.key).replace(/_/g, ' ') }, { k: 'value', label: 'Hits', right: true }, { k: 'prev', label: 'Before', right: true }]} />
              </Card>
              <Card title="llms.txt">
                <Kpi label="Fetches" value={fmt(fp.llms.total)} />
                <div className="mt-2"><KeyList rows={fp.llms.byBot} label="By" limit={5} /></div>
              </Card>
            </div>
          </Section>

          {/* 8 google */}
          <Section id="google" n={8} title="Google Search" note={gscOk ? `${gsc.range.startDate} → ${gsc.range.endDate} (Search Console data lags 2–3 days)` : undefined}>
            <SetupNote part={gsc} what="Search Console" steps={<span>See the Setup section at the bottom of this page.</span>} />
            {gscOk && (
              <>
                <Card title="Target keywords" right={<CsvBtn name="target-keywords" rows={gsc.targets} cols={['keyword', 'targetPage', 'rankingPage', 'position', 'positionPrev', 'change', 'clicks', 'impressions', 'ctr']} />}>
                  <Table rows={gsc.targets} limit={20} cols={[
                    { k: 'keyword', label: 'Keyword' },
                    { k: 'rankingPage', label: 'Ranking page', render: (r) => <span className={r.rankingPage && r.rankingPage !== r.targetPage ? 'text-amber-600' : 'text-gray-500'}>{r.rankingPage || '–'}</span> },
                    { k: 'position', label: 'Position', right: true, render: (r) => <span className={r.position != null && r.position <= 3 ? 'font-bold text-emerald-600' : ''}>{r.position ?? '–'}</span> },
                    { k: 'change', label: 'Change', right: true, render: (r) => <Delta v={r.change} suffix="" /> },
                    { k: 'trend', label: 'Trend', render: (r) => <Spark values={(r.trend || []).map((x: Any) => x.position)} invert /> },
                    { k: 'clicks', label: 'Clicks', right: true },
                    { k: 'impressions', label: 'Impr.', right: true },
                    { k: 'ctr', label: 'CTR', right: true, render: (r) => `${r.ctr}%` },
                  ]} />
                </Card>
                <Card title="Clicks, impressions and position per day">
                  <div className="grid gap-4 md:grid-cols-2">
                    <LineChart data={gsc.daily} x="date" series={[{ k: 'clicks', label: 'Clicks', color: '#2563eb' }]} height={110} />
                    <LineChart data={gsc.daily} x="date" series={[{ k: 'position', label: 'Avg position (lower is better)', color: '#7c3aed' }]} height={110} invertY />
                  </div>
                </Card>
                <div className="grid gap-4 md:grid-cols-2">
                  <Card title="Close to page 1 (positions 8–20)" right={<CsvBtn name="opportunities" rows={gsc.opportunities} />}>
                    <Table rows={gsc.opportunities} cols={[{ k: 'query', label: 'Search' }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'position', label: 'Pos.', right: true }]} />
                  </Card>
                  <Card title="On page 1 but rarely clicked (title or snippet to improve)">
                    <Table rows={gsc.lowCtr} cols={[{ k: 'query', label: 'Search' }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'ctr', label: 'CTR', right: true, render: (r) => `${r.ctr}%` }, { k: 'position', label: 'Pos.', right: true }]} />
                  </Card>
                  <Card title="Rising searches"><Table rows={gsc.risingQueries} cols={[{ k: 'query', label: 'Search' }, { k: 'position', label: 'Pos.', right: true }, { k: 'change', label: 'Change', right: true, render: (r) => <Delta v={r.change} suffix="" /> }]} /></Card>
                  <Card title="Falling searches"><Table rows={gsc.fallingQueries} cols={[{ k: 'query', label: 'Search' }, { k: 'position', label: 'Pos.', right: true }, { k: 'change', label: 'Change', right: true, render: (r) => <Delta v={r.change} suffix="" /> }]} /></Card>
                  <Card title="Top searches" right={<CsvBtn name="google-queries" rows={gsc.topQueries} />}>
                    <Table rows={gsc.topQueries} cols={[{ k: 'query', label: 'Search' }, { k: 'clicks', label: 'Clicks', right: true }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'position', label: 'Pos.', right: true }]} />
                  </Card>
                  <Card title="Top pages in Google" right={<CsvBtn name="google-pages" rows={gsc.pages} />}>
                    <Table rows={gsc.pages} cols={[{ k: 'page', label: 'Page' }, { k: 'clicks', label: 'Clicks', right: true }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'position', label: 'Pos.', right: true }]} />
                  </Card>
                  <Card title="Devices and countries">
                    <div className="grid grid-cols-2 gap-3">
                      <Table rows={gsc.devices} cols={[{ k: 'key', label: 'Device' }, { k: 'clicks', label: 'Clicks', right: true }]} />
                      <Table rows={gsc.countries} cols={[{ k: 'key', label: 'Country' }, { k: 'clicks', label: 'Clicks', right: true }]} />
                    </div>
                  </Card>
                  <Card title="Sitemaps and indexing">
                    <Table rows={gsc.sitemaps} cols={[{ k: 'path', label: 'Sitemap', render: (r) => String(r.path).replace('https://www.halalottawa.ca', '') }, { k: 'submitted', label: 'Submitted', right: true }, { k: 'indexed', label: 'Indexed', right: true }, { k: 'errors', label: 'Errors', right: true }]} />
                  </Card>
                </div>
              </>
            )}
          </Section>

          {/* 9 bing */}
          <Section id="bing" n={9} title="Bing">
            <SetupNote part={bing} what="Bing Webmaster" steps={<span>See the Setup section at the bottom of this page.</span>} />
            {bing?.status === 'ok' && (
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <Grid min={110}>
                    <Kpi label="Clicks" value={fmt(bing.clicks)} delta={bing.clicksChange} />
                    <Kpi label="Impressions" value={fmt(bing.impressions)} />
                    <Kpi label="Crawl issues" value={fmt(bing.crawlIssues)} />
                  </Grid>
                  <div className="mt-3"><LineChart data={bing.daily} x="date" series={[{ k: 'clicks', label: 'Clicks', color: '#0891b2' }]} height={90} /></div>
                </Card>
                <Card title="Target keywords on Bing">
                  <Table rows={bing.targets} cols={[{ k: 'keyword', label: 'Keyword' }, { k: 'position', label: 'Pos.', right: true }, { k: 'clicks', label: 'Clicks', right: true }]} />
                </Card>
                <Card title="Top Bing searches" className="md:col-span-2"><Table rows={bing.queries} cols={[{ k: 'query', label: 'Search' }, { k: 'clicks', label: 'Clicks', right: true }, { k: 'impressions', label: 'Impr.', right: true }, { k: 'position', label: 'Pos.', right: true }]} /></Card>
              </div>
            )}
          </Section>

          {/* 10 listings */}
          <Section id="listings" n={10} title="Listings">
            {listingSlug && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-500">Listing report</p>
                  <button type="button" onClick={() => setListingSlug(null)} className="text-xs font-bold text-gray-500 hover:text-gray-900">Close</button>
                </div>
                <ListingReport slug={listingSlug} range={range} />
              </div>
            )}
            {compare.length === 2 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-gray-500">Comparison</p>
                  <button type="button" onClick={() => setCompare([])} className="text-xs font-bold text-gray-500 hover:text-gray-900">Clear</button>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">{compare.map((s) => <ListingReport key={s} slug={s} range={range} />)}</div>
              </div>
            )}
            <Card title="All listings" right={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative"><Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-gray-400" aria-hidden="true" />
                  <input value={listingFilter} onChange={(e) => setListingFilter(e.target.value)} placeholder="Filter by name" aria-label="Filter listings by name" className="text-xs pl-7 pr-3 py-1.5 border border-gray-200 rounded-xl w-40" /></div>
                <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Category" className="text-xs px-2 py-1.5 border border-gray-200 rounded-xl">{cats.map((c) => <option key={c}>{c}</option>)}</select>
                <CsvBtn name="listings" rows={listingRows} cols={['name', 'category', 'suburb', 'view', 'viewsPrev', 'contact', 'rate', 'phone', 'directions', 'website', 'email', 'social', 'order', 'menu', 'share', 'save', 'card', 'avgSeconds', 'hoursSeen']} />
              </div>}>
              <p className="text-[11px] text-gray-400 mb-2">Click a name for its full report. Tick two to compare them. Rate = share of views where the visitor then called, opened directions or another contact.{compare.length === 1 ? ' Pick one more.' : ''}</p>
              <Table rows={listingRows} limit={15} cols={[
                { k: 'cmp', label: '', w: '24px', render: (r) => <input type="checkbox" aria-label={`Compare ${r.name}`} checked={compare.includes(r.slug)} onChange={(e) => setCompare((c) => (e.target.checked ? [...c, r.slug].slice(-2) : c.filter((x) => x !== r.slug)))} /> },
                { k: 'name', label: 'Listing', render: (r) => <button type="button" onClick={() => setListingSlug(r.slug)} className="text-blue-600 hover:underline text-left truncate max-w-[220px]">{r.name}</button> },
                { k: 'category', label: 'Category', render: (r) => <span className="text-gray-500">{r.category}</span> },
                { k: 'view', label: 'Views', right: true, render: (r) => <span>{fmt(r.view)} <Delta v={r.viewsPrev ? Math.round(((r.view - r.viewsPrev) / r.viewsPrev) * 100) : null} /></span> },
                { k: 'contact', label: 'Contacts', right: true },
                { k: 'rate', label: 'Rate', right: true, render: (r) => `${r.rate}%` },
                { k: 'phone', label: 'Calls', right: true },
                { k: 'directions', label: 'Maps', right: true },
                { k: 'website', label: 'Site', right: true },
                { k: 'save', label: 'Saves', right: true },
                { k: 'share', label: 'Shares', right: true },
                { k: 'avgSeconds', label: 'Avg time', right: true, render: (r) => secs(r.avgSeconds) },
              ]} />
            </Card>
            <div className="grid gap-4 md:grid-cols-3">
              <Card title="Halal status">
                <Bars rows={[{ label: 'Certified', value: inv.halal.certified }, { label: 'Ottawa Halal Initiative', value: inv.halal.initiative }, { label: 'Self-declared', value: inv.halal.selfDeclared }, { label: 'No claim recorded', value: inv.halal.none }]} color="#d1fae5" />
              </Card>
              <Card title="Data quality">
                <Table rows={[
                  { k: 'No views in this period', v: inv.noViews.count, slugs: inv.noViews.slugs },
                  { k: 'Views but no contacts (15+ views)', v: inv.viewsNoContact.length, slugs: inv.viewsNoContact.map((x: Any) => x.slug) },
                  { k: 'No photo', v: inv.quality.noPhoto.count, slugs: inv.quality.noPhoto.slugs },
                  { k: 'No phone', v: inv.quality.noPhone.count, slugs: inv.quality.noPhone.slugs },
                  { k: 'No hours', v: inv.quality.noHours.count, slugs: inv.quality.noHours.slugs },
                  { k: 'No website', v: inv.quality.noWebsite.count, slugs: inv.quality.noWebsite.slugs },
                  { k: 'Short description', v: inv.quality.shortDesc.count, slugs: inv.quality.shortDesc.slugs },
                  { k: 'Not updated in 6 months', v: inv.quality.stale.count, slugs: inv.quality.stale.slugs },
                  { k: 'No map location', v: inv.quality.noCoords.count, slugs: inv.quality.noCoords.slugs },
                ]} limit={12} cols={[
                  { k: 'k', label: 'Check', render: (r) => <details><summary className="cursor-pointer">{r.k}</summary><p className="text-[11px] text-gray-500 whitespace-normal break-words mt-1">{(r.slugs || []).join(', ') || '–'}</p></details> },
                  { k: 'v', label: 'Listings', right: true },
                ]} />
              </Card>
              <Card title="Inventory">
                <Grid min={100}>
                  <Kpi label="Live" value={fmt(inv.total)} />
                  <Kpi label="New in period" value={fmt(inv.newInPeriod)} />
                  <Kpi label="Pending" value={fmt(inv.pending)} />
                  <Kpi label="Featured" value={fmt(inv.featured)} />
                  <Kpi label="Claimed" value={fmt(inv.claimed)} />
                  <Kpi label="Paid plans" value={fmt(inv.paid)} />
                </Grid>
              </Card>
            </div>
          </Section>

          {/* 11 categories */}
          <Section id="categories" n={11} title="Categories & areas">
            <Card title="Categories" right={<CsvBtn name="categories" rows={inv.categories} />}>
              <Table rows={inv.categories.map((c: Any) => {
                const page = '/' + String(c.key).toLowerCase();
                const g = gscOk ? gsc.pages.find((p: Any) => p.page === page) : null;
                const pv = fp.pages.find((p: Any) => p.path === page)?.value || 0;
                return { ...c, pageViews: pv, gpos: g?.position ?? null, gclicks: g?.clicks ?? null };
              })} cols={[
                { k: 'key', label: 'Category' }, { k: 'listings', label: 'Listings', right: true }, { k: 'newListings', label: 'New', right: true },
                { k: 'pageViews', label: 'Page views', right: true }, { k: 'views', label: 'Listing views', right: true }, { k: 'contacts', label: 'Contacts', right: true },
                { k: 'rate', label: 'Rate', right: true, render: (r) => `${r.rate}%` }, { k: 'gpos', label: 'Google pos.', right: true, render: (r) => r.gpos ?? '–' },
              ]} />
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Restaurant sub-pages and other pages (site counter)" right={<CsvBtn name="pages" rows={fp.pages} />}>
                <Table rows={fp.pages} cols={[{ k: 'path', label: 'Page' }, { k: 'value', label: 'Views', right: true }, { k: 'scrolled', label: 'Scrolled 75%', right: true }]} />
              </Card>
              <Card title="Listings per suburb"><KeyList rows={inv.suburbs} label="Suburb" valueLabel="Listings" /></Card>
            </div>
          </Section>

          {/* 12 site search */}
          <Section id="search" n={12} title="Site search">
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Top searches" right={<CsvBtn name="site-searches" rows={fp.searches} />}>
                <Table rows={fp.searches} cols={[{ k: 'query', label: 'Search' }, { k: 'value', label: 'Times', right: true }, { k: 'zero', label: 'No result', right: true }]} />
              </Card>
              <Card title="Searches with no results (ideas for new listings and pages)" right={<CsvBtn name="zero-result-searches" rows={fp.zeroSearches} />}>
                <Table rows={fp.zeroSearches} cols={[{ k: 'query', label: 'Search' }, { k: 'value', label: 'Times', right: true }]} />
              </Card>
            </div>
          </Section>

          {/* 13 pages */}
          <Section id="pages" n={13} title="Pages">
            <PageReport range={range} />
            <Card title="Most clicked listing cards by page">
              <Table rows={fp.cards} cols={[{ k: 'page', label: 'Page' }, { k: 'clicks', label: 'Card clicks', right: true }, { k: 'top', label: 'Top listing', render: (r) => r.top?.[0] ? `${r.top[0].name} (${r.top[0].value})` : '–' }]} />
            </Card>
            <Card title="Page types">
              <KeyList rows={fp.pageTypes} label="Type" valueLabel="Views" format={(k) => k.replace(/_/g, ' ')} />
            </Card>
          </Section>

          {/* 14 content */}
          <Section id="content" n={14} title="News & content">
            <Card title="News articles">
              {(() => {
                const rows = (com?.news?.list || []).map((n: Any) => {
                  const path = `/news/${n.slug}`;
                  const g = gscOk ? gsc.pages.find((p: Any) => p.page === path) : null;
                  const gp = gaOk ? ga.pages.find((p: Any) => p.key === path) : null;
                  return { title: n.title, views: gp?.views ?? fp.pages.find((p: Any) => p.path === path)?.value ?? 0, gclicks: g?.clicks ?? 0, gpos: g?.position ?? null };
                }).sort((a: Any, b: Any) => b.views - a.views);
                return <Table rows={rows} cols={[{ k: 'title', label: 'Article' }, { k: 'views', label: 'Views', right: true }, { k: 'gclicks', label: 'Google clicks', right: true }, { k: 'gpos', label: 'Pos.', right: true, render: (r) => r.gpos ?? '–' }]} />;
              })()}
            </Card>
            <Grid min={130}>
              <Kpi label="News posts" value={fmt(com?.news?.total)} sub={`+${com?.news?.new || 0} in period`} />
              <Kpi label="News pending" value={fmt(com?.news?.pending)} />
              <Kpi label="Events / jobs" value={`${fmt(com?.events?.total)} / ${fmt(com?.jobs?.total)}`} />
            </Grid>
          </Section>

          {/* 15 community */}
          <Section id="community" n={15} title="Community">
            <Grid min={130}>
              <Kpi label="Users" value={fmt(com?.users?.total)} sub={`+${com?.users?.new || 0} new`} />
              <Kpi label="Opted in to updates" value={fmt(com?.users?.consent)} />
              <Kpi label="Push enabled" value={fmt(com?.push?.total)} />
              <Kpi label="Newsletter (guests)" value={fmt(com?.subscribers?.total)} sub={`+${com?.subscribers?.new || 0} new`} />
              <Kpi label="Reviews" value={fmt(com?.reviews?.total)} sub={`+${com?.reviews?.new || 0} · avg ${com?.reviews?.avg ?? '–'}`} />
              <Kpi label="Comments" value={fmt(com?.comments?.total)} sub={`+${com?.comments?.new || 0} new`} />
              <Kpi label="Saved items" value={fmt(com?.saved?.total)} sub={`+${com?.saved?.new || 0} new`} />
              <Kpi label="Feedback" value={fmt(com?.feedback?.total)} />
            </Grid>
            <div className="grid gap-4 md:grid-cols-2">
              <Card title="Most saved listings (this period)"><Table rows={(fp.listings || []).filter((r: Any) => r.save > 0).sort((a: Any, b: Any) => b.save - a.save).map((r: Any) => ({ name: r.name, value: r.save }))} cols={[{ k: 'name', label: 'Listing' }, { k: 'value', label: 'Saves', right: true }]} /></Card>
              <Card title="Short links"><Table rows={com?.shortLinks || []} cols={[{ k: 'slug', label: 'Link', render: (r) => `/go/${r.slug}` }, { k: 'clicks', label: 'Clicks', right: true }]} /></Card>
            </div>
          </Section>

          {/* 16 business */}
          <Section id="business" n={16} title="Business">
            <Grid min={130}>
              <Kpi label="Listings pending approval" value={fmt(inv.pending)} />
              <Kpi label="Plan requests" value={fmt(com?.plans?.total)} sub={`${com?.plans?.pending ?? 0} pending`} />
              <Kpi label="Claim requests" value={fmt(com?.claims?.total)} sub={`${com?.claims?.pending || 0} pending`} />
              <Kpi label="Featured listings" value={fmt(inv.featured)} />
              <Kpi label="Claimed listings" value={fmt(inv.claimed)} />
              <Kpi label={'"List your business" clicks'} value={fmt(t.list_business?.cur)} delta={t.list_business?.change} />
              <Kpi label="Listings submitted" value={fmt(t.add_request?.cur)} delta={t.add_request?.change} />
            </Grid>
          </Section>

          {/* 17 technical */}
          <Section id="technical" n={17} title="Technical">
            <div className="grid gap-4 md:grid-cols-3">
              <Card title={crux?.status === 'ok' && crux.field === false ? 'Speed (PageSpeed test, mobile)' : 'Speed (real Chrome users, mobile)'}>
                {crux?.status === 'ok' ? (() => {
                  const f = crux.field !== false && crux.lcp != null;
                  const L = crux.lab || {};
                  const s1 = (ms: any) => (ms != null ? `${(ms / 1000).toFixed(1)}s` : '–');
                  const rows = f ? [
                    { m: 'Largest paint (LCP)', v: s1(crux.lcp), ok: crux.lcp <= 2500 },
                    { m: 'Interaction (INP)', v: crux.inp != null ? `${crux.inp}ms` : '–', ok: crux.inp != null && crux.inp <= 200 },
                    { m: 'Layout shift (CLS)', v: crux.cls ?? '–', ok: crux.cls != null && Number(crux.cls) <= 0.1 },
                    { m: 'First paint (FCP)', v: s1(crux.fcp), ok: crux.fcp != null && crux.fcp <= 1800 },
                    { m: 'Server response (TTFB)', v: s1(crux.ttfb), ok: crux.ttfb != null && crux.ttfb <= 800 },
                  ] : [
                    { m: 'Largest paint (LCP)', v: s1(L.lcp), ok: L.lcp != null && L.lcp <= 2500 },
                    { m: 'Layout shift (CLS)', v: L.cls != null ? Number(L.cls).toFixed(2) : '–', ok: L.cls != null && L.cls <= 0.1 },
                    { m: 'First paint (FCP)', v: s1(L.fcp), ok: L.fcp != null && L.fcp <= 1800 },
                    { m: 'Blocking time (TBT)', v: L.tbt != null ? `${Math.round(L.tbt)}ms` : '–', ok: L.tbt != null && L.tbt <= 200 },
                    { m: 'Speed index', v: s1(L.si), ok: L.si != null && L.si <= 3400 },
                    { m: 'Server response', v: L.ttfb != null ? `${Math.round(L.ttfb)}ms` : '–', ok: L.ttfb != null && L.ttfb <= 600 },
                  ];
                  if (crux.labScore != null) rows.push({ m: 'PageSpeed score', v: `${crux.labScore}/100`, ok: crux.labScore >= 90 });
                  return (
                    <>
                      <Table rows={rows} cols={[{ k: 'm', label: f ? 'Metric (p75, real users)' : 'Metric (homepage test)' }, { k: 'v', label: 'Value', right: true, render: (r) => <span className={r.ok ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>{r.v}</span> }]} />
                      {!f && <p className="text-[11px] text-gray-400 mt-1">Google has no real-user speed data for the site yet (not enough Chrome visitors), so these come from a PageSpeed test of the homepage.</p>}
                    </>
                  );
                })() : crux?.status === 'loading' ? <p className="text-xs text-gray-400">{crux.message}</p> : <SetupNote part={crux} what="Speed scores" steps={<span>Google PageSpeed did not answer; refresh later.</span>} />}
              </Card>
              <Card title="Errors">
                <Grid min={80}>
                  <Kpi label="404 hits" value={fmt(fp.errors.e404)} />
                  <Kpi label="410 hits" value={fmt(fp.errors.e410)} />
                  <Kpi label="Server errors" value={fmt(fp.errors.e5xx)} />
                </Grid>
                {fp.errors.top5xx?.length > 0 && <div className="mt-3"><p className="text-xs font-bold mb-1 text-red-600">Pages with server errors</p><Table rows={fp.errors.top5xx} cols={[{ k: 'path', label: 'Path' }, { k: 'value', label: 'Errors', right: true }]} limit={5} /></div>}
                <div className="mt-3"><p className="text-xs font-bold mb-1">Top 404 pages (visitors, not bots)</p><Table rows={fp.errors.top404} cols={[{ k: 'path', label: 'Path' }, { k: 'value', label: 'Hits', right: true }]} limit={5} /></div>
              </Card>
              <Card title="Deploy">
                <p className="text-[12px] text-gray-600">Commit <span className="font-mono">{data.deploy.commit || '–'}</span></p>
                <p className="text-[12px] text-gray-500 mt-1">{data.deploy.message || ''}</p>
                <p className="text-[11px] text-gray-400 mt-2">Top 410 pages:</p>
                <Table rows={fp.errors.top410} cols={[{ k: 'path', label: 'Path' }, { k: 'value', label: 'Hits', right: true }]} limit={5} />
              </Card>
            </div>
          </Section>

          {/* 18 setup */}
          <Section id="setup" n={18} title="Setup">
            <Card>
              <ul className="space-y-3 text-[13px]">
                <li className="flex gap-2">{data.setup.serviceAccountEmail ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                  <div><p className="font-bold">Server account</p><p className="text-gray-600">Add this email as a <b>Viewer</b> in Google Analytics (Admin → Property access management) and as a <b>Restricted</b> user in Search Console (Settings → Users and permissions):</p><p className="font-mono text-[12px] bg-gray-50 rounded-lg px-2 py-1 mt-1 inline-block select-all">{data.setup.serviceAccountEmail || 'not configured'}</p></div></li>
                <li className="flex gap-2">{gaOk ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                  <div><p className="font-bold">Google Analytics</p><p className="text-gray-600">{gaOk ? 'Connected.' : `Needs the email above added as a Viewer on the Halal Ottawa property. ${ga?.message || ''}`}</p></div></li>
                <li className="flex gap-2">{gscOk ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                  <div><p className="font-bold">Search Console</p><p className="text-gray-600">{gscOk ? `Connected (${gsc.site}).` : `Needs the email above added as a user. ${gsc?.message || ''}`}</p></div></li>
                <li className="flex gap-2">{bing?.status === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                  <div><p className="font-bold">Bing</p><p className="text-gray-600">{bing?.status === 'ok' ? 'Connected.' : 'In Bing Webmaster Tools, open Settings → API access → generate an API key, then paste it into Vercel as BING_WEBMASTER_API_KEY.'}</p></div></li>
                <li className="flex gap-2">{crux?.status === 'ok' ? <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                  <div><p className="font-bold">Speed scores</p><p className="text-gray-600">{crux?.status === 'ok' ? `Connected (${crux.source === 'crux' ? 'Chrome UX Report' : 'PageSpeed Insights'}).` : crux?.status === 'loading' ? 'Fetching from Google PageSpeed, refresh in a minute.' : 'Uses Google PageSpeed Insights, no key needed. It did not answer this time; it retries automatically.'}</p></div></li>
              </ul>
            </Card>
          </Section>
        </>
      )}
    </div>
  );
};
