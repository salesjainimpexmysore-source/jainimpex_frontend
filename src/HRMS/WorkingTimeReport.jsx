import React, { useState, useEffect } from "react";
import { Clock, Search, CalendarRange } from "lucide-react";
import apiService from "../services/api";

const fmtTime = (v) => v ? new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }) : "—";
const fmtDate = (v) => v ? new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", weekday: "short" }) : "—";
const num = "rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400";

const todayISO = () => new Date().toISOString().slice(0, 10);
const firstOfMonthISO = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10); };

const StatusBadge = ({ s }) => {
  const map = {
    Present: "bg-emerald-100 text-emerald-700",
    Late: "bg-amber-100 text-amber-700",
    Absent: "bg-rose-100 text-rose-700",
    Leave: "bg-violet-100 text-violet-700",
    "Half Day": "bg-orange-100 text-orange-700",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${map[s] || "bg-slate-100 text-slate-600"}`}>{s}</span>;
};

export default function WorkingTimeReport() {
  const [employees, setEmployees] = useState([]);
  const [employeeId, setEmployeeId] = useState("");
  const [from, setFrom] = useState(firstOfMonthISO());
  const [to, setTo] = useState(todayISO());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const configuredLunchMinutes = report?.configuredLunchMinutes
    ?? report?.days?.find((day) => day.configuredLunchMinutes != null)?.configuredLunchMinutes
    ?? null;

  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.getEmployees({ limit: 1000 });
        if (res.success) setEmployees(res.employees || []);
      } catch (e) { console.error(e); }
    })();
  }, []);

  const run = async () => {
    if (!employeeId) { alert("Select an employee"); return; }
    setLoading(true);
    try {
      const res = await apiService.getWorkingTimeReport({ employeeId, from, to });
      if (res.success) setReport(res.report);
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to load report");
    } finally { setLoading(false); }
  };

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Clock size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">Working Time Report</h1>
          <p className="text-xs text-slate-500">Daily sessions, mandatory lunch deduction, actual break gaps and monthly totals</p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex-1 min-w-[220px]">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Employee</label>
          <select className={`w-full ${num}`} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Select employee…</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.empId})</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">From</label>
          <input type="date" className={num} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">To</label>
          <input type="date" className={num} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <button onClick={run}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          <Search size={15} /> Run Report
        </button>
      </div>

      <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-800">
        <strong>How break detection works:</strong> the configured lunch is the minimum deduction. An actual break gap is detected only when lunch-out and lunch-in punches create separate completed sessions. Until the final punch-out, the row shows <strong>Punch-out pending</strong>.
      </div>

      {/* Summary */}
      {report && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Total Hours</p>
            <p className="mt-1 text-2xl font-bold text-blue-700">{report.totalHours}</p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Configured Lunch</p>
            <p className="mt-1 text-2xl font-bold text-amber-700">{configuredLunchMinutes == null ? "—" : `${configuredLunchMinutes}m`}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Present Days</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700">{report.presentDays}</p>
          </div>
          <div className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Days With Data</p>
            <p className="mt-1 text-2xl font-bold text-violet-700">{report.totalDays}</p>
          </div>
          <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">Avg Hours / Day</p>
            <p className="mt-1 text-2xl font-bold text-orange-700">
              {report.presentDays > 0 ? (report.totalHours / report.presentDays).toFixed(2) : "0.00"}
            </p>
          </div>
        </div>
      )}

      {/* Daily table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">First In</th>
                <th className="px-4 py-3">Last Out</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3">Worked (h)</th>
                <th className="px-4 py-3">Break: actual / configured / deducted</th>
                <th className="px-4 py-3">Late (min)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
              ) : !report ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                  <CalendarRange size={28} className="mx-auto mb-2 text-slate-300" />
                  Select an employee and date range, then run the report.
                </td></tr>
              ) : report.days.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-slate-400">No attendance in this range.</td></tr>
              ) : report.days.map((d, i) => (
                <tr key={i} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3 font-medium text-slate-800">{fmtDate(d.date)}</td>
                  <td className="px-4 py-3"><StatusBadge s={d.status} /></td>
                  <td className="px-4 py-3 text-slate-600">{fmtTime(d.punchIn)}</td>
                  <td className="px-4 py-3 text-slate-600">{fmtTime(d.punchOut)}</td>
                  <td className="px-4 py-3">
                    {d.sessions.length === 0 ? <span className="text-slate-400">—</span> : (
                      <div className="flex flex-col gap-0.5">
                        {d.sessions.map((s, j) => (
                          <span key={j} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            {fmtTime(s.in)} → {fmtTime(s.out)}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    <div className="flex flex-col items-start gap-1">
                      <span>{(d.workingHours || 0).toFixed(2)}</span>
                      {d.workingTimeDataQuality === "stored-hours-only" && (
                        <span
                          title={`No completed punch pair; credited from ${d.workingTimeSource || "stored hours"}`}
                          className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                        >
                          Stored hours
                        </span>
                      )}
                      {d.hasOpenSession && (
                        <span
                          title="Working time and break deduction will be calculated after a punch-out completes the session"
                          className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700"
                        >
                          Punch-out pending
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <div className="flex flex-col gap-0.5 text-xs">
                      <span>Actual gap: <strong>{d.actualBreakMinutes || 0}m</strong></span>
                      <span>Configured minimum: <strong>{d.configuredLunchMinutes ?? configuredLunchMinutes ?? "—"}{(d.configuredLunchMinutes ?? configuredLunchMinutes) == null ? "" : "m"}</strong></span>
                      <span>Deducted: <strong>{d.deductedBreakMinutes || 0}m</strong></span>
                      {d.hasOpenSession && (
                        <span className="text-blue-600">Waiting for punch-out</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-amber-600">{d.lateMinutes || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
