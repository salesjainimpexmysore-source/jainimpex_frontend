import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Store, MapPin, Clock, RefreshCw, Search, Calendar, User, Timer, CheckCircle2, Map,
} from "lucide-react";
import apiService from "../services/api";
import { mapsHelpers, MAP_CONFIG } from "../config/maps.config";

const fmtTime = (v) => v ? new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }) : "—";
const fmtDur = (m) => {
  if (!m) return "—";
  const h = Math.floor(m / 60), mm = m % 60;
  return h ? `${h}h ${mm}m` : `${mm}m`;
};

// Custom SVG "shop" pin marker for dealer locations
const DEALER_PIN_SVG =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38">
       <path d="M15 0C6.7 0 0 6.6 0 14.8 0 25.9 15 38 15 38s15-12.1 15-23.2C30 6.6 23.3 0 15 0z" fill="#0ea5e9"/>
       <circle cx="15" cy="14.5" r="10.5" fill="#fff"/>
       <path d="M8 9.5h14l1 3.2c.2.7-.3 1.4-1 1.4-.7 0-1.3-.6-1.3-1.3 0 .7-.6 1.3-1.3 1.3s-1.3-.6-1.3-1.3c0 .7-.6 1.3-1.4 1.3-.7 0-1.3-.6-1.3-1.3 0 .7-.6 1.3-1.3 1.3S12 13 12 12.3c0 .7-.6 1.3-1.3 1.3s-1.3-.6-1.3-1.3c0 .7-.6 1.3-1.3 1.3-.7 0-1.2-.7-1-1.4L8 9.5z" fill="#0ea5e9"/>
       <rect x="9.5" y="14.5" width="11" height="6.5" rx="0.5" fill="#0ea5e9"/>
       <rect x="13" y="16.5" width="4" height="4.5" fill="#fff"/>
     </svg>`
  );

const StatusBadge = ({ s }) => (
  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
    s === "completed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
    {s === "completed" ? "Completed" : "In progress"}
  </span>
);

const PageBtn = ({ disabled, onClick, title, children }) => (
  <button onClick={onClick} disabled={disabled} title={title}
    className="flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 disabled:opacity-40 hover:bg-slate-50">
    {children}
  </button>
);

export default function DealerVisitsViewer() {
  const [visits, setVisits] = useState([]);
  const [salesExecs, setSalesExecs] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState("");
  const [seFilter, setSeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [showMap, setShowMap] = useState(true);
  const [allDealers, setAllDealers] = useState([]);
  const [showDealers, setShowDealers] = useState(true);
  const limit = 10;

  const mapDivRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const visitMarkersRef = useRef([]);
  const dealerMarkersRef = useRef([]);

  const fetchVisits = useCallback(async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem('token');
      if (!token) { alert("Please login first"); setLoading(false); return; }
      const res = await fetch(
        `${apiService.axios.defaults.baseURL}/se/dealer-visits/all?date=${date}&limit=500`,
        { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
      const data = await res.json();
      if (res.ok && data.success) setVisits(data.data || []);
      else alert(data.message || "Failed to load dealer visits");
    } catch (e) {
      console.error(e);
      alert("Failed to load dealer visits");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { fetchVisits(); }, [fetchVisits]);

  // Load sales executives for the filter dropdown
  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.getUsers({ role: "sales_executive", limit: 200 });
        if (res.success) setSalesExecs(res.users || []);
      } catch (e) { console.error("se list", e); }
    })();
    // Load all dealers (for plotting their shops on the map)
    (async () => {
      try {
        const res = await apiService.getDealers({ limit: 5000 });
        if (res.success) {
          const withCoords = (res.dealers || []).filter(
            (d) => d.location?.coordinates?.lat && d.location?.coordinates?.lng
          );
          setAllDealers(withCoords);
        }
      } catch (e) { console.error("dealers list", e); }
    })();
  }, []);

  const filtered = visits.filter((v) => {
    const t = search.toLowerCase();
    const matchSearch = !t ||
      v.salesExecutive?.name?.toLowerCase().includes(t) ||
      v.dealer?.name?.toLowerCase().includes(t) ||
      v.dealer?.shopName?.toLowerCase().includes(t);
    const matchSE = seFilter === "all" || v.salesExecutive?._id === seFilter;
    const matchStatus = statusFilter === "all" || v.status === statusFilter;
    return matchSearch && matchSE && matchStatus;
  });

  const totalVisits = filtered.length;
  const completed = filtered.filter((v) => v.status === "completed").length;
  const totalMin = filtered.reduce((s, v) => s + (v.durationMin || 0), 0);
  const uniqueSE = new Set(filtered.map((v) => v.salesExecutive?._id).filter(Boolean)).size;

  const totalPages = Math.max(1, Math.ceil(totalVisits / limit));
  const pageData = filtered.slice((page - 1) * limit, page * limit);
  useEffect(() => { setPage(1); }, [search, date, seFilter, statusFilter]);

  // ── Initialize the map once (runs even with no visits, so dealers can show) ──
  useEffect(() => {
    if (!showMap) return;
    let cancelled = false;
    (async () => {
      try {
        const maps = await mapsHelpers.loadGoogleMapsScript();
        if (cancelled || !mapDivRef.current || mapInstanceRef.current) return;
        // center: first visit coord, else first dealer, else Bengaluru
        let center = { lat: 12.9716, lng: 77.5946 };
        const fv = filtered.find((v) => v.inLocation?.coordinates?.some(Boolean) || v.outLocation?.coordinates?.some(Boolean));
        if (fv) {
          const c = fv.inLocation?.coordinates?.some(Boolean) ? fv.inLocation.coordinates : fv.outLocation.coordinates;
          center = { lat: c[1], lng: c[0] };
        } else if (allDealers[0]) {
          center = { lat: allDealers[0].location.coordinates.lat, lng: allDealers[0].location.coordinates.lng };
        }
        mapInstanceRef.current = new maps.Map(mapDivRef.current, {
          center, zoom: 12, ...(MAP_CONFIG?.MAP_OPTIONS || {}),
        });
      } catch (e) { console.error("map init", e); }
    })();
    return () => { cancelled = true; };
  }, [showMap, allDealers]);

  // ── Render Google Map with visit markers (uses shared JS API loader) ──
  useEffect(() => {
    if (!showMap) return;
    let cancelled = false;

    const markerData = [];
    filtered.forEach((v) => {
      const inC = v.inLocation?.coordinates;
      const outC = v.outLocation?.coordinates;
      if (inC && (inC[0] || inC[1])) markerData.push({ lat: inC[1], lng: inC[0], type: "in", dealer: v.dealer?.name || "—", se: v.salesExecutive?.name || "", time: fmtTime(v.checkInAt) });
      if (outC && (outC[0] || outC[1])) markerData.push({ lat: outC[1], lng: outC[0], type: "out", dealer: v.dealer?.name || "—", se: v.salesExecutive?.name || "", time: fmtTime(v.checkOutAt) });
    });

    (async () => {
      try {
        const maps = await mapsHelpers.loadGoogleMapsScript();
        if (cancelled || !mapInstanceRef.current) return;
        const map = mapInstanceRef.current;

        // clear old markers
        visitMarkersRef.current.forEach((m) => m.setMap(null));
        visitMarkersRef.current = [];

        if (markerData.length === 0) return;

        const bounds = new maps.LatLngBounds();
        markerData.forEach((m) => {
          const pos = { lat: m.lat, lng: m.lng };
          const marker = new maps.Marker({
            position: pos,
            map,
            title: `${m.dealer} (${m.type === "in" ? "Arrival" : "Leave"})`,
            icon: {
              path: maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: m.type === "in" ? "#1D9E75" : "#E24B4A",
              fillOpacity: 1,
              strokeColor: "#fff",
              strokeWeight: 2,
            },
            zIndex: 5,
          });
          const info = new maps.InfoWindow({
            content: `<div style="padding:4px 8px;font-size:12px;max-width:200px;">
              <strong>${m.dealer}</strong><br/>
              <span style="color:#64748b">${m.type === "in" ? "Arrived" : "Left"} ${m.time}</span><br/>
              <span style="color:#94a3b8;font-size:11px">${m.se}</span>
            </div>`,
          });
          marker.addListener("click", () => info.open(map, marker));
          visitMarkersRef.current.push(marker);
          bounds.extend(pos);
        });

        if (markerData.length > 1) map.fitBounds(bounds);
        else { map.setCenter({ lat: markerData[0].lat, lng: markerData[0].lng }); map.setZoom(15); }
      } catch (e) {
        console.error("map load", e);
      }
    })();

    return () => { cancelled = true; };
  }, [filtered, showMap]);

  // ── Render all dealer shop markers (custom SVG pin) ──
  useEffect(() => {
    if (!showMap) return;
    let cancelled = false;
    (async () => {
      try {
        const maps = await mapsHelpers.loadGoogleMapsScript();
        if (cancelled || !mapInstanceRef.current) return;
        const map = mapInstanceRef.current;

        // clear old dealer markers
        dealerMarkersRef.current.forEach((m) => m.setMap(null));
        dealerMarkersRef.current = [];

        if (!showDealers) return;

        allDealers.forEach((d) => {
          const lat = d.location.coordinates.lat;
          const lng = d.location.coordinates.lng;
          const marker = new maps.Marker({
            position: { lat, lng },
            map,
            title: d.name,
            icon: {
              url: DEALER_PIN_SVG,
              scaledSize: new maps.Size(28, 35),
              anchor: new maps.Point(14, 35),
            },
            zIndex: 1,
          });
          const info = new maps.InfoWindow({
            content: `<div style="padding:4px 8px;font-size:12px;max-width:220px;">
              <strong>${d.name}</strong>${d.code ? ` <span style="color:#94a3b8">(${d.code})</span>` : ""}<br/>
              <span style="color:#64748b">${d.location.formattedAddress || d.city || d.address || ""}</span>
            </div>`,
          });
          marker.addListener("click", () => info.open(map, marker));
          dealerMarkersRef.current.push(marker);
        });
      } catch (e) {
        console.error("dealer markers", e);
      }
    })();
    return () => { cancelled = true; };
  }, [allDealers, showDealers, showMap]);

  const pageNumbers = () => {
    let start = Math.max(1, page - 2);
    let end = Math.min(totalPages, start + 4);
    start = Math.max(1, end - 4);
    const arr = [];
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  };

  // Pan/zoom OUR in-page map to the given location (not open external maps)
  const focusOnMap = (loc) => {
    if (!loc?.coordinates) return;
    const [lng, lat] = loc.coordinates;
    if (!lat && !lng) return;
    setShowMap(true);
    const map = mapInstanceRef.current;
    if (map && window.google?.maps) {
      map.panTo({ lat, lng });
      map.setZoom(17);
      // brief bounce highlight: drop a temporary marker
      const hl = new window.google.maps.Marker({
        position: { lat, lng },
        map,
        animation: window.google.maps.Animation.BOUNCE,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 11,
          fillColor: "#6366f1",
          fillOpacity: 0.35,
          strokeColor: "#6366f1",
          strokeWeight: 2,
        },
        zIndex: 9999,
      });
      setTimeout(() => hl.setMap(null), 2200);
      // scroll map into view on small screens
      mapDivRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  return (
    <div className="w-full px-3 py-3">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-100">
          <Store size={18} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-base font-bold text-slate-900">Dealer Visits</h1>
          <p className="text-[11px] text-slate-500">Shop-to-shop arrival & leave punches by sales executives</p>
        </div>
        <button onClick={fetchVisits}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Stats */}
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="rounded-lg border-l-4 border-l-indigo-500 border border-slate-200 bg-white p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Visits</p>
          <p className="mt-0.5 text-base font-bold text-slate-800">{totalVisits}</p>
        </div>
        <div className="rounded-lg border-l-4 border-l-emerald-500 border border-slate-200 bg-white p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-400">Completed</p>
          <p className="mt-0.5 text-base font-bold text-slate-800">{completed}</p>
        </div>
        <div className="rounded-lg border-l-4 border-l-violet-500 border border-slate-200 bg-white p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-400">Sales Execs</p>
          <p className="mt-0.5 text-base font-bold text-slate-800">{uniqueSE}</p>
        </div>
        <div className="rounded-lg border-l-4 border-l-amber-500 border border-slate-200 bg-white p-2.5">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Time</p>
          <p className="mt-0.5 text-base font-bold text-slate-800">{fmtDur(totalMin)}</p>
        </div>
      </div>

      {/* ── Filters (full width) ── */}
      <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">Search</label>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5">
            <Search size={14} className="text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Dealer or executive…" className="w-full text-xs outline-none" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">Sales Executive</label>
          <select value={seFilter} onChange={(e) => setSeFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none">
            <option value="all">All Executives</option>
            {salesExecs.map((se) => <option key={se._id} value={se._id}>{se.name}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">Status</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none">
            <option value="all">All</option>
            <option value="completed">Completed</option>
            <option value="in-progress">In progress</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-500">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none" />
        </div>
      </div>

      {/* ── Two-column: table (left) + map (right) ── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT: table */}
        <div className="xl:col-span-7">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 w-10">#</th>
                    <th className="px-3 py-2.5">Sales Executive</th>
                    <th className="px-3 py-2.5">Dealer</th>
                    <th className="px-3 py-2.5">Arrived</th>
                    <th className="px-3 py-2.5">Left</th>
                    <th className="px-3 py-2.5">Duration</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Loc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">Loading…</td></tr>
                  ) : pageData.length === 0 ? (
                    <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">No dealer visits match these filters.</td></tr>
                  ) : pageData.map((v, i) => (
                    <tr key={v._id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 text-slate-400">{(page - 1) * limit + i + 1}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <User size={12} className="text-slate-400" />
                          <span className="font-semibold text-slate-800">{v.salesExecutive?.name || "—"}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800">{v.dealer?.name || v.dealer?.shopName || "—"}</div>
                        {v.purpose && <div className="text-[10px] text-slate-400">{v.purpose}</div>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{fmtTime(v.checkInAt)}</td>
                      <td className="px-3 py-2.5 text-slate-600">{fmtTime(v.checkOutAt)}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{fmtDur(v.durationMin)}</td>
                      <td className="px-3 py-2.5"><StatusBadge s={v.status} /></td>
                      <td className="px-3 py-2.5">
                        <div className="flex gap-1">
                          {v.inLocation?.coordinates?.some(Boolean) && (
                            <button onClick={() => focusOnMap(v.inLocation)} title="Show arrival on map"
                              className="rounded-md bg-emerald-50 p-1 text-emerald-600 hover:bg-emerald-100"><MapPin size={13} /></button>
                          )}
                          {v.outLocation?.coordinates?.some(Boolean) && (
                            <button onClick={() => focusOnMap(v.outLocation)} title="Show leave on map"
                              className="rounded-md bg-rose-50 p-1 text-rose-600 hover:bg-rose-100"><MapPin size={13} /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-slate-500">
                Showing <span className="font-semibold text-slate-700">{totalVisits === 0 ? 0 : (page - 1) * limit + 1}</span> to{" "}
                <span className="font-semibold text-slate-700">{Math.min(page * limit, totalVisits)}</span> of{" "}
                <span className="font-semibold text-slate-700">{totalVisits}</span>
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
                    className={`min-w-[30px] rounded-lg px-2 py-1 text-[11px] font-semibold ${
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

        {/* RIGHT: sticky wider map */}
        <div className="xl:col-span-5">
          <div className="xl:sticky xl:top-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <MapPin size={13} className="text-indigo-500" /> Visit Locations
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setShowDealers((p) => !p)}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                    showDealers ? "bg-sky-100 text-sky-700" : "bg-slate-100 text-slate-500"}`}>
                  <Store size={11} /> Dealers ({allDealers.length})
                </button>
                <span className="text-[10px] text-slate-400">🟢 In · 🔴 Out</span>
              </div>
            </div>
            {(() => {
              const hasVisitCoords = filtered.some((v) =>
                (v.inLocation?.coordinates && (v.inLocation.coordinates[0] || v.inLocation.coordinates[1])) ||
                (v.outLocation?.coordinates && (v.outLocation.coordinates[0] || v.outLocation.coordinates[1]))
              );
              if (!hasVisitCoords && allDealers.length === 0) return (
                <div className="flex h-[400px] flex-col items-center justify-center text-sm text-slate-400">
                  <MapPin size={24} className="mb-2 text-slate-300" />
                  No location data yet.
                </div>
              );
              return <div ref={mapDivRef} className="w-full h-[450px] xl:h-[600px]" />;
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
