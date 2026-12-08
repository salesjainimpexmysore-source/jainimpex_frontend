import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  UserX, Calendar, RefreshCw, CheckCircle2, XCircle, AlertTriangle,
  IndianRupee, Search, Filter, Users, Building2, X as XIcon,
} from "lucide-react";
import apiService from "../services/api";

const baseURL = () => apiService.axios.defaults.baseURL;
const token = () => sessionStorage.getItem("token");

const fmtMoney = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const istTodayYMD = () => new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
const shiftYMD = (ymd, days) => {
  const date = new Date(`${ymd}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const monthLastYMD = (year, month) =>
  new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

export default function AbsentReview() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusTab, setStatusTab] = useState("pending"); // pending | actioned | all
  const [reasons, setReasons] = useState([]);
  const [defaultMultiplier, setDefaultMultiplier] = useState(1);

  // Filters
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("all");    // employee _id
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");        // pending/auto_paid/excused/unexcused (client-side)
  const [activePreset, setActivePreset] = useState("allPending");

  // Action modal state
  const [modal, setModal] = useState(null); // { record, type: 'excuse'|'unexcuse' }
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [multiplier, setMultiplier] = useState(1);
  const [confirmStep, setConfirmStep] = useState(0); // for paid double-confirm
  const [submitting, setSubmitting] = useState(false);

  const fetchReasons = async () => {
    try {
      const res = await fetch(`${baseURL()}/absent-review/reasons`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json();
      if (data.success) {
        setReasons(data.reasons || []);
        setDefaultMultiplier(data.defaultMultiplier ?? 1);
      }
    } catch { /* reason presets are optional; defaults remain available */ }
  };

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      let url = `${baseURL()}/absent-review?status=${statusTab}`;
      if (fromDate) url += `&from=${fromDate}`;
      if (toDate) url += `&to=${toDate}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await res.json();
      if (data.success) {
        setRecords(data.records || []);
        setDefaultMultiplier(data.defaultMultiplier ?? 1);
      }
    } catch (e) {
      console.error("fetch absent review", e);
    } finally {
      setLoading(false);
    }
  }, [statusTab, fromDate, toDate]);

  useEffect(() => { fetchReasons(); }, []);
  useEffect(() => {
    if (statusTab !== "pending" && activePreset === "allPending") setActivePreset("thisMonth");
  }, [statusTab, activePreset]);
  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  // ── Quick date presets ──
  const applyPreset = (preset) => {
    setActivePreset(preset);
    const today = istTodayYMD();
    const yesterday = shiftYMD(today, -1);
    const [year, month] = today.split("-").map(Number);
    if (preset === "allPending") {
      setFromDate(""); setToDate("");
    } else if (preset === "thisMonth") {
      setFromDate(`${today.slice(0, 7)}-01`); setToDate(yesterday);
    } else if (preset === "lastMonth") {
      const previousMonth = month === 1 ? 12 : month - 1;
      const previousYear = month === 1 ? year - 1 : year;
      setFromDate(`${previousYear}-${String(previousMonth).padStart(2, "0")}-01`);
      setToDate(monthLastYMD(previousYear, previousMonth));
    } else if (preset === "yesterday") {
      setFromDate(yesterday); setToDate(yesterday);
    } else if (preset === "last7") {
      setFromDate(shiftYMD(yesterday, -6)); setToDate(yesterday);
    }
  };

  const onMonthChange = (val) => {
    // val = "YYYY-MM"
    setActivePreset("custom");
    if (!val) { setFromDate(""); setToDate(""); return; }
    const [year, month] = val.split("-").map(Number);
    const monthStart = `${val}-01`;
    const monthEnd = monthLastYMD(year, month);
    const yesterday = shiftYMD(istTodayYMD(), -1);
    setFromDate(monthStart);
    setToDate(monthEnd < yesterday ? monthEnd : yesterday);
  };

  const clearFilters = () => {
    setSearch(""); setFromDate(""); setToDate("");
    setEmployeeFilter("all"); setDepartmentFilter("all"); setReviewFilter("all");
    setActivePreset(statusTab === "pending" ? "allPending" : "thisMonth");
  };

  const openModal = (record, type) => {
    setModal({ record, type });
    setReason("");
    setCustomReason("");
    // Pending attendance rows carry a legacy schema default of 1×. The review
    // must start from the company setting; the reviewer can then override it.
    setMultiplier(defaultMultiplier ?? 1);
    setConfirmStep(0);
  };

  const closeModal = () => {
    setModal(null);
    setReason("");
    setCustomReason("");
    setConfirmStep(0);
    setSubmitting(false);
  };

  const effectiveReason = () => (reason === "__other__" ? customReason.trim() : reason);

  const submitExcuse = async () => {
    const r = effectiveReason();
    if (!r) { alert("Please select or enter a reason"); return; }
    // Double confirmation for paid leave
    if (confirmStep === 0) { setConfirmStep(1); return; }

    setSubmitting(true);
    try {
      const res = await fetch(`${baseURL()}/absent-review/${modal.record._id}/excuse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ reason: r }),
      });
      const data = await res.json();
      if (data.success) { closeModal(); fetchRecords(); }
      else alert(data.message || "Failed");
    } catch { alert("Request failed"); }
    finally { setSubmitting(false); }
  };

  const submitUnexcuse = async () => {
    const r = effectiveReason();
    if (!r) { alert("Please select or enter a reason"); return; }
    const multiplierText = String(multiplier ?? "").trim();
    if (!multiplierText || !Number.isFinite(Number(multiplierText)) || Number(multiplierText) <= 0) {
      alert("Enter a deduction multiplier greater than 0"); return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${baseURL()}/absent-review/${modal.record._id}/unexcuse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ reason: r, multiplier: Number(multiplier) }),
      });
      const data = await res.json();
      if (data.success) { closeModal(); fetchRecords(); }
      else alert(data.message || "Failed");
    } catch { alert("Request failed"); }
    finally { setSubmitting(false); }
  };

  const reviewBadge = (rs) => {
    const map = {
      pending: "bg-amber-100 text-amber-700 border-amber-200",
      auto_paid: "bg-emerald-100 text-emerald-700 border-emerald-200",
      excused: "bg-blue-100 text-blue-700 border-blue-200",
      unexcused: "bg-rose-100 text-rose-700 border-rose-200",
    };
    const label = {
      pending: "Pending Review",
      auto_paid: "Auto Paid Leave",
      excused: "Paid Leave",
      unexcused: "Unpaid Leave",
    };
    return (
      <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${map[rs] || "bg-slate-100 text-slate-600"}`}>
        {label[rs] || rs}
      </span>
    );
  };

  // Distinct employees + departments present in the current result set (for dropdowns)
  const employeeOptions = useMemo(() => {
    const map = new Map();
    records.forEach((r) => { if (r.employee?._id) map.set(r.employee._id, r.employee.name || "Unknown"); });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [records]);

  const departmentOptions = useMemo(() => {
    const set = new Set();
    records.forEach((r) => { if (r.employee?.department) set.add(r.employee.department); });
    return Array.from(set).sort();
  }, [records]);

  const filtered = records.filter((r) => {
    // search
    if (search) {
      const q = search.toLowerCase();
      const ok = (r.employee?.name || "").toLowerCase().includes(q) ||
                 (r.employee?.empId || "").toLowerCase().includes(q);
      if (!ok) return false;
    }
    // employee
    if (employeeFilter !== "all" && r.employee?._id !== employeeFilter) return false;
    // department
    if (departmentFilter !== "all" && r.employee?.department !== departmentFilter) return false;
    // review status
    if (reviewFilter !== "all" && r.reviewStatus !== reviewFilter) return false;
    return true;
  });

  // Summary counts (over the loaded window, before client filters)
  const counts = useMemo(() => {
    const c = { total: records.length, pending: 0, excused: 0, unexcused: 0, autoPaid: 0 };
    records.forEach((r) => {
      if (r.reviewStatus === "pending") c.pending++;
      else if (r.reviewStatus === "excused") c.excused++;
      else if (r.reviewStatus === "unexcused") c.unexcused++;
      else if (r.reviewStatus === "auto_paid") c.autoPaid++;
    });
    return c;
  }, [records]);

  const activeFilterCount =
    (search ? 1 : 0) + (employeeFilter !== "all" ? 1 : 0) +
    (departmentFilter !== "all" ? 1 : 0) + (reviewFilter !== "all" ? 1 : 0) +
    (fromDate || toDate ? 1 : 0);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-5 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-100 rounded-lg">
              <UserX size={20} className="text-rose-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Absent Review</h1>
              <p className="text-xs text-slate-500">Only completed days through yesterday are shown. Each absence stays reviewable for a rolling 15-day window; older pending records automatically become Unexcused (Unpaid).</p>
            </div>
          </div>
          <button onClick={fetchRecords} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 shadow-sm">
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="rounded-xl border border-amber-200 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Pending Review</p>
            <p className="text-2xl font-bold text-amber-600">{counts.pending}</p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Excused (Paid)</p>
            <p className="text-2xl font-bold text-blue-600">{counts.excused}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Unexcused (Unpaid)</p>
            <p className="text-2xl font-bold text-rose-600">{counts.unexcused}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-white p-3 shadow-sm">
            <p className="text-[10px] font-bold uppercase text-slate-400">Auto Paid Leave</p>
            <p className="text-2xl font-bold text-emerald-600">{counts.autoPaid}</p>
          </div>
        </div>

        {/* Status tabs + quick presets */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {[
              { k: "pending", label: "Pending" },
              { k: "actioned", label: "Actioned" },
              { k: "all", label: "All" },
            ].map((t) => (
              <button key={t.k} onClick={() => setStatusTab(t.k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${statusTab === t.k ? "bg-white text-rose-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1 flex-wrap">
            {[
              ...(statusTab === "pending" ? [{ k: "allPending", label: "Review Window (15 Days)" }] : []),
              { k: "thisMonth", label: "This Month" },
              { k: "lastMonth", label: "Last Month" },
              { k: "last7", label: "Last 7 Days" },
              { k: "yesterday", label: "Yesterday" },
            ].map((p) => (
              <button key={p.k} onClick={() => applyPreset(p.k)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors ${activePreset === p.k ? "bg-rose-600 text-white border-rose-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Full filter bar */}
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 uppercase">
              <Filter size={13} /> Filters
            </span>

            {/* Month picker */}
            <div className="flex items-center gap-1.5 text-xs">
              <Calendar size={14} className="text-slate-400" />
              <input type="month" onChange={(e) => onMonthChange(e.target.value)}
                className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none" />
            </div>

            {/* Custom date range */}
            <div className="flex items-center gap-1.5 text-xs">
              <input type="date" value={fromDate} max={shiftYMD(istTodayYMD(), -1)} onChange={(e) => { setActivePreset("custom"); setFromDate(e.target.value); }}
                className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none" />
              <span className="text-slate-400">→</span>
              <input type="date" value={toDate} max={shiftYMD(istTodayYMD(), -1)} onChange={(e) => { setActivePreset("custom"); setToDate(e.target.value); }}
                className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none" />
            </div>

            {/* Employee dropdown */}
            <div className="flex items-center gap-1.5 text-xs">
              <Users size={14} className="text-slate-400" />
              <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}
                className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none max-w-[160px]">
                <option value="all">All Employees</option>
                {employeeOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>

            {/* Department dropdown */}
            <div className="flex items-center gap-1.5 text-xs">
              <Building2 size={14} className="text-slate-400" />
              <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none max-w-[150px]">
                <option value="all">All Departments</option>
                {departmentOptions.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>

            {/* Review status dropdown */}
            <select value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)}
              className="px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none">
              <option value="all">Any Status</option>
              <option value="pending">Pending</option>
              <option value="excused">Excused (Paid)</option>
              <option value="unexcused">Unexcused (Unpaid)</option>
              <option value="auto_paid">Auto Paid Leave</option>
            </select>

            {/* Search */}
            <div className="flex items-center gap-1.5 text-xs flex-1 min-w-[160px] max-w-[220px]">
              <Search size={14} className="text-slate-400" />
              <input type="text" placeholder="Search name or ID..." value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-2 py-1.5 border border-slate-200 rounded-md text-xs focus:ring-1 focus:ring-rose-300 focus:outline-none" />
            </div>

            {activeFilterCount > 0 && (
              <button onClick={clearFilters}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-lg hover:bg-rose-100">
                <XIcon size={12} /> Clear ({activeFilterCount})
              </button>
            )}
          </div>
        </div>

        {/* Result count */}
        <div className="mb-2 text-[11px] text-slate-500">
          Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of {records.length} record(s)
        </div>

        {/* List */}
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <RefreshCw className="h-6 w-6 animate-spin text-rose-500 mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <CheckCircle2 size={40} className="text-emerald-300 mx-auto mb-3" />
            <p className="text-sm text-slate-500">
              {statusTab === "pending" ? "No absences pending review." : "No records found."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[840px] w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase">Employee</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase">Absent Date</th>
                  <th className="px-3 py-2 text-center text-xs font-medium text-slate-500 uppercase">Absent This Month</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase">Per-Day Salary</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-slate-500 uppercase">Reason</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-slate-500 uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-800">{r.employee?.name || "Unknown"}</div>
                      <div className="text-[11px] text-slate-400">{r.employee?.empId || ""} · {r.employee?.designation || ""}</div>
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      <span className="inline-flex items-center gap-1"><Calendar size={12} className="text-slate-400" />{fmtDate(r.date)}</span>
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className="inline-flex min-w-12 justify-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600">
                        {r.employeeMonthAbsentDays || 0} day(s)
                      </span>
                      <div className="mt-1 text-[10px] text-slate-400">{r.absenceMonth}</div>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{fmtMoney(r.perDaySalary)}</td>
                    <td className="px-3 py-2">{reviewBadge(r.reviewStatus)}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-500 max-w-[180px] truncate" title={r.reviewReason}>
                      {r.reviewReason || "—"}
                      {r.reviewStatus === "unexcused" && r.absentDeductionMultiplier != null ? (
                        <span className="ml-1 text-rose-500 font-semibold">({r.absentDeductionMultiplier}×)</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {r.reviewStatus === "pending" ? (
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openModal(r, "excuse")}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-600 bg-blue-50 border border-blue-100 rounded-lg hover:bg-blue-100">
                            <CheckCircle2 size={12} /> Excuse (Paid)
                          </button>
                          <button onClick={() => openModal(r, "unexcuse")}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-lg hover:bg-rose-100">
                            <XCircle size={12} /> Unexcuse (Unpaid)
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Actioned</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={closeModal}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-4">
              {modal.type === "excuse" ? (
                <><CheckCircle2 size={20} className="text-blue-600" /><h3 className="font-bold text-slate-800">Excuse — Mark as Paid Leave</h3></>
              ) : (
                <><XCircle size={20} className="text-rose-600" /><h3 className="font-bold text-slate-800">Unexcuse — Mark as Unpaid Leave</h3></>
              )}
            </div>

            <div className="mb-3 rounded-lg bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600">
              <div><span className="font-semibold">{modal.record.employee?.name}</span> · {fmtDate(modal.record.date)}</div>
              <div className="mt-1">Absent in {modal.record.absenceMonth}: <span className="font-semibold text-rose-600">{modal.record.employeeMonthAbsentDays || 0} day(s)</span></div>
              <div className="mt-1">Per-day salary: <span className="font-semibold">{fmtMoney(modal.record.perDaySalary)}</span> (salary ÷ {modal.record.daysInMonth} days)</div>
              <div className="mt-1">Review available through: <span className="font-semibold">{fmtDate(modal.record.reviewDeadline)}</span></div>
            </div>

            {/* Reason dropdown */}
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">Reason</label>
            <select value={reason} onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm mb-2 focus:outline-none focus:border-rose-400">
              <option value="">Select a reason…</option>
              {reasons.map((rr) => <option key={rr} value={rr}>{rr}</option>)}
              <option value="__other__">Other (type manually)</option>
            </select>
            {reason === "__other__" && (
              <input type="text" placeholder="Type the reason…" value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm mb-2 focus:outline-none focus:border-rose-400" />
            )}

            {/* Unexcuse: multiplier + live deduction preview */}
            {modal.type === "unexcuse" && (
              <div className="mt-2">
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">Deduction Multiplier (X)</label>
                <div className="flex items-center gap-2">
                  <input type="number" step="0.1" min="0.1" value={multiplier}
                    onChange={(e) => setMultiplier(e.target.value)}
                    className="w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-rose-400" />
                  <div className="flex gap-1">
                    {[1, 1.5, 2].map((v) => (
                      <button key={v} onClick={() => setMultiplier(v)}
                        className={`px-2 py-1 text-[11px] rounded border ${Number(multiplier) === v ? "bg-rose-600 text-white border-rose-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                        {v}×
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-2 rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 flex items-center gap-1.5">
                  <IndianRupee size={13} />
                  Will deduct <span className="font-bold">{fmtMoney((modal.record.perDaySalary || 0) * Number(multiplier || 0))}</span>
                  <span className="text-rose-400">({fmtMoney(modal.record.perDaySalary)} × {multiplier || 0})</span>
                </div>
              </div>
            )}

            {/* Excuse: double-confirm warning */}
            {modal.type === "excuse" && confirmStep === 1 && (
              <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-700 flex items-start gap-1.5">
                <AlertTriangle size={14} className="mt-0.5" />
                <span>Confirm again: this marks the day as <b>PAID leave</b> — no salary will be deducted. Click "Confirm Paid Leave" once more.</span>
              </div>
            )}

            {/* Buttons */}
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={closeModal} disabled={submitting}
                className="px-3 py-2 text-sm text-slate-600 rounded-lg hover:bg-slate-100">Cancel</button>
              {modal.type === "excuse" ? (
                <button onClick={submitExcuse} disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60">
                  {submitting ? "Saving…" : confirmStep === 0 ? "Mark Paid Leave" : "Confirm Paid Leave"}
                </button>
              ) : (
                <button onClick={submitUnexcuse} disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-60">
                  {submitting ? "Saving…" : "Confirm Unpaid Deduction"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
