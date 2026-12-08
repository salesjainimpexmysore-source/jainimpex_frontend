import React, { useState, useEffect } from "react";
import { Banknote, Plus, RefreshCw, X, Ban } from "lucide-react";
import apiService from "../services/api";

const num = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400";
const money = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const monthKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

const StatusBadge = ({ s }) => {
  const map = {
    active: "bg-emerald-100 text-emerald-700",
    closed: "bg-slate-100 text-slate-600",
    cancelled: "bg-rose-100 text-rose-700",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${map[s] || map.closed}`}>{s}</span>;
};

export default function LoansAdvances() {
  const [loans, setLoans] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employee: "", type: "one-time", principal: "", interestRate: 0,
    months: 1, startMonth: monthKey(), reason: "",
  });

  const loadLoans = async () => {
    setLoading(true);
    try {
      const res = await apiService.getLoans();
      if (res.success) setLoans(res.loans || []);
    } catch (e) { console.error("loans", e); } finally { setLoading(false); }
  };

  const loadEmployees = async () => {
    try {
      const res = await apiService.getEmployees({ limit: 1000 });
      if (res.success) setEmployees(res.employees || []);
    } catch (e) { console.error("employees", e); }
  };

  useEffect(() => { loadLoans(); loadEmployees(); }, []);

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!form.employee || !form.principal || !form.startMonth) {
      alert("Employee, principal amount and start month are required");
      return;
    }
    setSaving(true);
    try {
      const res = await apiService.createLoan({
        ...form,
        principal: Number(form.principal),
        interestRate: Number(form.interestRate),
        months: form.type === "emi" ? Number(form.months) : 1,
      });
      if (res.success) {
        setShowForm(false);
        setForm({ employee: "", type: "one-time", principal: "", interestRate: 0, months: 1, startMonth: monthKey(), reason: "" });
        loadLoans();
      }
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to create loan");
    } finally { setSaving(false); }
  };

  const cancel = async (id) => {
    if (!window.confirm("Cancel this loan? Remaining installments will stop being deducted.")) return;
    try {
      const res = await apiService.cancelLoan(id);
      if (res.success) loadLoans();
    } catch (e) { alert(e?.response?.data?.message || "Failed to cancel"); }
  };

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Banknote size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">Loans & Advances</h1>
          <p className="text-xs text-slate-500">One-time or monthly EMI recovery from salary (Point 4)</p>
        </div>
        <button onClick={loadLoans}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
        <button onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          <Plus size={15} /> New Loan / Advance
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Principal</th>
                <th className="px-4 py-3">Interest</th>
                <th className="px-4 py-3">EMI</th>
                <th className="px-4 py-3">Recovered</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Start</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
              ) : loans.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-12 text-center text-slate-400">No loans or advances yet.</td></tr>
              ) : loans.map((l) => (
                <tr key={l._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{l.employee?.name || "—"}</div>
                    <div className="text-[11px] text-slate-400">{l.employee?.empId}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {l.type === "emi" ? `EMI × ${l.months}` : "One-time"}
                    </span>
                  </td>
                  <td className="px-4 py-3">{money(l.principal)}</td>
                  <td className="px-4 py-3">{l.interestRate ? `${l.interestRate}%` : "—"}</td>
                  <td className="px-4 py-3">{money(l.emiAmount)}</td>
                  <td className="px-4 py-3 text-emerald-600">{money(l.recovered)}</td>
                  <td className="px-4 py-3 font-semibold">{money(l.balance)}</td>
                  <td className="px-4 py-3 text-slate-600">{l.startMonth}</td>
                  <td className="px-4 py-3"><StatusBadge s={l.status} /></td>
                  <td className="px-4 py-3">
                    {l.status === "active" && (
                      <button onClick={() => cancel(l._id)} title="Cancel"
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><Ban size={15} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">New Loan / Advance</h2>
              <button onClick={() => setShowForm(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Employee</label>
                <select className={num} value={form.employee} onChange={(e) => set("employee", e.target.value)}>
                  <option value="">Select employee…</option>
                  {employees.map((e) => <option key={e._id} value={e._id}>{e.name} ({e.empId})</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Recovery type</label>
                <select className={num} value={form.type} onChange={(e) => set("type", e.target.value)}>
                  <option value="one-time">One-time (next salary)</option>
                  <option value="emi">Monthly EMI</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Principal amount (₹)</label>
                <input type="number" className={num} value={form.principal} onChange={(e) => set("principal", e.target.value)} />
              </div>
              {form.type === "emi" && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Months (tenure)</label>
                  <input type="number" className={num} value={form.months} onChange={(e) => set("months", e.target.value)} />
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Interest rate (% / yr)</label>
                <input type="number" className={num} value={form.interestRate} onChange={(e) => set("interestRate", e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Start month</label>
                <input type="month" className={num} value={form.startMonth} onChange={(e) => set("startMonth", e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Reason / note</label>
                <input className={num} value={form.reason} onChange={(e) => set("reason", e.target.value)} placeholder="optional" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setShowForm(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
              <button onClick={submit} disabled={saving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
                {saving ? "Saving…" : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
