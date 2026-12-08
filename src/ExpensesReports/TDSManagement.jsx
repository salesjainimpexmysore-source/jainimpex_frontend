import { useState, useEffect, useCallback } from "react";
import { Landmark, Plus, X, RefreshCw, Loader, CheckCircle, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import Pagination, { paginate } from "../utils/Pagination";
import { TDS_SECTIONS as SECTIONS, todayISO } from "../utils/reportConstants";

const fnum = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const today = todayISO;

const emptyForm = {
  deducteeName: "", panNumber: "", section: "194C", natureOfPayment: "",
  baseAmount: "", tdsRate: "1", deductionDate: today(), referenceNumber: "", notes: "",
};

const TDSManagement = () => {
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({ message: "", type: "" });

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [depositId, setDepositId] = useState(null);
  const [depositForm, setDepositForm] = useState({ challanNumber: "", depositDate: today() });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const notify = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification({ message: "", type: "" }), 4000);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [eRes, sRes] = await Promise.all([apiService.getTDSEntries({ limit: 200 }), apiService.getTDSSummary()]);
      if (eRes.success) setEntries(eRes.data || []);
      if (sRes.success) setSummary(sRes.data || null);
    } catch (e) {
      console.error(e);
      notify("Failed to load TDS data", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const onSectionChange = (code) => {
    const s = SECTIONS.find((x) => x.code === code);
    setForm((f) => ({ ...f, section: code, tdsRate: s ? String(s.rate) : f.tdsRate }));
  };

  const computedTds = (() => {
    const b = parseFloat(form.baseAmount) || 0;
    const r = parseFloat(form.tdsRate) || 0;
    return (b * r) / 100;
  })();

  const submit = async () => {
    if (!form.deducteeName || !form.baseAmount) { notify("Deductee and base amount required", "error"); return; }
    setSaving(true);
    try {
      const res = await apiService.createTDSEntry({
        ...form,
        baseAmount: parseFloat(form.baseAmount) || 0,
        tdsRate: parseFloat(form.tdsRate) || 0,
      });
      if (res.success) { notify(res.message); setShowForm(false); setForm(emptyForm); fetchData(); }
      else notify(res.message || "Save failed", "error");
    } catch (e) {
      notify(e.response?.data?.message || "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const exportExcel = () => {
    if (!entries.length) return;
    const rows = entries.map((e) => ({
      Date: new Date(e.deductionDate).toLocaleDateString("en-IN"),
      Deductee: e.deducteeName,
      PAN: e.panNumber || "",
      Section: e.section,
      "Base Amount": e.baseAmount,
      "Rate %": e.tdsRate,
      TDS: e.tdsAmount,
      Status: e.status,
      Challan: e.challanNumber || "",
    }));
    downloadExcelWithLogging(rows, `TDS-Entries-${today()}.xlsx`, "Reports", "TDS Entries");
  };

  const exportPrint = () => {
    if (!entries.length) return;
    let body = "";
    if (summary) {
      body += `<table><thead><tr><th>Total Deducted</th><th>Deposited</th><th>Payable</th><th>Base</th></tr></thead><tbody>`;
      body += `<tr><td class="num">${fnum(summary.totals.totalTds)}</td><td class="num">${fnum(summary.totals.deposited)}</td><td class="num">${fnum(summary.totals.payable)}</td><td class="num">${fnum(summary.totals.totalBase)}</td></tr>`;
      body += `</tbody></table>`;
    }
    body += `<div class="section-title">TDS Entries</div>`;
    body += `<table><thead><tr><th>Date</th><th>Deductee</th><th>PAN</th><th>Section</th><th class="num">Base</th><th class="num">Rate %</th><th class="num">TDS</th><th>Status</th></tr></thead><tbody>`;
    entries.forEach((e) => {
      body += `<tr><td>${new Date(e.deductionDate).toLocaleDateString("en-IN")}</td><td>${e.deducteeName}</td><td>${e.panNumber || "-"}</td><td>${e.section}</td><td class="num">${fnum(e.baseAmount)}</td><td class="num">${e.tdsRate}</td><td class="num">${fnum(e.tdsAmount)}</td><td>${e.status}</td></tr>`;
    });
    body += `</tbody></table>`;
    printReport({ title: "TDS Statement", metaLines: [`Generated ${new Date().toLocaleDateString("en-IN")}`], bodyHtml: body });
  };

  const submitDeposit = async () => {
    try {
      const res = await apiService.depositTDS(depositId, depositForm);
      if (res.success) { notify(res.message); setDepositId(null); setDepositForm({ challanNumber: "", depositDate: today() }); fetchData(); }
      else notify(res.message || "Deposit failed", "error");
    } catch (e) {
      notify(e.response?.data?.message || "Deposit failed", "error");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-700 rounded-lg"><Landmark className="h-6 w-6 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">TDS Management</h1>
              <p className="text-sm text-gray-500">Tax deducted at source — deductions, deposits &amp; payable</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchData} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"><RefreshCw className="h-4 w-4" /> Refresh</button>
            <button onClick={exportExcel} disabled={!entries.length} className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300"><FileSpreadsheet className="h-4 w-4" /> Excel</button>
            <button onClick={exportPrint} disabled={!entries.length} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300"><Printer className="h-4 w-4" /> Print</button>
            <button onClick={() => { setForm(emptyForm); setShowForm(true); }} className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 text-white rounded-lg hover:bg-teal-800"><Plus className="h-4 w-4" /> Record TDS</button>
          </div>
        </div>

        {notification.message && (
          <div className={`mb-4 p-3 rounded-lg ${notification.type === "error" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>{notification.message}</div>
        )}

        {/* Summary */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Total TDS Deducted</p><p className="text-xl font-bold text-gray-900">{fmt(summary.totals.totalTds)}</p></div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Deposited</p><p className="text-xl font-bold text-green-600">{fmt(summary.totals.deposited)}</p></div>
            <div className="bg-teal-700 rounded-xl shadow-sm p-4 text-white"><p className="text-xs opacity-90">Payable (Outstanding)</p><p className="text-xl font-bold">{fmt(summary.totals.payable)}</p></div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Base Amount</p><p className="text-xl font-bold text-gray-900">{fmt(summary.totals.totalBase)}</p></div>
          </div>
        )}

        {/* Section-wise summary */}
        {summary && summary.sections.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-4">
            <div className="px-4 py-2 border-b border-gray-100 text-sm font-semibold text-gray-700">Section-wise Summary</div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-500">Section</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-500">Base</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-500">TDS</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-500">Deposited</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-500">Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {summary.sections.map((s) => (
                  <tr key={s.section}>
                    <td className="px-4 py-2 font-medium">{s.section}</td>
                    <td className="px-4 py-2 text-right">{fmt(s.totalBase)}</td>
                    <td className="px-4 py-2 text-right">{fmt(s.totalTds)}</td>
                    <td className="px-4 py-2 text-right text-green-600">{fmt(s.deposited)}</td>
                    <td className="px-4 py-2 text-right font-semibold text-teal-700">{fmt(s.payable)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Entries */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-teal-700" /></div>
          ) : entries.length === 0 ? (
            <div className="text-center py-16 text-gray-400"><Landmark className="h-10 w-10 mx-auto mb-2 opacity-40" /><div>No TDS entries yet</div></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Deductee</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">PAN</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Section</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Base</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Rate</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">TDS</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Status</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginate(entries, page, pageSize).map((e) => (
                    <tr key={e._id} className="hover:bg-teal-50/40">
                      <td className="px-4 py-2.5">{new Date(e.deductionDate).toLocaleDateString("en-IN")}</td>
                      <td className="px-4 py-2.5 font-medium text-gray-900">{e.deducteeName}</td>
                      <td className="px-4 py-2.5 font-mono text-gray-500">{e.panNumber || "—"}</td>
                      <td className="px-4 py-2.5">{e.section}</td>
                      <td className="px-4 py-2.5 text-right">{fmt(e.baseAmount)}</td>
                      <td className="px-4 py-2.5 text-right">{e.tdsRate}%</td>
                      <td className="px-4 py-2.5 text-right font-semibold">{fmt(e.tdsAmount)}</td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${e.status === "Deposited" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{e.status}</span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {e.status === "Deducted" ? (
                          <button onClick={() => { setDepositId(e._id); setDepositForm({ challanNumber: "", depositDate: today() }); }} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-teal-700 bg-teal-50 hover:bg-teal-100 rounded">
                            <CheckCircle className="h-3.5 w-3.5" /> Deposit
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">{e.challanNumber || "—"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {entries.length > 0 && (
            <Pagination page={page} totalItems={entries.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
          )}
        </div>
      </div>

      {/* Record TDS modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-cyan-700 text-white flex justify-between items-center">
              <h3 className="font-bold">Record TDS Deduction</h3>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Deductee Name *</label>
                <input value={form.deducteeName} onChange={(e) => setForm((f) => ({ ...f, deducteeName: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">PAN</label>
                  <input value={form.panNumber} onChange={(e) => setForm((f) => ({ ...f, panNumber: e.target.value.toUpperCase() }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Section</label>
                  <select value={form.section} onChange={(e) => onSectionChange(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {SECTIONS.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Base Amount *</label>
                  <input type="number" value={form.baseAmount} onChange={(e) => setForm((f) => ({ ...f, baseAmount: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rate %</label>
                  <input type="number" value={form.tdsRate} onChange={(e) => setForm((f) => ({ ...f, tdsRate: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">TDS Amount</label>
                  <div className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg font-semibold text-teal-700">{fmt(computedTds)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Deduction Date</label>
                  <input type="date" value={form.deductionDate} onChange={(e) => setForm((f) => ({ ...f, deductionDate: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reference (Invoice/Payment)</label>
                  <input value={form.referenceNumber} onChange={(e) => setForm((f) => ({ ...f, referenceNumber: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="text-xs text-gray-400">Posts: Dr Sundry Creditors / Cr TDS Payable. Default rates are reference only — verify per current rules.</div>
              <div className="flex gap-2 pt-2">
                <button onClick={submit} disabled={saving} className="flex-1 px-4 py-2 bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50">{saving ? "Saving..." : "Record TDS"}</button>
                <button onClick={() => setShowForm(false)} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Deposit modal */}
      {depositId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-green-600 to-teal-600 text-white flex justify-between items-center">
              <h3 className="font-bold">Deposit TDS</h3>
              <button onClick={() => setDepositId(null)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Challan Number</label>
                <input value={depositForm.challanNumber} onChange={(e) => setDepositForm((f) => ({ ...f, challanNumber: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Deposit Date</label>
                <input type="date" value={depositForm.depositDate} onChange={(e) => setDepositForm((f) => ({ ...f, depositDate: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="text-xs text-gray-400">Posts: Dr TDS Payable / Cr Bank Account.</div>
              <div className="flex gap-2 pt-2">
                <button onClick={submitDeposit} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">Confirm Deposit</button>
                <button onClick={() => setDepositId(null)} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TDSManagement;
