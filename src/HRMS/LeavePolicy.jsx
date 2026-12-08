import React, { useState, useEffect } from "react";
import { CalendarDays, Save, Plus, Trash2, RefreshCw, CheckCircle2 } from "lucide-react";
import apiService from "../services/api";

const num = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400";

const MONTHS = [
  { v: 1, l: "January" }, { v: 2, l: "February" }, { v: 3, l: "March" },
  { v: 4, l: "April" }, { v: 5, l: "May" }, { v: 6, l: "June" },
  { v: 7, l: "July" }, { v: 8, l: "August" }, { v: 9, l: "September" },
  { v: 10, l: "October" }, { v: 11, l: "November" }, { v: 12, l: "December" },
];

export default function LeavePolicy() {
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiService.getLeavePolicy();
      if (res.success) setPolicy(res.policy);
    } catch (e) {
      console.error("load policy", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const setType = (i, k, v) =>
    setPolicy((p) => {
      const types = [...p.types];
      types[i] = { ...types[i], [k]: v };
      return { ...p, types };
    });

  const addType = () =>
    setPolicy((p) => ({
      ...p,
      types: [...(p.types || []), { key: "", label: "", annualQuota: 0, creditStyle: "upfront", paid: true, active: true }],
    }));

  const removeType = (i) =>
    setPolicy((p) => ({ ...p, types: p.types.filter((_, idx) => idx !== i) }));

  const save = async () => {
    setSaving(true); setSaved(false);
    try {
      const res = await apiService.updateLeavePolicy(policy);
      if (res.success) { setPolicy(res.policy); setSaved(true); setTimeout(() => setSaved(false), 2500); }
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to save policy");
    } finally { setSaving(false); }
  };

  if (loading || !policy) {
    return <div className="w-full px-6 py-12 text-center text-slate-400">Loading leave policy…</div>;
  }

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <CalendarDays size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">Leave Policy</h1>
          <p className="text-xs text-slate-500">Company-wide leave types, quotas and accrual (Point 1). All types lapse at FY end.</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={14} /> Reload
        </button>
        <button onClick={save} disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {saved ? <CheckCircle2 size={15} /> : <Save size={15} />} {saving ? "Saving…" : saved ? "Saved" : "Save Policy"}
        </button>
      </div>

      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="max-w-xs">
          <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">Financial year starts in</label>
          <select className={num} value={policy.financialYearStartMonth || 4}
            onChange={(e) => setPolicy((p) => ({ ...p, financialYearStartMonth: Number(e.target.value) }))}>
            {MONTHS.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Label</th>
                <th className="px-4 py-3">Annual Quota (days)</th>
                <th className="px-4 py-3">Credit Style</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(policy.types || []).map((t, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <input className={num} value={t.key}
                      onChange={(e) => setType(i, "key", e.target.value.toLowerCase().replace(/\s/g, ""))}
                      placeholder="earned" />
                  </td>
                  <td className="px-4 py-2">
                    <input className={num} value={t.label}
                      onChange={(e) => setType(i, "label", e.target.value)} placeholder="Earned Leave" />
                  </td>
                  <td className="px-4 py-2 w-36">
                    <input type="number" className={num} value={t.annualQuota ?? 0}
                      onChange={(e) => setType(i, "annualQuota", Number(e.target.value))} />
                  </td>
                  <td className="px-4 py-2 w-40">
                    <select className={num} value={t.creditStyle || "upfront"}
                      onChange={(e) => setType(i, "creditStyle", e.target.value)}>
                      <option value="monthly">Monthly accrual</option>
                      <option value="upfront">Upfront (full year)</option>
                    </select>
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input type="checkbox" checked={!!t.paid}
                      onChange={(e) => setType(i, "paid", e.target.checked)} className="h-4 w-4" />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input type="checkbox" checked={!!t.active}
                      onChange={(e) => setType(i, "active", e.target.checked)} className="h-4 w-4" />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <button onClick={() => removeType(i)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-4 py-3">
          <button onClick={addType}
            className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
            <Plus size={14} /> Add leave type
          </button>
        </div>
      </div>
    </div>
  );
}
