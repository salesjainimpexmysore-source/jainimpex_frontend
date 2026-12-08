import React, { useState, useEffect, useMemo } from "react";
import {
  Users, MapPin, Route, Store, Search, RefreshCw, ChevronDown, ChevronRight, Filter,
} from "lucide-react";
import apiService from "../services/api";

const fmtCount = (n) => n.toLocaleString("en-IN");

const Badge = ({ text, color = "slate" }) => {
  const map = {
    slate: "bg-slate-100 text-slate-600",
    indigo: "bg-indigo-100 text-indigo-700",
    emerald: "bg-emerald-100 text-emerald-700",
    violet: "bg-violet-100 text-violet-700",
    amber: "bg-amber-100 text-amber-700",
    rose: "bg-rose-100 text-rose-700",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${map[color] || map.slate}`}>{text}</span>;
};

const PageBtn = ({ disabled, onClick, title, children }) => (
  <button onClick={onClick} disabled={disabled} title={title}
    className="flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40 hover:bg-slate-50">
    {children}
  </button>
);

export default function SEDealerAssignment() {
  const [salesExecs, setSalesExecs] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSE, setSelectedSE] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedSE, setExpandedSE] = useState(null);
  const [page, setPage] = useState(1);
  const limit = 20;

  const load = async () => {
    setLoading(true);
    try {
      const [usersRes, dealersRes] = await Promise.all([
        apiService.getUsers({ role: "sales_executive", limit: 200 }),
        apiService.getDealers({ limit: 5000 }),
      ]);
      if (usersRes.success) setSalesExecs(usersRes.users || []);
      if (dealersRes.success) setDealers(dealersRes.dealers || []);
    } catch (e) {
      console.error("load assignment data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Group dealers by SE
  const seMap = useMemo(() => {
    const map = {};
    // init all SEs
    salesExecs.forEach((se) => { map[se._id] = { se, dealers: [] }; });
    map["_unassigned"] = { se: { _id: "_unassigned", name: "Unassigned" }, dealers: [] };

    dealers.forEach((d) => {
      const seId = typeof d.salesExecutiveId === "object"
        ? d.salesExecutiveId?._id
        : d.salesExecutiveId;
      if (seId && map[seId]) map[seId].dealers.push(d);
      else map["_unassigned"].dealers.push(d);
    });
    return map;
  }, [salesExecs, dealers]);

  // Filter dealers for selected SE
  const filteredDealers = useMemo(() => {
    let list = [];
    if (selectedSE === "all") {
      list = dealers;
    } else {
      list = seMap[selectedSE]?.dealers || [];
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((d) =>
        d.name?.toLowerCase().includes(q) ||
        d.code?.toLowerCase().includes(q) ||
        d.city?.toLowerCase().includes(q) ||
        (typeof d.regionId === "object" ? d.regionId?.name : "")?.toLowerCase().includes(q) ||
        (typeof d.routeId === "object" ? d.routeId?.name : "")?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [selectedSE, dealers, seMap, search]);

  const totalPages = Math.max(1, Math.ceil(filteredDealers.length / limit));
  const pageData = filteredDealers.slice((page - 1) * limit, page * limit);
  useEffect(() => { setPage(1); }, [selectedSE, search]);

  const pageNumbers = () => {
    let s = Math.max(1, page - 2), e = Math.min(totalPages, s + 4);
    s = Math.max(1, e - 4);
    const arr = [];
    for (let i = s; i <= e; i++) arr.push(i);
    return arr;
  };

  // Stats
  const totalAssigned = dealers.filter((d) => {
    const seId = typeof d.salesExecutiveId === "object" ? d.salesExecutiveId?._id : d.salesExecutiveId;
    return !!seId;
  }).length;
  const totalUnassigned = dealers.length - totalAssigned;

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Users size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">SE Dealer Assignment</h1>
          <p className="text-xs text-slate-500">View which dealers are assigned to each sales executive, with route & region</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total Dealers</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">{fmtCount(dealers.length)}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Assigned</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{fmtCount(totalAssigned)}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Unassigned</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{fmtCount(totalUnassigned)}</p>
        </div>
        <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Sales Executives</p>
          <p className="mt-1 text-2xl font-bold text-violet-700">{salesExecs.length}</p>
        </div>
      </div>

      {/* SE Quick Cards */}
      <div className="mb-4 flex flex-wrap gap-2">
        <button onClick={() => setSelectedSE("all")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${selectedSE === "all" ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
          All ({fmtCount(dealers.length)})
        </button>
        {Object.entries(seMap).map(([id, { se, dealers: dList }]) => (
          <button key={id} onClick={() => setSelectedSE(id)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${selectedSE === id ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
            {se.name} ({dList.length})
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex-1 min-w-[220px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Search dealer / region / route</label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
            <Search size={15} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. dealer name, region, route…" className="w-full text-sm outline-none" />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 w-12">#</th>
                <th className="px-4 py-3">Dealer</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Region</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Assigned SE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
              ) : pageData.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-slate-400">No dealers found.</td></tr>
              ) : pageData.map((d, i) => {
                const region = typeof d.regionId === "object" ? d.regionId : null;
                const route = typeof d.routeId === "object" ? d.routeId : null;
                const se = typeof d.salesExecutiveId === "object" ? d.salesExecutiveId : null;
                return (
                  <tr key={d._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-400">{(page - 1) * limit + i + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Store size={14} className="text-indigo-400" />
                        <div>
                          <div className="font-semibold text-slate-800">{d.name}</div>
                          {d.code && <div className="text-[11px] text-slate-400">{d.code}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{d.city || "—"}</td>
                    <td className="px-4 py-3">
                      {region ? (
                        <div className="flex items-center gap-1.5">
                          <MapPin size={13} className="text-emerald-500" />
                          <span className="text-slate-700">{region.name}</span>
                          {region.code && <span className="text-[10px] text-slate-400">({region.code})</span>}
                        </div>
                      ) : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {route ? (
                        <div className="flex items-center gap-1.5">
                          <Route size={13} className="text-violet-500" />
                          <span className="text-slate-700">{route.name}</span>
                          {route.code && <span className="text-[10px] text-slate-400">({route.code})</span>}
                        </div>
                      ) : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {se ? (
                        <Badge text={se.name} color="indigo" />
                      ) : (
                        <Badge text="Unassigned" color="rose" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination — Product Master style */}
        <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-500">
            Showing <span className="font-semibold text-slate-700">{filteredDealers.length === 0 ? 0 : (page - 1) * limit + 1}</span> to{" "}
            <span className="font-semibold text-slate-700">{Math.min(page * limit, filteredDealers.length)}</span> of{" "}
            <span className="font-semibold text-slate-700">{filteredDealers.length}</span>
          </p>
          <div className="flex items-center gap-1">
            <PageBtn disabled={page <= 1} onClick={() => setPage(1)} title="First">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>
            </PageBtn>
            <PageBtn disabled={page <= 1} onClick={() => setPage(page - 1)} title="Previous">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg>
            </PageBtn>
            {pageNumbers().map((n) => (
              <button key={n} onClick={() => setPage(n)}
                className={`min-w-[32px] rounded-lg px-2 py-1.5 text-xs font-semibold ${
                  n === page ? "bg-indigo-600 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                {n}
              </button>
            ))}
            <PageBtn disabled={page >= totalPages} onClick={() => setPage(page + 1)} title="Next">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
            </PageBtn>
            <PageBtn disabled={page >= totalPages} onClick={() => setPage(totalPages)} title="Last">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M13 17l5-5-5-5M6 17l5-5-5-5"/></svg>
            </PageBtn>
          </div>
        </div>
      </div>
    </div>
  );
}
