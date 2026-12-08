import React, { useState, useEffect } from "react";
import { Wallet, RefreshCw, Play, Pencil, X, Check } from "lucide-react";
import apiService from "../services/api";

const num = "w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm outline-none focus:border-indigo-400";

export default function LeaveBalances() {
  const [rows, setRows] = useState([]);
  const [fyYear, setFyYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [edit, setEdit] = useState(null); // { empId, typeKey, accrued, used }

  const load = async (year) => {
    setLoading(true);
    try {
      const res = await apiService.getLeaveBalances(year ? { fyYear: year } : {});
      if (res.success) {
        setRows(res.balances || []);
        setFyYear(res.fyYear);
      }
    } catch (e) {
      console.error("load balances", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const runAccrual = async () => {
    if (!window.confirm("Run leave accrual now? Monthly types get this month's share; upfront types are credited for the year.")) return;
    setRunning(true);
    try {
      const res = await apiService.runLeaveAccrual();
      if (res.success) { alert(res.message || "Accrual done"); load(fyYear); }
    } catch (e) {
      alert(e?.response?.data?.message || "Accrual failed");
    } finally { setRunning(false); }
  };

  const startEdit = (empId, t) =>
    setEdit({ empId, typeKey: t.key, accrued: t.accrued, used: t.used });

  const saveEdit = async () => {
    try {
      const res = await apiService.adjustLeaveBalance({
        employeeId: edit.empId,
        typeKey: edit.typeKey,
        accrued: Number(edit.accrued),
        used: Number(edit.used),
        fyYear,
      });
      if (res.success) { setEdit(null); load(fyYear); }
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to update balance");
    }
  };

  // collect type columns from first row
  const typeCols = rows[0]?.types?.map((t) => ({ key: t.key, label: t.label })) || [];

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Wallet size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">Leave Balances</h1>
          <p className="text-xs text-slate-500">FY {fyYear}–{fyYear + 1} · accrued / used / remaining per employee</p>
        </div>
        <select className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
          value={fyYear} onChange={(e) => { const y = Number(e.target.value); setFyYear(y); load(y); }}>
          {[fyYear + 1, fyYear, fyYear - 1, fyYear - 2].map((y) => (
            <option key={y} value={y}>FY {y}–{y + 1}</option>
          ))}
        </select>
        <button onClick={() => load(fyYear)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <button onClick={runAccrual} disabled={running}
          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
          <Play size={15} /> {running ? "Running…" : "Run Accrual"}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                {typeCols.map((c) => (
                  <th key={c.key} className="px-4 py-3 text-center">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={typeCols.length + 1} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={typeCols.length + 1} className="px-4 py-12 text-center text-slate-400">No employees found.</td></tr>
              ) : rows.map((r) => (
                <tr key={r.employee._id} className="hover:bg-slate-50 align-top">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{r.employee.name}</div>
                    <div className="text-[11px] text-slate-400">{r.employee.empId} · {r.employee.department}</div>
                  </td>
                  {r.types.map((t) => {
                    const editing = edit && edit.empId === r.employee._id && edit.typeKey === t.key;
                    return (
                      <td key={t.key} className="px-4 py-3 text-center">
                        {editing ? (
                          <div className="flex flex-col items-center gap-1">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400">Acc</span>
                              <input type="number" className={num} value={edit.accrued}
                                onChange={(e) => setEdit({ ...edit, accrued: e.target.value })} />
                            </div>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-slate-400">Used</span>
                              <input type="number" className={num} value={edit.used}
                                onChange={(e) => setEdit({ ...edit, used: e.target.value })} />
                            </div>
                            <div className="flex gap-1">
                              <button onClick={saveEdit} className="rounded-md bg-emerald-600 p-1 text-white"><Check size={12} /></button>
                              <button onClick={() => setEdit(null)} className="rounded-md bg-slate-200 p-1 text-slate-600"><X size={12} /></button>
                            </div>
                          </div>
                        ) : (
                          <div className="group inline-flex flex-col items-center">
                            <span className={`text-base font-bold ${t.remaining <= 0 ? "text-rose-600" : "text-emerald-600"}`}>
                              {t.remaining}
                            </span>
                            <span className="text-[10px] text-slate-400">{t.accrued} acc · {t.used} used · {t.quota} quota</span>
                            <button onClick={() => startEdit(r.employee._id, t)}
                              className="mt-0.5 text-[10px] text-indigo-500 opacity-0 group-hover:opacity-100">
                              <Pencil size={11} className="inline" /> adjust
                            </button>
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
