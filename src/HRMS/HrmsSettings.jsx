import React, { useState, useEffect } from "react";
import {
  Settings, Save, Clock, Timer, Coffee, BellRing, RefreshCw, CheckCircle2, Hourglass, UserX, Plus, X,
} from "lucide-react";
import apiService from "../services/api";

const Field = ({ label, children, hint }) => (
  <div>
    <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">{label}</label>
    {children}
    {hint && <p className="mt-1 text-[11px] text-slate-400">{hint}</p>}
  </div>
);

const num = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400";

const Section = ({ icon, title, desc, tone, children }) => {
  const IconComponent = icon;
  return (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-4 flex items-center gap-3">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
        <IconComponent size={18} />
      </div>
      <div>
        <h2 className="text-sm font-bold text-slate-800">{title}</h2>
        {desc && <p className="text-[11px] text-slate-500">{desc}</p>}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
  </div>
  );
};

export default function HrmsSettings() {
  const [s, setS] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiService.getHrmsSettings();
      if (res.success) setS(res.settings);
    } catch (e) {
      console.error("load settings", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => setS((p) => ({ ...p, [k]: v }));

  const save = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await apiService.updateHrmsSettings(s);
      if (res.success) {
        setS(res.settings);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      }
    } catch (e) {
      alert(e?.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !s) {
    return <div className="w-full px-6 py-12 text-center text-slate-400">Loading settings…</div>;
  }

  return (
    <div className="w-full px-4 py-4 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100">
          <Settings size={22} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="text-xl font-bold text-slate-900">HRMS Settings</h1>
          <p className="text-xs text-slate-500">Company-wide rules for overtime, late entry, working hours and alerts</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <RefreshCw size={14} /> Reload
        </button>
        <button onClick={save} disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {saved ? <CheckCircle2 size={15} /> : <Save size={15} />} {saving ? "Saving…" : saved ? "Saved" : "Save Settings"}
        </button>
      </div>

      <div className="space-y-5">
        {/* Overtime */}
        <Section icon={Timer} title="Overtime" tone="bg-emerald-100 text-emerald-600"
          desc="Two types: Paid OT (employees get ₹ for extra work) and Late-Offset OT (no payment — OT offsets late penalty).">
          <div className="col-span-full space-y-6">
            {/* Type 1: Paid OT */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">TYPE 1</span>
                <h3 className="text-sm font-bold text-slate-800">Paid OT (employees get paid for extra work)</h3>
              </div>
              <PaidOTRules
                rules={s.otRules || []}
                onChange={(rules) => set("otRules", rules)}
              />
            </div>

            {/* Type 2: Late-Offset OT */}
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">TYPE 2</span>
                <h3 className="text-sm font-bold text-slate-800">Late-Offset OT (no payment — OT offsets late deduction)</h3>
              </div>
              <LateOffsetOTRules
                rules={s.otLateOffsetRules || []}
                onChange={(rules) => set("otLateOffsetRules", rules)}
              />
            </div>
          </div>
        </Section>

        {/* Late Entry Deduction — Rule 1 */}
        <Section icon={Clock} title="Late Entry Deduction (Rule 1)" tone="bg-rose-100 text-rose-600"
          desc="Deduction = Late Minutes × (Salary / Total Working Minutes in month) × X. Assign per employee.">
          <div className="col-span-full space-y-4">
            <LateDeductionRules
              rules={s.lateDeductionRules || []}
              onChange={(rules) => set("lateDeductionRules", rules)}
            />
          </div>
        </Section>

        {/* Lunch / shortfall */}
        <Section icon={Hourglass} title="Half-Day & Shortfall Deduction" tone="bg-amber-100 text-amber-600"
          desc="Based on actual minutes worked vs required. All deductions are by-minute using per-minute salary (Salary ÷ (days in month × required minutes)).">
          <div className="col-span-full space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field
                label="Mandatory lunch deduction (minutes)"
                hint="Always excluded from working time. If the employee's actual break is longer, the full actual break is excluded."
              >
                <input
                  type="number"
                  min="0"
                  className={num}
                  value={s.allowedLunchMinutes ?? 45}
                  onChange={(e) => set("allowedLunchMinutes", Math.max(0, Number(e.target.value) || 0))}
                />
              </Field>
              <Field
                label="Break grace time (minutes)"
                hint="No monetary penalty until actual completed break exceeds lunch + this grace."
              >
                <input
                  type="number"
                  min="0"
                  className={num}
                  value={s.breakGraceMinutes ?? 5}
                  onChange={(e) => set("breakGraceMinutes", Math.max(0, Number(e.target.value) || 0))}
                />
              </Field>
              <Field
                label="Excess break deduction (₹ / minute)"
                hint="Applied to every completed break minute above lunch + grace."
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={num}
                  value={s.excessBreakDeductionPerMinute ?? 2}
                  onChange={(e) => set("excessBreakDeductionPerMinute", Math.max(0, Number(e.target.value) || 0))}
                />
              </Field>
            </div>
            <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-[11px] text-orange-700">
              <strong>Excess-break formula:</strong> max(0, completed actual break − (mandatory lunch + grace)) × ₹/minute. Example: 45m lunch + 5m grace, 65m actual, ₹2/min → 15m excess × ₹2 = ₹30 deduction.
            </div>
            {/* Enable toggle */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={!!s.halfDayEnabled}
                onChange={(e) => set("halfDayEnabled", e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500" />
              <span className="text-sm font-semibold text-slate-700">Enable Half-Day / Shortfall deduction system</span>
            </label>

            {s.halfDayEnabled && (
              <>
                {/* Explanation */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                  <p className="text-[11px] font-semibold text-amber-700">How it works (required time = each employee's shift − lunch, auto):</p>
                  <p className="text-[10px] text-amber-600">• Worked less than half (e.g. &lt; 4h) → deduct SHORT minutes by-minute (3h worked = 5h deducted).</p>
                  <p className="text-[10px] text-amber-600">• Worked half up to (full − grace) → deduct FLAT HALF-DAY salary.</p>
                  <p className="text-[10px] text-amber-600">• Worked within grace of full (e.g. ≥ 7h30m for 8h) → deduct only the small shortfall by-minute.</p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Half-day grace minutes" hint="if short ≤ this → not half-day, deduct only the shortfall. e.g. 30">
                    <input type="number" className={num} value={s.halfDayGraceMinutes ?? 30}
                      onChange={(e) => set("halfDayGraceMinutes", Number(e.target.value))} />
                  </Field>
                </div>
              </>
            )}
          </div>
        </Section>

        {/* No-punch alert */}
        <Section icon={BellRing} title="No-Punch-In Alert (Point 8)" tone="bg-violet-100 text-violet-600"
          desc="At this time each day, admin is alerted of employees with no punch-in.">
          <Field label="Alert time (HH:mm, 24h)" hint="default 13:30">
            <input type="time" className={num} value={s.noPunchAlertTime || "13:30"}
              onChange={(e) => set("noPunchAlertTime", e.target.value)} />
          </Field>
        </Section>

        {/* Absent Review */}
        <Section icon={UserX} title="Absent Review & Excuse" tone="bg-rose-100 text-rose-600"
          desc="Absences beyond the free monthly quota go to the Absent Review screen for super-admin to mark paid or unpaid.">
          <Field label="Free paid leaves / month" hint="e.g. 1 → first absence each month is auto paid leave (no cut)">
            <input type="number" min="0" className={num} value={s.freeMonthlyPaidLeaves ?? 1}
              onChange={(e) => set("freeMonthlyPaidLeaves", Number(e.target.value))} />
          </Field>
          <Field label="Default unpaid deduction (X)" hint="deduction = (salary ÷ days in month) × X. Admin can override per-person at review.">
            <input type="number" step="0.1" min="0.1" className={num} value={s.absentDeductionMultiplier ?? 1}
              onChange={(e) => set("absentDeductionMultiplier", Number(e.target.value))} />
          </Field>
          <Field label="Review notification time (HH:mm)" hint="daily super-admin alert for yesterday's absentees. default 09:00">
            <input type="time" className={num} value={s.absentReviewAlertTime || "09:00"}
              onChange={(e) => set("absentReviewAlertTime", e.target.value)} />
          </Field>

          {/* Reason presets manager */}
          <div className="col-span-full">
            <ReasonPresets
              reasons={s.absentReasonPresets || []}
              onChange={(list) => set("absentReasonPresets", list)}
            />
          </div>
        </Section>
      </div>
    </div>
  );
}

// ─── Absent Reason Presets manager ──────────────────────────────────────────────

function ReasonPresets({ reasons, onChange }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || reasons.includes(v)) { setDraft(""); return; }
    onChange([...reasons, v]);
    setDraft("");
  };
  const remove = (r) => onChange(reasons.filter((x) => x !== r));

  return (
    <div>
      <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-500">
        Reason presets (shown in review dropdown; "Other" is always available)
      </label>
      <div className="flex flex-wrap gap-2 mb-2">
        {reasons.map((r) => (
          <span key={r} className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs text-slate-700">
            {r}
            <button onClick={() => remove(r)} className="text-slate-400 hover:text-rose-500">
              <X size={12} />
            </button>
          </span>
        ))}
        {reasons.length === 0 && <span className="text-xs text-slate-400">No presets. Add some below.</span>}
      </div>
      <div className="flex gap-2">
        <input type="text" value={draft} placeholder="Add a reason…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          className="flex-1 max-w-xs rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-400" />
        <button onClick={add}
          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700">
          <Plus size={14} /> Add
        </button>
      </div>
    </div>
  );
}

// ─── Late Deduction Rules (Rule 1) ──────────────────────────────────────────────
// Formula: Deduction = Late Minutes × (Salary / Total Working Minutes) × X
// Each rule applies to a set of employees with its own grace + penalty multiplier (X).

function LateDeductionRules({ rules, onChange }) {
  const [employees, setEmployees] = useState([]);
  const [loadingEmp, setLoadingEmp] = useState(false);

  useEffect(() => {
    (async () => {
      setLoadingEmp(true);
      try {
        const res = await apiService.getEmployees({ limit: 500 });
        if (res.success) setEmployees(res.employees || res.data || []);
      } catch (e) { console.error(e); }
      finally { setLoadingEmp(false); }
    })();
  }, []);

  const getAssignedEmployees = (excludeIndex) => {
    const assigned = new Set();
    rules.forEach((rule, idx) => {
      if (idx === excludeIndex) return;
      if (rule.applyTo === 'custom' && rule.employees) {
        rule.employees.forEach(id => assigned.add(id));
      }
    });
    return assigned;
  };

  const updateRule = (index, field, value) => {
    const updated = [...rules];
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      updated[index] = { ...updated[index], [parent]: { ...updated[index][parent], [child]: value } };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    onChange(updated);
  };

  const addRule = () => {
    onChange([...rules, {
      applyTo: rules.length === 0 ? 'all' : 'custom',
      employees: [],
      enabled: true,
      config: { graceMinutes: 5, penaltyMultiplier: 1 }
    }]);
  };

  const removeRule = (index) => { onChange(rules.filter((_, i) => i !== index)); };

  const inp = "w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-indigo-400";

  return (
    <div className="space-y-4">
      {/* Formula display */}
      <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
        <p className="text-xs font-semibold text-rose-700 mb-1">Formula:</p>
        <p className="text-xs text-rose-600 font-mono">Deduction = Late Minutes × (Salary ÷ Total Working Minutes in month) × X</p>
      </div>

      {rules.map((rule, index) => {
        const assigned = getAssignedEmployees(index);
        return (
          <div key={index} className="border border-slate-200 rounded-xl p-4 bg-white shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <span className="bg-rose-100 text-rose-700 text-xs font-bold px-2 py-0.5 rounded-full">Rule {index + 1}</span>
              <button onClick={() => removeRule(index)} className="text-red-500 hover:text-red-700 text-xs font-medium">✕ Remove</button>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Apply To</label>
                <select className={inp} value={rule.applyTo} onChange={(e) => updateRule(index, 'applyTo', e.target.value)}>
                  <option value="all">All Employees</option>
                  <option value="remaining">All Remaining (not assigned above)</option>
                  <option value="custom">Custom (select employees)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Grace Minutes</label>
                <input type="number" className={inp} value={rule.config?.graceMinutes ?? 5}
                  onChange={(e) => updateRule(index, 'config.graceMinutes', Number(e.target.value))} />
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">X (Penalty Multiplier)</label>
                <input type="number" step="0.1" className={inp} value={rule.config?.penaltyMultiplier ?? 1}
                  onChange={(e) => updateRule(index, 'config.penaltyMultiplier', Number(e.target.value))} />
              </div>
            </div>

            {/* Custom Employee Selection */}
            {rule.applyTo === 'custom' && (
              <EmployeeSelector
                employees={employees}
                loading={loadingEmp}
                selected={rule.employees || []}
                assigned={assigned}
                onChange={(emps) => updateRule(index, 'employees', emps)}
              />
            )}
          </div>
        );
      })}

      <button onClick={addRule}
        className="w-full border-2 border-dashed border-slate-300 rounded-xl py-3 text-sm font-medium text-slate-500 hover:border-rose-400 hover:text-rose-600 transition-colors">
        + Add Late Deduction Rule
      </button>

      {rules.length === 0 && (
        <p className="text-xs text-slate-400 text-center py-2">No late deduction rules configured. Click above to add.</p>
      )}
    </div>
  );
}

// ─── Paid OT Rules (Type 1 — employees get paid) ────────────────────────────────

function PaidOTRules({ rules, onChange }) {
  const [employees, setEmployees] = useState([]);
  const [loadingEmp, setLoadingEmp] = useState(false);

  useEffect(() => {
    (async () => {
      setLoadingEmp(true);
      try {
        const res = await apiService.getEmployees({ limit: 500 });
        if (res.success) setEmployees(res.employees || res.data || []);
      } catch (e) { console.error(e); }
      finally { setLoadingEmp(false); }
    })();
  }, []);

  const getAssignedEmployees = (excludeIndex) => {
    const assigned = new Set();
    rules.forEach((rule, idx) => {
      if (idx === excludeIndex) return;
      if (rule.applyTo === 'custom' && rule.employees) {
        rule.employees.forEach(id => assigned.add(id));
      }
    });
    return assigned;
  };

  const updateRule = (index, field, value) => {
    const updated = [...rules];
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      updated[index] = { ...updated[index], [parent]: { ...updated[index][parent], [child]: value } };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    onChange(updated);
  };

  const addRule = () => {
    onChange([...rules, {
      applyTo: rules.length === 0 ? 'all' : 'custom',
      employees: [],
      enabled: true,
      config: { bufferMinutes: 30, rateMode: 'perHour', rate: 0 }
    }]);
  };

  const removeRule = (index) => { onChange(rules.filter((_, i) => i !== index)); };
  const inp = "w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-indigo-400";

  return (
    <div className="space-y-3">
      {rules.map((rule, index) => {
        const assigned = getAssignedEmployees(index);
        return (
          <div key={index} className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/30 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <span className="bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5 rounded-full">Paid OT Rule {index + 1}</span>
              <button onClick={() => removeRule(index)} className="text-red-500 hover:text-red-700 text-xs font-medium">✕ Remove</button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Apply To</label>
                <select className={inp} value={rule.applyTo} onChange={(e) => updateRule(index, 'applyTo', e.target.value)}>
                  <option value="all">All Employees</option>
                  <option value="remaining">All Remaining</option>
                  <option value="custom">Custom (select)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Buffer Minutes</label>
                <input type="number" className={inp} value={rule.config?.bufferMinutes ?? 30}
                  onChange={(e) => updateRule(index, 'config.bufferMinutes', Number(e.target.value))} />
                <p className="text-[9px] text-slate-400 mt-0.5">Min past shift end to earn OT</p>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Rate Mode</label>
                <select className={inp} value={rule.config?.rateMode || 'perHour'}
                  onChange={(e) => updateRule(index, 'config.rateMode', e.target.value)}>
                  <option value="perHour">₹ per hour</option>
                  <option value="perMinute">₹ per minute</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Rate (₹)</label>
                <input type="number" className={inp} value={rule.config?.rate ?? 0}
                  onChange={(e) => updateRule(index, 'config.rate', Number(e.target.value))} />
              </div>
            </div>
            {rule.applyTo === 'custom' && (
              <EmployeeSelector employees={employees} loading={loadingEmp}
                selected={rule.employees || []} assigned={assigned}
                onChange={(emps) => updateRule(index, 'employees', emps)} />
            )}
          </div>
        );
      })}
      <button onClick={addRule}
        className="w-full border-2 border-dashed border-emerald-300 rounded-xl py-2.5 text-xs font-medium text-emerald-600 hover:border-emerald-500 hover:bg-emerald-50 transition-colors">
        + Add Paid OT Rule
      </button>
    </div>
  );
}

// ─── Late-Offset OT Rules (Type 2 — no payment, OT offsets lateness) ────────────

function LateOffsetOTRules({ rules, onChange }) {
  const [employees, setEmployees] = useState([]);
  const [loadingEmp, setLoadingEmp] = useState(false);

  useEffect(() => {
    (async () => {
      setLoadingEmp(true);
      try {
        const res = await apiService.getEmployees({ limit: 500 });
        if (res.success) setEmployees(res.employees || res.data || []);
      } catch (e) { console.error(e); }
      finally { setLoadingEmp(false); }
    })();
  }, []);

  const getAssignedEmployees = (excludeIndex) => {
    const assigned = new Set();
    rules.forEach((rule, idx) => {
      if (idx === excludeIndex) return;
      if (rule.applyTo === 'custom' && rule.employees) {
        rule.employees.forEach(id => assigned.add(id));
      }
    });
    return assigned;
  };

  const updateRule = (index, field, value) => {
    const updated = [...rules];
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      updated[index] = { ...updated[index], [parent]: { ...updated[index][parent], [child]: value } };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    onChange(updated);
  };

  const addRule = () => {
    onChange([...rules, {
      applyTo: rules.length === 0 ? 'all' : 'custom',
      employees: [],
      enabled: true,
      config: { dynamicMultiplier: 2, surplusFactor: 1 }
    }]);
  };

  const removeRule = (index) => { onChange(rules.filter((_, i) => i !== index)); };
  const inp = "w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-indigo-400";

  return (
    <div className="space-y-3">
      {/* Explanation */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
        <p className="text-[10px] text-blue-700 font-semibold mb-1">How it works:</p>
        <p className="text-[10px] text-blue-600">
          Late 10 min × Multiplier 2 = must work 20 min extra OT (no pay).
          If worked only 15 min → shortfall 5 min ÷ 2 = 2.5 min late → salary deducted for 2.5 min.
          If worked 25 min → surplus 5 min (positive, display only).
        </p>
      </div>

      {rules.map((rule, index) => {
        const assigned = getAssignedEmployees(index);
        return (
          <div key={index} className="border border-blue-200 rounded-xl p-4 bg-blue-50/30 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">Late-Offset Rule {index + 1}</span>
              <button onClick={() => removeRule(index)} className="text-red-500 hover:text-red-700 text-xs font-medium">✕ Remove</button>
            </div>
            <div className="grid grid-cols-3 gap-3 mb-3">
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Apply To</label>
                <select className={inp} value={rule.applyTo} onChange={(e) => updateRule(index, 'applyTo', e.target.value)}>
                  <option value="all">All Employees</option>
                  <option value="remaining">All Remaining</option>
                  <option value="custom">Custom (select)</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Dynamic Multiplier</label>
                <input type="number" step="0.5" className={inp} value={rule.config?.dynamicMultiplier ?? 2}
                  onChange={(e) => updateRule(index, 'config.dynamicMultiplier', Number(e.target.value))} />
                <p className="text-[9px] text-slate-400 mt-0.5">Late min × this = required OT</p>
              </div>
              <div>
                <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Surplus Factor</label>
                <input type="number" step="0.5" className={inp} value={rule.config?.surplusFactor ?? 1}
                  onChange={(e) => updateRule(index, 'config.surplusFactor', Number(e.target.value))} />
                <p className="text-[9px] text-slate-400 mt-0.5">Extra OT × this = display only</p>
              </div>
            </div>
            {rule.applyTo === 'custom' && (
              <EmployeeSelector employees={employees} loading={loadingEmp}
                selected={rule.employees || []} assigned={assigned}
                onChange={(emps) => updateRule(index, 'employees', emps)} />
            )}
          </div>
        );
      })}
      <button onClick={addRule}
        className="w-full border-2 border-dashed border-blue-300 rounded-xl py-2.5 text-xs font-medium text-blue-600 hover:border-blue-500 hover:bg-blue-50 transition-colors">
        + Add Late-Offset OT Rule
      </button>
    </div>
  );
}

// ─── Shared Employee Selector ───────────────────────────────────────────────────

function EmployeeSelector({ employees, loading, selected, assigned, onChange }) {
  const [search, setSearch] = useState('');

  const filtered = employees.filter(emp => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (emp.name || '').toLowerCase().includes(q) || (emp.department || '').toLowerCase().includes(q);
  });

  return (
    <div className="mb-3">
      <label className="text-[10px] uppercase font-semibold text-slate-500 mb-1 block">Select Employees</label>
      <input
        type="text"
        placeholder="Search by name or department..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full mb-2 rounded border border-slate-200 px-2 py-1.5 text-xs outline-none focus:border-indigo-400"
      />
      <div className="border border-slate-200 rounded-lg p-2 max-h-40 overflow-y-auto space-y-1">
        {loading ? <p className="text-xs text-slate-400">Loading...</p> : (
          filtered.map(emp => {
            const empId = emp._id;
            const isAssignedElsewhere = assigned.has(empId);
            const isSelected = selected.includes(empId);
            return (
              <label key={empId}
                className={`flex items-center gap-2 px-2 py-1 rounded text-xs cursor-pointer ${isAssignedElsewhere ? 'opacity-40 cursor-not-allowed' : 'hover:bg-slate-50'}`}>
                <input type="checkbox" checked={isSelected} disabled={isAssignedElsewhere}
                  onChange={(e) => {
                    onChange(e.target.checked ? [...selected, empId] : selected.filter(id => id !== empId));
                  }} />
                <span className="font-medium">{emp.name}</span>
                {emp.department && <span className="text-slate-400">({emp.department})</span>}
                {isAssignedElsewhere && <span className="text-red-400 ml-auto text-[10px]">assigned elsewhere</span>}
              </label>
            );
          })
        )}
        {!loading && filtered.length === 0 && <p className="text-xs text-slate-400 text-center">No employees found</p>}
      </div>
    </div>
  );
}
