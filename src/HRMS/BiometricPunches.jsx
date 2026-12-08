import React, { useState, useEffect, useCallback } from "react";
import {
  Fingerprint,
  RefreshCw,
  Search,
  Calendar,
  Clock,
  CreditCard,
  Users,
  Wifi,
  CheckCircle2,
  XCircle,
  User,
} from "lucide-react";
import apiService from "../services/api";

const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const fmtRelative = (v) => {
  if (!v) return "never";
  const mins = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.floor(hrs / 24)} day(s) ago`;
};

const StatCard = ({ icon: Icon, label, value, sub, tone }) => {
  const tones = {
    blue: "from-blue-50 to-white border-blue-200 text-blue-700",
    green: "from-emerald-50 to-white border-emerald-200 text-emerald-700",
    orange: "from-orange-50 to-white border-orange-200 text-orange-700",
    violet: "from-violet-50 to-white border-violet-200 text-violet-700",
  };
  const iconTones = {
    blue: "bg-blue-100 text-blue-600",
    green: "bg-emerald-100 text-emerald-600",
    orange: "bg-orange-100 text-orange-600",
    violet: "bg-violet-100 text-violet-600",
  };
  return (
    <div className={`rounded-2xl border bg-gradient-to-br p-4 shadow-sm ${tones[tone]}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
          {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
        </div>
        <div className={`rounded-xl p-2.5 ${iconTones[tone]}`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
};

// Avatar initials color (visual variety per name/card)
const AV = [
  "bg-indigo-100 text-indigo-700",
  "bg-emerald-100 text-emerald-700",
  "bg-orange-100 text-orange-700",
  "bg-violet-100 text-violet-700",
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
];

export default function BiometricPunches() {
  const [punches, setPunches] = useState([]);
  const [stats, setStats] = useState({ total: 0, today: 0, uniqueCards: 0, lastPunchAt: null });
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const ping = await apiService.pingBiometric();
      const st = await apiService.getBiometricStats();
      if (ping.success) {
        setTestResult({
          ok: true,
          message: `Connected to the CRM biometric service. ${st?.total ?? 0} punch(es) stored${st?.lastPunchAt ? `, last scan ${fmtRelative(st.lastPunchAt)}` : ""}.`,
        });
      } else {
        setTestResult({ ok: false, message: "Service responded but reported a problem." });
      }
    } catch (e) {
      const msg = e?.response?.data?.message || e?.message || "Could not reach the biometric service.";
      setTestResult({ ok: false, message: msg });
    } finally {
      setTesting(false);
    }
  };

  const fetchStats = useCallback(async () => {
    try {
      const res = await apiService.getBiometricStats();
      if (res.success) setStats(res);
    } catch (e) {
      console.error("biometric stats:", e);
    }
  }, []);

  const fetchPunches = useCallback(async (pageNum = 1, lim = limit) => {
    try {
      setLoading(true);
      const res = await apiService.getBiometricPunches({
        page: pageNum,
        limit: lim,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      if (res.success) {
        setPunches(res.punches || []);
        setTotalPages(res.totalPages || 1);
        setTotal(res.total || 0);
        setPage(res.page || pageNum);
      }
    } catch (e) {
      console.error("biometric punches:", e);
    } finally {
      setLoading(false);
    }
  }, [limit, search, from, to]);

  useEffect(() => {
    fetchStats();
    fetchPunches(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-refresh (near real-time) — every 30s, but only when the tab is visible
  // and the user is on page 1 with no active search/date filter, so it never
  // disrupts browsing/pagination. Cheap: tiny JSON on an always-on EC2 server.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fetchStats();
      const noFilters = !search && !from && !to;
      if (page === 1 && noFilters) fetchPunches(1);
    }, 30000);
    return () => clearInterval(id);
  }, [page, search, from, to, fetchStats, fetchPunches]);

  // Auto-refresh every 30s so punches appear without a manual refresh.
  // Stats always update; the list only auto-updates on page 1 with no active
  // search/date filter, so it never disrupts browsing or filtered views.
  useEffect(() => {
    const id = setInterval(() => {
      fetchStats();
      if (page === 1 && !search && !from && !to) {
        fetchPunches(1);
      }
    }, 30000);
    return () => clearInterval(id);
  }, [page, search, from, to, fetchStats, fetchPunches]);

  const handleSearch = () => { setPage(1); fetchPunches(1); fetchStats(); };
  const handleRefresh = () => { fetchStats(); fetchPunches(page); };
  const clearFilters = () => {
    setSearch(""); setFrom(""); setTo("");
    setTimeout(() => { setPage(1); fetchPunches(1); fetchStats(); }, 0);
  };
  const goToPage = (p) => { if (p < 1 || p > totalPages) return; fetchPunches(p); };
  const changeLimit = (n) => { setLimit(n); setPage(1); fetchPunches(1, n); };

  // page number window
  const pageNumbers = () => {
    const maxBtns = 5;
    let start = Math.max(1, page - 2);
    let end = Math.min(totalPages, start + maxBtns - 1);
    start = Math.max(1, end - maxBtns + 1);
    const arr = [];
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  };

  const startRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRow = (page - 1) * limit + punches.length;

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Fingerprint size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">Biometric Punches</h1>
          <p className="text-xs text-slate-500">
            Fingerprint scans synced from the attendance device
            {stats.lastPunchAt ? ` · last scan ${fmtRelative(stats.lastPunchAt)}` : ""}
          </p>
        </div>
        <button
          onClick={runTest}
          disabled={testing}
          className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
        >
          <Wifi size={14} className={testing ? "animate-pulse" : ""} /> {testing ? "Testing…" : "Test Connection"}
        </button>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {testResult && (
        <div className={`mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
          testResult.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
          {testResult.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <XCircle size={18} className="mt-0.5 shrink-0" />}
          <span>{testResult.message}</span>
        </div>
      )}

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Fingerprint} label="Total Punches" value={stats.total} tone="blue" />
        <StatCard icon={Clock} label="Today" value={stats.today} tone="green" />
        <StatCard icon={Users} label="Unique Cards" value={stats.uniqueCards} tone="violet" />
        <StatCard
          icon={Calendar}
          label="Last Scan"
          value={stats.lastPunchAt ? fmtRelative(stats.lastPunchAt) : "—"}
          sub={stats.lastPunchAt ? fmtDateTime(stats.lastPunchAt) : "no data yet"}
          tone="orange"
        />
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex-1 min-w-[220px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Search (name or card no)</label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
            <CreditCard size={15} className="text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder="e.g. 00000035 or name"
              className="w-full text-sm outline-none"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">From</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none" />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">To</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none" />
        </div>
        <button onClick={handleSearch}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          <Search size={15} /> Apply
        </button>
        {(search || from || to) && (
          <button onClick={clearFilters}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 w-12">#</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Card No</th>
                <th className="px-4 py-3">Punch Date / Time</th>
                <th className="px-4 py-3">Machine</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
              ) : punches.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                  No punches found. They appear here as the device syncs.
                </td></tr>
              ) : (
                punches.map((p, i) => {
                  const name = p.employeeName || p.employee?.name;
                  const initial = (name || p.cardNo || "?").trim().charAt(0).toUpperCase();
                  const av = AV[(p.cardNo ? p.cardNo.charCodeAt(p.cardNo.length - 1) : 0) % AV.length];
                  return (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 text-slate-400">{(page - 1) * limit + i + 1}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${av}`}>
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-800">{name || "Unmapped"}</div>
                            {p.empCode && <div className="text-[11px] text-slate-400">{p.empCode}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700">
                          {p.cardNo}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{fmtDateTime(p.punchAt)}</td>
                      <td className="px-4 py-3 text-slate-600">{p.machineNo}</td>
                      <td className="px-4 py-3">
                        {p.processed ? (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">PROCESSED</span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">RAW</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination - Product Master style */}
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <p className="text-xs text-slate-500">
              Showing <span className="font-semibold text-slate-700">{startRow}</span> to{" "}
              <span className="font-semibold text-slate-700">{endRow}</span> of{" "}
              <span className="font-semibold text-slate-700">{total}</span>
            </p>
            <select
              value={limit}
              onChange={(e) => changeLimit(Number(e.target.value))}
              className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 outline-none"
            >
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <PageBtn disabled={page <= 1} onClick={() => goToPage(1)} title="First">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>
            </PageBtn>
            <PageBtn disabled={page <= 1} onClick={() => goToPage(page - 1)} title="Previous">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
            </PageBtn>
            {pageNumbers().map((n) => (
              <button
                key={n}
                onClick={() => goToPage(n)}
                className={`min-w-[32px] rounded-lg px-2 py-1.5 text-xs font-semibold ${
                  n === page ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {n}
              </button>
            ))}
            <PageBtn disabled={page >= totalPages} onClick={() => goToPage(page + 1)} title="Next">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
            </PageBtn>
            <PageBtn disabled={page >= totalPages} onClick={() => goToPage(totalPages)} title="Last">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 17l5-5-5-5M6 17l5-5-5-5"/></svg>
            </PageBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

const PageBtn = ({ disabled, onClick, title, children }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    className="flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40 hover:bg-slate-50"
  >
    {children}
  </button>
);
