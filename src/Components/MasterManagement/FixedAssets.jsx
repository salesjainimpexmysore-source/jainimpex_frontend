import { useState, useEffect, useCallback } from "react";
import { Building2, Plus, Edit2, Trash2, X, RefreshCw, Loader, Calculator } from "lucide-react";
import apiService from "../../services/api";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const CATEGORIES = ['Land', 'Building', 'Machinery', 'Furniture', 'Vehicles', 'Computers', 'Office Equipment', 'Other'];
const METHODS = ['Straight Line', 'Written Down Value', 'None'];

const fyOptions = () => {
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const opts = [];
  for (let y = startYear; y >= startYear - 5; y--) opts.push(`${y}-${String((y + 1) % 100).padStart(2, "0")}`);
  return opts;
};

const emptyForm = {
  assetName: "", assetCategory: "Machinery", purchaseDate: new Date().toISOString().split("T")[0],
  purchaseValue: "", depreciationMethod: "Straight Line", depreciationRate: "", usefulLife: "",
  accumulatedDepreciation: "", location: "", serialNumber: "",
};

const FixedAssets = () => {
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({ message: "", type: "" });

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [showDep, setShowDep] = useState(false);
  const [depFY, setDepFY] = useState(fyOptions()[0]);
  const [depPreview, setDepPreview] = useState(null);
  const [depLoading, setDepLoading] = useState(false);
  const [depRunning, setDepRunning] = useState(false);

  const notify = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification({ message: "", type: "" }), 4000);
  };

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.getFixedAssets();
      if (res.success) { setAssets(res.data || []); setSummary(res.summary || null); }
    } catch (e) {
      console.error(e);
      notify("Failed to load fixed assets", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAssets(); }, [fetchAssets]);

  const openAdd = () => { setEditId(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (a) => {
    setEditId(a._id);
    setForm({
      assetName: a.assetName || "", assetCategory: a.assetCategory || "Machinery",
      purchaseDate: a.purchaseDate ? a.purchaseDate.split("T")[0] : "",
      purchaseValue: a.purchaseValue ?? "", depreciationMethod: a.depreciationMethod || "Straight Line",
      depreciationRate: a.depreciationRate ?? "", usefulLife: a.usefulLife ?? "",
      accumulatedDepreciation: a.accumulatedDepreciation ?? "", location: a.location || "", serialNumber: a.serialNumber || "",
    });
    setShowForm(true);
  };

  const submitForm = async () => {
    if (!form.assetName || !form.purchaseValue) { notify("Asset name and purchase value are required", "error"); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        purchaseValue: parseFloat(form.purchaseValue) || 0,
        depreciationRate: parseFloat(form.depreciationRate) || 0,
        usefulLife: parseFloat(form.usefulLife) || 0,
        accumulatedDepreciation: parseFloat(form.accumulatedDepreciation) || 0,
      };
      const res = editId
        ? await apiService.updateFixedAsset(editId, payload)
        : await apiService.createFixedAsset(payload);
      if (res.success) { notify(editId ? "Asset updated" : "Asset created"); setShowForm(false); fetchAssets(); }
      else notify(res.message || "Save failed", "error");
    } catch (e) {
      notify(e.response?.data?.message || "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const removeAsset = async (a) => {
    if (!window.confirm(`Delete asset "${a.assetName}"?`)) return;
    try {
      const res = await apiService.deleteFixedAsset(a._id);
      if (res.success) { notify("Asset deleted"); fetchAssets(); }
    } catch (e) {
      notify(e.response?.data?.message || "Delete failed", "error");
    }
  };

  const loadPreview = async () => {
    setDepLoading(true);
    setDepPreview(null);
    try {
      const res = await apiService.previewDepreciation(depFY);
      if (res.success) setDepPreview(res.data);
      else notify(res.message || "Preview failed", "error");
    } catch (e) {
      notify(e.response?.data?.message || "Preview failed", "error");
    } finally {
      setDepLoading(false);
    }
  };

  const doRun = async () => {
    if (!window.confirm(`Post depreciation for FY ${depFY}? This creates a journal voucher and updates each asset.`)) return;
    setDepRunning(true);
    try {
      const res = await apiService.runDepreciation(depFY);
      if (res.success) { notify(res.message); setShowDep(false); fetchAssets(); }
      else notify(res.message || "Run failed", "error");
    } catch (e) {
      notify(e.response?.data?.message || "Run failed", "error");
    } finally {
      setDepRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg"><Building2 className="h-6 w-6 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Fixed Assets</h1>
              <p className="text-sm text-gray-500">Asset register &amp; depreciation</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setShowDep(true); setDepPreview(null); }} className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
              <Calculator className="h-4 w-4" /> Run Depreciation
            </button>
            <button onClick={openAdd} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
              <Plus className="h-4 w-4" /> Add Asset
            </button>
          </div>
        </div>

        {notification.message && (
          <div className={`mb-4 p-3 rounded-lg ${notification.type === "error" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>{notification.message}</div>
        )}

        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Assets</p><p className="text-2xl font-bold text-gray-900">{summary.count}</p></div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Gross Value</p><p className="text-xl font-bold text-gray-900">{fmt(summary.grossValue)}</p></div>
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4"><p className="text-xs text-gray-500">Accum. Depreciation</p><p className="text-xl font-bold text-orange-600">{fmt(summary.accumulatedDepreciation)}</p></div>
            <div className="bg-indigo-600 rounded-xl shadow-sm p-4 text-white"><p className="text-xs opacity-90">Net Book Value</p><p className="text-xl font-bold">{fmt(summary.netValue)}</p></div>
          </div>
        )}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-indigo-600" /></div>
          ) : assets.length === 0 ? (
            <div className="text-center py-16 text-gray-400"><Building2 className="h-10 w-10 mx-auto mb-2 opacity-40" /><div>No fixed assets yet</div></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Code</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Asset</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Category</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Method</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Gross</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Accum. Dep.</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-indigo-700 uppercase">Net</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {assets.map((a) => (
                    <tr key={a._id} className="hover:bg-indigo-50/40">
                      <td className="px-4 py-2.5 font-mono text-gray-600">{a.assetCode}</td>
                      <td className="px-4 py-2.5 font-medium text-gray-900">{a.assetName}</td>
                      <td className="px-4 py-2.5 text-gray-600">{a.assetCategory}</td>
                      <td className="px-4 py-2.5 text-gray-600">{a.depreciationMethod}{a.depreciationRate ? ` @ ${a.depreciationRate}%` : ""}</td>
                      <td className="px-4 py-2.5 text-right">{fmt(a.purchaseValue)}</td>
                      <td className="px-4 py-2.5 text-right text-orange-600">{fmt(a.accumulatedDepreciation)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-indigo-700">{fmt((a.purchaseValue || 0) - (a.accumulatedDepreciation || 0))}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => openEdit(a)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"><Edit2 className="h-4 w-4" /></button>
                          <button onClick={() => removeAsset(a)} className="p-1.5 text-red-600 hover:bg-red-50 rounded"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex justify-between items-center">
              <h3 className="font-bold">{editId ? "Edit Asset" : "Add Fixed Asset"}</h3>
              <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Asset Name *</label>
                <input value={form.assetName} onChange={(e) => setForm((f) => ({ ...f, assetName: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
                  <select value={form.assetCategory} onChange={(e) => setForm((f) => ({ ...f, assetCategory: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date</label>
                  <input type="date" value={form.purchaseDate} onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Value *</label>
                  <input type="number" value={form.purchaseValue} onChange={(e) => setForm((f) => ({ ...f, purchaseValue: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Opening Accum. Dep.</label>
                  <input type="number" value={form.accumulatedDepreciation} onChange={(e) => setForm((f) => ({ ...f, accumulatedDepreciation: e.target.value }))} disabled={!!editId} className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-100" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Method</label>
                  <select value={form.depreciationMethod} onChange={(e) => setForm((f) => ({ ...f, depreciationMethod: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg">
                    {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rate %</label>
                  <input type="number" value={form.depreciationRate} onChange={(e) => setForm((f) => ({ ...f, depreciationRate: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Useful Life (yrs)</label>
                  <input type="number" value={form.usefulLife} onChange={(e) => setForm((f) => ({ ...f, usefulLife: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <p className="text-xs text-gray-400">Straight Line uses Rate% of cost (or cost ÷ useful life). WDV uses Rate% of net book value.</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                  <input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Serial No.</label>
                  <input value={form.serialNumber} onChange={(e) => setForm((f) => ({ ...f, serialNumber: e.target.value }))} className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={submitForm} disabled={saving} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50">{saving ? "Saving..." : "Save"}</button>
                <button onClick={() => setShowForm(false)} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Depreciation modal */}
      {showDep && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-purple-600 to-indigo-600 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><Calculator className="h-5 w-5" /> Run Depreciation</h3>
              <button onClick={() => setShowDep(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-end gap-2">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Financial Year</label>
                  <select value={depFY} onChange={(e) => { setDepFY(e.target.value); setDepPreview(null); }} className="px-3 py-2 border border-gray-300 rounded-lg">
                    {fyOptions().map((fy) => <option key={fy} value={fy}>FY {fy}</option>)}
                  </select>
                </div>
                <button onClick={loadPreview} className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  <RefreshCw className="h-4 w-4" /> Preview
                </button>
              </div>

              {depLoading ? (
                <div className="flex justify-center py-8"><Loader className="h-7 w-7 animate-spin text-purple-600" /></div>
              ) : depPreview ? (
                <>
                  {depPreview.alreadyPosted && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm">Depreciation for FY {depPreview.financialYear} has already been posted.</div>
                  )}
                  {depPreview.lines.length === 0 ? (
                    <div className="text-center py-6 text-gray-400">No depreciation to post for this year.</div>
                  ) : (
                    <>
                      <div className="overflow-x-auto border border-gray-100 rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Asset</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Gross</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Accum.</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Depreciation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {depPreview.lines.map((l) => (
                              <tr key={l.assetId}>
                                <td className="px-3 py-2">{l.assetName} <span className="text-gray-400 text-xs">({l.method})</span></td>
                                <td className="px-3 py-2 text-right">{fmt(l.grossValue)}</td>
                                <td className="px-3 py-2 text-right text-orange-600">{fmt(l.openingAccumulated)}</td>
                                <td className="px-3 py-2 text-right font-medium text-purple-700">{fmt(l.depreciation)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-purple-50 font-semibold">
                              <td className="px-3 py-2" colSpan={3}>Total Depreciation</td>
                              <td className="px-3 py-2 text-right text-purple-700">{fmt(depPreview.totalDepreciation)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                      <div className="text-xs text-gray-500">Posts a journal voucher: Dr Depreciation (expense) / Cr Accumulated Depreciation, and updates each asset's net book value.</div>
                      <button onClick={doRun} disabled={depRunning || depPreview.alreadyPosted} className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50">
                        {depRunning ? "Posting..." : depPreview.alreadyPosted ? "Already Posted" : `Post Depreciation for FY ${depPreview.financialYear}`}
                      </button>
                    </>
                  )}
                </>
              ) : (
                <div className="text-center py-6 text-gray-400 text-sm">Choose a financial year and click Preview.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FixedAssets;
