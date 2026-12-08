import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Trash2,
  Gift,
  Loader,
  RefreshCw,
  Calendar,
  Percent,
  Package,
  Target,
  Eye,
  X,
  Edit,
  Save,
  CheckCircle2,
  Clock,
  IndianRupee,
  Search,
  Filter,
  Award,
  Layers,
  FileText,
  AlertTriangle,
  TrendingUp,
  Building2,
  MapPin,
  Star,
  Ban,
  Users,
  BarChart3,
} from "lucide-react";
import apiService from "../services/api";
import SchemeForm from "./SchemeForm.jsx";
import SchemeDetailsDrawer from "./SchemeDetailsDrawer.jsx";
import { readField, pluckArray } from "./schemePayload.js";
import { REWARD_LABELS, STATUS_STYLES, inr, fmtDate } from "./schemeLabels.js";

/* -------------------------------------------------------------------------
 * Scheme & Rewards module
 *
 * Tabs:
 *   Schemes      — the slab-based offer master (Scheme Code is the identity)
 *   Progress     — live per dealer x scheme accumulation, route-wise filter
 *   Rewards      — detected entitlements the user edits / rejects / processes
 *   Reports      — which offer, who availed it, and how much
 * ------------------------------------------------------------------------- */

const TABS = [
  { id: "schemes", label: "Schemes", icon: Award },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "rewards", label: "Rewards", icon: Gift },
  { id: "reports", label: "Reports", icon: BarChart3 },
];

// REWARD_LABELS / STATUS_STYLES / inr / fmtDate now live in ./schemeLabels.js so
// the details drawer renders exactly the same vocabulary.

const Badge = ({ status }) => (
  <span className={`rounded border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status] || STATUS_STYLES.Draft}`}>
    {status}
  </span>
);

const Spinner = ({ label = "Loading…" }) => (
  <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
    <Loader size={18} className="animate-spin" />
    <span className="text-sm">{label}</span>
  </div>
);

const EmptyState = ({ icon, title, hint }) => {
  const IconComponent = icon || Award;
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 bg-white py-16 text-center">
      <IconComponent size={28} className="text-gray-400" />
      <p className="text-sm font-medium text-gray-600">{title}</p>
      {hint && <p className="max-w-sm text-xs text-gray-500">{hint}</p>}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Reward detail / edit drawer                                         */
/* ------------------------------------------------------------------ */

const RewardDrawer = ({ item, onClose, onSaved }) => {
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!item) return;
    setForm({
      rewardType: item.rewardType || "points",
      rewardPoints: item.rewardPoints ?? item.detectedReward?.points ?? 0,
      rewardPercentage: item.rewardPercentage ?? item.detectedReward?.percentage ?? 0,
      rewardAmount: item.rewardAmount ?? item.detectedReward?.amount ?? 0,
      rewardFreeItemQuantity: item.rewardFreeItemQuantity ?? item.detectedReward?.freeItemQuantity ?? 0,
      rewardGiftName: item.rewardGiftName ?? item.detectedReward?.giftName ?? "",
      rewardDescription: item.rewardDescription ?? item.detectedReward?.description ?? "",
      remarks: item.remarks || "",
    });
    setError("");
  }, [item]);

  if (!item) return null;

  const locked = item.status === "Given" || item.status === "Rejected";
  const detected = item.detectedReward || {};

  const act = async (kind) => {
    setBusy(kind);
    setError("");
    try {
      if (kind === "save") {
        await apiService.editSchemeEntitlement(item._id, { ...form, note: "Edited from Rewards module" });
      } else if (kind === "reject") {
        await apiService.rejectSchemeEntitlement(item._id, { reason: form.remarks || "Rejected" });
      } else if (kind === "process") {
        // Points/quantity rewards have no percentage; send the full detected value.
        await apiService.processSchemeEntitlement(item._id, { remarks: form.remarks });
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e?.response?.data?.message || e.message || "Something went wrong");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-gray-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
          <div>
            <div className="flex items-center gap-2">
              <Gift size={17} className="text-indigo-600" />
              <h2 className="text-base font-semibold text-gray-900">
                {REWARD_LABELS[item.rewardType] || item.rewardType}
              </h2>
              <Badge status={item.status} />
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-indigo-700">
              {item.schemeCode} · Slab {item.slabLabel || item.slabSeq}
            </p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Detected vs final */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Detected by the engine
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {detected.points > 0 && <div className="text-gray-700">Points: <span className="font-semibold text-gray-900">{detected.points}</span></div>}
              {detected.percentage > 0 && <div className="text-gray-700">Percentage: <span className="font-semibold text-gray-900">{detected.percentage}%</span></div>}
              {detected.amount > 0 && <div className="text-gray-700">Amount: <span className="font-semibold text-gray-900">{inr(detected.amount)}</span></div>}
              {detected.freeItemQuantity > 0 && (
                <div className="text-gray-700">
                  Free Qty: <span className="font-semibold text-gray-900">{detected.freeItemQuantity}× {item.rewardFreeItemProductName || item.detectedReward?.freeItemProduct?.itemName || 'Product'}</span>
                </div>
              )}
              {detected.giftName && <div className="text-gray-700">Gift: <span className="font-semibold text-gray-900">{detected.giftName}</span></div>}
              {detected.description && <div className="col-span-2 text-gray-500">{detected.description}</div>}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-gray-200 pt-2 text-[11px]">
              <div className="flex justify-between"><dt className="text-gray-500">Dealer</dt><dd className="text-gray-700">{item.dealerName || "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Route</dt><dd className="text-gray-700">{item.routeName || "—"}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Achieved</dt><dd className="text-gray-700">{item.measuredValue} ({item.basis})</dd></div>
              {item.product && (
                <div className="flex justify-between">
                  <dt className="text-gray-500">Product</dt>
                  <dd className="text-gray-700">
                    {item.product.itemName || item.product.productCode || "Product"}
                    {item.ladderLabel ? ` · ${item.ladderLabel}` : ""}
                  </dd>
                </div>
              )}
              <div className="flex justify-between"><dt className="text-gray-500">Invoice</dt><dd className="text-gray-700">{item.invoiceNumber || "—"}</dd></div>
            </dl>
          </section>

          {/* Editable final reward */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              What to give
            </h3>
            {locked && (
              <p className="rounded border border-gray-300 bg-gray-50 p-2 text-[11px] text-gray-500">
                This reward is already {item.status.toLowerCase()} and can no longer be changed.
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs text-gray-500">Reward Type</label>
              <select
                value={form.rewardType}
                disabled={locked}
                onChange={(e) => setForm({ ...form, rewardType: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
              >
                {Object.entries(REWARD_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>

            {form.rewardType === "points" && (
              <div>
                <label className="mb-1 block text-xs text-gray-500">Points to give</label>
                <input type="number" min="0" disabled={locked} value={form.rewardPoints}
                  onChange={(e) => setForm({ ...form, rewardPoints: e.target.value })}
                  className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60" />
              </div>
            )}

            {(form.rewardType === "creditNote" || form.rewardType === "cashback" || form.rewardType === "discount") && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Percentage %</label>
                  <input type="number" min="0" max="100" disabled={locked} value={form.rewardPercentage}
                    onChange={(e) => setForm({ ...form, rewardPercentage: e.target.value })}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60" />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Amount ₹</label>
                  <input type="number" min="0" disabled={locked} value={form.rewardAmount}
                    onChange={(e) => setForm({ ...form, rewardAmount: e.target.value })}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60" />
                </div>
              </div>
            )}

            {form.rewardType === "freeItem" && (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Free quantity</label>
                  <input type="number" min="0" disabled={locked} value={form.rewardFreeItemQuantity}
                    onChange={(e) => setForm({ ...form, rewardFreeItemQuantity: e.target.value })}
                    className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60" />
                </div>
                {(item.rewardFreeItemProductName || item.detectedReward?.freeItemProduct?.itemName) && (
                  <div className="rounded border border-indigo-200 bg-indigo-50/50 p-2 text-xs text-indigo-900">
                    <span className="text-gray-500">Product to give: </span>
                    <span className="font-semibold">{item.rewardFreeItemProductName || item.detectedReward?.freeItemProduct?.itemName}</span>
                  </div>
                )}
              </div>
            )}

            {form.rewardType === "gift" && (
              <div>
                <label className="mb-1 block text-xs text-gray-500">Gift name</label>
                <input type="text" disabled={locked} value={form.rewardGiftName}
                  onChange={(e) => setForm({ ...form, rewardGiftName: e.target.value })}
                  className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60" />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs text-gray-500">Remarks</label>
              <textarea rows={2} value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none" />
            </div>
          </section>

          {/* History */}
          {(item.editHistory || []).length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">History</h3>
              <ul className="space-y-1.5">
                {item.editHistory.map((h, i) => (
                  <li key={i} className="flex items-start gap-2 text-[11px] text-gray-500">
                    <Clock size={11} className="mt-0.5 shrink-0" />
                    <span>
                      <span className="font-medium text-gray-700">{h.action}</span>
                      {h.note ? ` — ${h.note}` : ""}
                      {h.performedAt ? ` · ${fmtDate(h.performedAt)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded border border-rose-300 bg-rose-50 p-2 text-xs text-rose-700">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-3">
          {!locked && (
            <>
              <button onClick={() => act("reject")} disabled={!!busy}
                className="flex items-center gap-1.5 rounded border border-rose-300 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 disabled:opacity-60">
                {busy === "reject" ? <Loader size={13} className="animate-spin" /> : <Ban size={13} />} Reject
              </button>
              <button onClick={() => act("save")} disabled={!!busy}
                className="flex items-center gap-1.5 rounded border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-60">
                {busy === "save" ? <Loader size={13} className="animate-spin" /> : <Save size={13} />} Save
              </button>
              <button onClick={() => act("process")} disabled={!!busy}
                className="flex items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-60">
                {busy === "process" ? <Loader size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Process & Give
              </button>
            </>
          )}
          {locked && (
            <button onClick={onClose}
              className="rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main page                                                          */
/* ------------------------------------------------------------------ */

const SchemeManagement = () => {
  const [tab, setTab] = useState("schemes");
  const [toast, setToast] = useState(null);

  // Schemes
  const [schemes, setSchemes] = useState([]);
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  // The scheme whose full details are open in the read-only drawer.
  const [detailsScheme, setDetailsScheme] = useState(null);
  const [saving, setSaving] = useState(false);
  const [schemeFilters, setSchemeFilters] = useState({ search: "", status: "", scopeLevel: "" });

  // Progress — "who achieved this offer?"
  //
  // `status` replaces the old `hasPending` toggle and adds the two questions that
  // were previously unanswerable: who has ACHIEVED, and who has NOT yet.
  const [progress, setProgress] = useState([]);
  const [progressSummary, setProgressSummary] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [progressFilters, setProgressFilters] = useState({
    search: "",
    scheme: "",
    route: "",
    region: "",
    status: "",
    rewardType: "",
    from: "",
    to: "",
  });

  // Rewards
  const [rewards, setRewards] = useState([]);
  const [loadingRewards, setLoadingRewards] = useState(false);
  const [rewardFilters, setRewardFilters] = useState({ status: "Pending", rewardType: "", route: "", search: "" });
  const [selectedReward, setSelectedReward] = useState(null);

  // Reports
  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportRange, setReportRange] = useState({ from: "", to: "" });

  // Filter options + masters
  const [options, setOptions] = useState({ schemes: [], routes: [], regions: [] });
  const [masters, setMasters] = useState({ brands: [], categories: [], subcategories: [], products: [] });

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadOptions = useCallback(async () => {
    try {
      const res = await apiService.getSchemeFilterOptions();
      setOptions(readField(res, "data", { schemes: [], routes: [], regions: [] }));
    } catch (e) {
      console.error("filter options:", e.message);
    }
  }, []);

  const loadMasters = useCallback(async () => {
    try {
      const [b, c, s, p] = await Promise.all([
        apiService.getBrands?.({ limit: 500 }).catch(() => null),
        apiService.getCategories?.({ limit: 500 }).catch(() => null),
        apiService.getSubcategories?.({ limit: 500 }).catch(() => null),
        apiService.getProducts?.({ limit: 500 }).catch(() => null),
      ]);

      // The four master endpoints are NOT consistent in what they return:
      //   /brands        -> { success, brands, data }
      //   /categories    -> { success, categories, data }
      //   /subcategories -> { success, subcategories }        (no `data`)
      //   /products      -> { success, products, pagination }  (no `data`)
      // Reading only `.data` silently yields [] for subcategories and products,
      // which is what made "Products (0 selected)" show up.
      setMasters({
        brands: pluckArray(b, "brands"),
        categories: pluckArray(c, "categories"),
        subcategories: pluckArray(s, "subcategories"),
        products: pluckArray(p, "products"),
      });
    } catch (e) {
      console.error("masters:", e.message);
    }
  }, []);

  const loadSchemes = useCallback(async () => {
    setLoadingSchemes(true);
    try {
      const params = { limit: 100 };
      if (schemeFilters.search) params.search = schemeFilters.search;
      if (schemeFilters.status) params.status = schemeFilters.status;
      if (schemeFilters.scopeLevel) params.scopeLevel = schemeFilters.scopeLevel;
      const res = await apiService.getSchemes(params);
      setSchemes(readField(res, "data", []));
    } catch (e) {
      console.error("getSchemes:", e.message);
      notify("error", "Could not load schemes");
    } finally {
      setLoadingSchemes(false);
    }
  }, [schemeFilters]);

  const loadProgress = useCallback(async () => {
    setLoadingProgress(true);
    try {
      const params = { limit: 100 };
      // Everything is filtered server-side so the counts and the pages agree.
      if (progressFilters.search) params.search = progressFilters.search;
      if (progressFilters.scheme) params.scheme = progressFilters.scheme;
      if (progressFilters.route) params.route = progressFilters.route;
      if (progressFilters.region) params.region = progressFilters.region;
      if (progressFilters.rewardType) params.rewardType = progressFilters.rewardType;
      if (progressFilters.from) params.from = progressFilters.from;
      if (progressFilters.to) params.to = progressFilters.to;

      if (progressFilters.status === "achieved") params.achieved = "true";
      else if (progressFilters.status === "progress") params.achieved = "false";
      else if (progressFilters.status === "owing") params.hasPending = "true";

      const res = await apiService.getSchemeProgress(params);
      setProgress(readField(res, "data", []));
      setProgressSummary(readField(res, "summary", null));
    } catch (e) {
      console.error("getSchemeProgress:", e.message);
      notify("error", "Could not load scheme progress");
    } finally {
      setLoadingProgress(false);
    }
  }, [progressFilters]);

  const loadRewards = useCallback(async () => {
    setLoadingRewards(true);
    try {
      const params = { limit: 100 };
      if (rewardFilters.status) params.status = rewardFilters.status;
      if (rewardFilters.rewardType) params.rewardType = rewardFilters.rewardType;
      if (rewardFilters.route) params.route = rewardFilters.route;
      if (rewardFilters.search) params.search = rewardFilters.search;
      const res = await apiService.getSchemeEntitlements(params);
      setRewards(readField(res, "data", []));
    } catch (e) {
      console.error("getSchemeEntitlements:", e.message);
      notify("error", "Could not load rewards");
    } finally {
      setLoadingRewards(false);
    }
  }, [rewardFilters]);

  const loadReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const params = {};
      if (reportRange.from) params.from = reportRange.from;
      if (reportRange.to) params.to = reportRange.to;
      const res = await apiService.getSchemeReport(params);
      setReport(readField(res, "data", null));
    } catch (e) {
      console.error("getSchemeReport:", e.message);
      notify("error", "Could not load the report");
    } finally {
      setLoadingReport(false);
    }
  }, [reportRange]);

  useEffect(() => { loadOptions(); loadMasters(); }, [loadOptions, loadMasters]);
  useEffect(() => { if (tab === "schemes") loadSchemes(); }, [tab, loadSchemes]);
  useEffect(() => { if (tab === "progress") loadProgress(); }, [tab, loadProgress]);
  useEffect(() => { if (tab === "rewards") loadRewards(); }, [tab, loadRewards]);
  useEffect(() => { if (tab === "reports") loadReport(); }, [tab, loadReport]);

  const saveScheme = async (payload) => {
    setSaving(true);
    try {
      if (editing?._id) {
        await apiService.updateScheme(editing._id, payload);
        notify("success", `Scheme ${payload.schemeCode} updated`);
      } else {
        await apiService.createScheme(payload);
        notify("success", `Scheme ${payload.schemeCode} created`);
      }
      setShowForm(false);
      setEditing(null);
      loadSchemes();
      loadOptions();
    } catch (e) {
      notify("error", e?.response?.data?.message || "Could not save the scheme");
    } finally {
      setSaving(false);
    }
  };

  const removeScheme = async (scheme) => {
    if (!window.confirm(`Delete scheme ${scheme.schemeCode}?`)) return;
    try {
      const res = await apiService.deleteScheme(scheme._id);
      notify("success", readField(res, "message", "Scheme removed"));
      loadSchemes();
    } catch (e) {
      notify("error", e?.response?.data?.message || "Could not delete the scheme");
    }
  };

  const counts = useMemo(() => ({
    schemes: schemes.length,
    progress: progress.length,
    rewards: rewards.filter((r) => r.status === "Pending").length,
  }), [schemes, progress, rewards]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      {toast && (
        <div className={`fixed right-4 top-4 z-[60] flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm shadow-lg ${
          toast.type === "success"
            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
            : "border-rose-300 bg-rose-50 text-rose-800"
        }`}>
          {toast.type === "success" ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
            <Award size={20} className="text-indigo-600" />
            Schemes & Rewards
          </h1>
          <p className="mt-0.5 text-xs text-gray-500">
            Slab-based offers. Progress accumulates per dealer across every order in the
            validity window; rewards are detected and released from here.
          </p>
        </div>
        {tab === "schemes" && (
          <button
            onClick={() => { setEditing(null); setShowForm(true); }}
            className="flex items-center gap-2 rounded bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            <Plus size={15} /> New Scheme
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
        {TABS.map(({ id, label, icon }) => {
          const active = tab === id;
          const count = id === "rewards" ? counts.rewards : null;
          const IconComponent = icon;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded px-4 py-2 text-sm font-medium transition ${
                active ? "bg-indigo-600 text-white" : "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              }`}
            >
              <IconComponent size={15} />
              {label}
              {count > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-semibold text-slate-900">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ------------------------------ SCHEMES ------------------------------ */}
      {tab === "schemes" && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={schemeFilters.search}
                onChange={(e) => setSchemeFilters({ ...schemeFilters, search: e.target.value })}
                placeholder="Search by code or name…"
                className="w-full rounded border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <select
              value={schemeFilters.status}
              onChange={(e) => setSchemeFilters({ ...schemeFilters, status: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              {["Draft", "Active", "Paused", "Expired", "Cancelled"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={schemeFilters.scopeLevel}
              onChange={(e) => setSchemeFilters({ ...schemeFilters, scopeLevel: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All scopes</option>
              {["all", "brand", "category", "subcategory", "product", "mix"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <button onClick={loadSchemes} className="rounded border border-gray-300 bg-white p-2 text-gray-500 hover:bg-gray-100">
              <RefreshCw size={15} className={loadingSchemes ? "animate-spin" : ""} />
            </button>
          </div>

          {loadingSchemes ? (
            <Spinner label="Loading schemes…" />
          ) : schemes.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No schemes yet"
              hint="Create your first slab-based offer — e.g. buy 10 pcs get 1 free, or ₹1,00,000 purchase earns 800 points."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5">Scheme Code</th>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Scope</th>
                    <th className="px-4 py-2.5">Measures</th>
                    <th className="px-4 py-2.5 text-center">Slabs</th>
                    <th className="px-4 py-2.5">Validity</th>
                    <th className="px-4 py-2.5">Delivery</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {schemes.map((s) => (
                    <tr key={s._id} className="hover:bg-gray-50">
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailsScheme(s)}
                          className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          title="View full details"
                        >
                          {s.schemeCode}
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailsScheme(s)}
                          className="text-left font-medium text-gray-800 hover:text-indigo-700"
                          title="View full details"
                        >
                          {s.schemeName}
                        </button>
                        {s.description && (
                          <p className="text-[11px] text-gray-500">{s.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {(s.scope?.level || "all") === "all" ? "All products" : s.scope.level}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {s.condition?.basis === "amount" ? "Amount ₹" : "Quantity"}
                        <span className="ml-1 text-gray-400">
                          / {s.condition?.accumulation === "perInvoice" ? "per invoice" : "cumulative"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                          {s.slabs?.length || 0}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {fmtDate(s.validFrom)} → {fmtDate(s.validTo)}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {s.redemptionMode === "autoAtInvoice" ? (
                          <span className="text-emerald-600">Auto at invoice</span>
                        ) : (
                          <span className="text-amber-600">Manual</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5"><Badge status={s.status} /></td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => setDetailsScheme(s)}
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-indigo-600"
                            title="View full details"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => { setEditing(s); setShowForm(true); }}
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-indigo-600"
                            title="Edit"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => removeScheme(s)}
                            className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ------------------------------ PROGRESS ------------------------------ */}
      {tab === "progress" && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={progressFilters.search}
                onChange={(e) => setProgressFilters({ ...progressFilters, search: e.target.value })}
                placeholder="Search dealer or scheme…"
                className="w-full rounded border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <select
              value={progressFilters.scheme}
              onChange={(e) => setProgressFilters({ ...progressFilters, scheme: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All offers</option>
              {(options.schemes || []).map((s) => (
                <option key={s.schemeId} value={s.schemeId}>
                  {s.schemeCode} — {s.schemeName}
                </option>
              ))}
            </select>
            <select
              value={progressFilters.status}
              onChange={(e) => setProgressFilters({ ...progressFilters, status: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Anyone tracked</option>
              <option value="achieved">Achieved the offer</option>
              <option value="progress">Not achieved yet</option>
              <option value="owing">Owing a reward</option>
            </select>
            <select
              value={progressFilters.rewardType}
              onChange={(e) => setProgressFilters({ ...progressFilters, rewardType: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All reward types</option>
              {Object.entries(REWARD_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <select
              value={progressFilters.route}
              onChange={(e) => setProgressFilters({ ...progressFilters, route: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All routes</option>
              {(options.routes || []).map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
            <select
              value={progressFilters.region}
              onChange={(e) => setProgressFilters({ ...progressFilters, region: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All regions</option>
              {(options.regions || []).map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-gray-500">Window from</span>
              <input
                type="date"
                value={progressFilters.from}
                onChange={(e) => setProgressFilters({ ...progressFilters, from: e.target.value })}
                className="rounded border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
              <span className="text-[11px] text-gray-500">to</span>
              <input
                type="date"
                value={progressFilters.to}
                onChange={(e) => setProgressFilters({ ...progressFilters, to: e.target.value })}
                className="rounded border border-gray-300 bg-white px-2 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              onClick={() => setProgressFilters({
                search: "", scheme: "", route: "", region: "",
                status: "", rewardType: "", from: "", to: "",
              })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-600 hover:bg-gray-100"
            >
              Clear
            </button>
            <button onClick={loadProgress} className="rounded border border-gray-300 bg-white p-2 text-gray-500 hover:bg-gray-100">
              <RefreshCw size={15} className={loadingProgress ? "animate-spin" : ""} />
            </button>
          </div>

          {/* Headline counts for the current filter, independent of paging. */}
          {progressSummary && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-700">
                {progressSummary.total} dealer × offer tracked
              </span>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                {progressSummary.achieved} achieved
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                {progressSummary.owing} owing a reward
              </span>
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-600">
                {progressSummary.inProgress} still in progress
              </span>
            </div>
          )}

          {loadingProgress ? (
            <Spinner label="Loading progress…" />
          ) : progress.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No progress recorded yet"
              hint="Progress appears as soon as a sales order containing scheme products is saved."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5">Dealer</th>
                    <th className="px-4 py-2.5">Scheme</th>
                    <th className="px-4 py-2.5">Window</th>
                    <th className="px-4 py-2.5 text-right">Measured</th>
                    <th className="px-4 py-2.5 text-right">Next Slab</th>
                    <th className="px-4 py-2.5">Reward won</th>
                    <th className="px-4 py-2.5 text-center">Achieved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {progress.map((row) => {
                    const measured = row.basis === "amount" ? row.measuredAmount : row.measuredQuantity;
                    const achieved = (row.achievements || []).filter((a) => !a.revocationPending);
                    const pendingCount = achieved.filter((a) => !a.redeemed).length;
                    return (
                      <tr key={row._id} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-gray-800">{row.dealerName || row.dealer?.name || "—"}</p>
                          <p className="text-[11px] text-gray-500">
                            {row.dealerCode || row.dealer?.code || ""}
                            {row.dealer?.routeId?.name ? ` · ${row.dealer.routeId.name}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs text-indigo-700">
                            {row.schemeCode}
                          </span>
                          <p className="mt-0.5 text-[11px] text-gray-500">{row.schemeName}</p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-gray-500">
                          {fmtDate(row.windowFrom)} → {fmtDate(row.windowTo)}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="font-semibold text-gray-900">
                            {row.basis === "amount" ? inr(measured) : measured}
                          </span>
                          <p className="text-[11px] text-gray-500">{row.basis}</p>
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs text-gray-500">
                          {row.nextSlabFrom == null ? (
                            // `null` means either "at the top slab" or "never computed".
                            // Saying "Top slab reached" at Measured 0 is simply wrong and
                            // sends people looking for a bug in the wrong place.
                            measured > 0 ? (
                              <span className="text-emerald-600">Top slab reached</span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )
                          ) : (
                            <>
                              {row.basis === "amount" ? inr(row.nextSlabFrom) : row.nextSlabFrom}
                              <p className="text-[11px] text-amber-600">
                                {row.basis === "amount"
                                  ? `${inr(Math.max(0, row.nextSlabFrom - measured))} to go`
                                  : `${Math.max(0, row.nextSlabFrom - measured)} more`}
                              </p>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {/* WHAT the dealer won — the point of "who achieved this offer".
                              A bucket can hold more than one ladder (flat + per-product),
                              so every live achievement is listed. */}
                          {achieved.length === 0 ? (
                            <span className="text-gray-400">—</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {achieved.map((a, i) => {
                                const snap = a.rewardSnapshot || {};
                                const bits = [];
                                if (Number(snap.points) > 0) bits.push(`${snap.points} pts`);
                                if (Number(snap.percentage) > 0) bits.push(`${snap.percentage}%`);
                                if (Number(snap.amount) > 0) bits.push(inr(snap.amount));
                                if (Number(snap.freeItemQuantity) > 0) bits.push(`${snap.freeItemQuantity} free`);
                                if (snap.giftName) bits.push(snap.giftName);
                                return (
                                  <li key={a._id || i} className="flex flex-wrap items-center gap-1.5">
                                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">
                                      {REWARD_LABELS[a.rewardType] || a.rewardType}
                                    </span>
                                    <span className="text-gray-700">
                                      {bits.length > 0 ? bits.join(" + ") : "—"}
                                    </span>
                                    <span className="text-gray-400">slab {a.slabSeq}</span>
                                    {a.productName && (
                                      <span className="text-indigo-700">{a.productName}</span>
                                    )}
                                    <span className={a.redeemed ? "text-emerald-600" : "text-amber-600"}>
                                      {a.redeemed ? "given" : "pending"}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {achieved.length === 0 ? (
                            <span className="text-xs text-gray-400">—</span>
                          ) : (
                            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              pendingCount > 0
                                ? "bg-amber-50 text-amber-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}>
                              {achieved.length} slab{achieved.length > 1 ? "s" : ""}
                              {pendingCount > 0 ? ` · ${pendingCount} pending` : ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ------------------------------ REWARDS ------------------------------ */}
      {tab === "rewards" && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={rewardFilters.search}
                onChange={(e) => setRewardFilters({ ...rewardFilters, search: e.target.value })}
                placeholder="Search dealer, code or scheme…"
                className="w-full rounded border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder-gray-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <select
              value={rewardFilters.status}
              onChange={(e) => setRewardFilters({ ...rewardFilters, status: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All statuses</option>
              {["Pending", "Partially Given", "Given", "Rejected", "Revoked"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={rewardFilters.rewardType}
              onChange={(e) => setRewardFilters({ ...rewardFilters, rewardType: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All reward types</option>
              {Object.entries(REWARD_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
            <select
              value={rewardFilters.route}
              onChange={(e) => setRewardFilters({ ...rewardFilters, route: e.target.value })}
              className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All routes</option>
              {(options.routes || []).map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
            <button onClick={loadRewards} className="rounded border border-gray-300 bg-white p-2 text-gray-500 hover:bg-gray-100">
              <RefreshCw size={15} className={loadingRewards ? "animate-spin" : ""} />
            </button>
          </div>

          <p className="mb-3 rounded border border-indigo-200 bg-indigo-50 p-2.5 text-[11px] text-indigo-800">
            These rewards were detected automatically when invoices were approved. Decide what
            to actually give — you can edit the amount, reject it, or process it and hand it over.
          </p>

          {loadingRewards ? (
            <Spinner label="Loading rewards…" />
          ) : rewards.length === 0 ? (
            <EmptyState
              icon={Gift}
              title="Nothing waiting"
              hint="Rewards appear here once a dealer crosses a slab on an approved invoice."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5">Scheme Code</th>
                    <th className="px-4 py-2.5">Dealer</th>
                    <th className="px-4 py-2.5">Route</th>
                    <th className="px-4 py-2.5">Slab / Achieved</th>
                    <th className="px-4 py-2.5">Reward</th>
                    <th className="px-4 py-2.5">Detected</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {rewards.map((r) => {
                    const d = r.detectedReward || {};
                    const detectedText =
                      r.rewardType === "points" ? `${d.points || 0} pts`
                      : r.rewardType === "freeItem" ? `${d.freeItemQuantity || r.rewardFreeItemQuantity || 0}× ${r.rewardFreeItemProductName || d.freeItemProduct?.itemName || "Item"}`
                      : r.rewardType === "gift" ? d.giftName || "Gift"
                      : d.amount ? inr(d.amount)
                      : d.percentage ? `${d.percentage}%`
                      : "—";
                    return (
                      <tr key={r._id} className="hover:bg-gray-50">
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                            {r.schemeCode}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-gray-800">{r.dealerName || "—"}</p>
                          <p className="text-[11px] text-gray-500">{r.dealerCode || ""}</p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-gray-500">{r.routeName || "—"}</td>
                        <td className="px-4 py-2.5 text-xs text-gray-500">
                          <span className="text-gray-700">{r.slabLabel || `Slab ${r.slabSeq}`}</span>
                          <p>{r.measuredValue} {r.basis}</p>
                          {/* A per-product reward (product ladder) names the product it
                              belongs to, so two rows on the same slab number are
                              distinguishable. */}
                          {r.product && (
                            <p className="text-[11px] text-indigo-700">
                              {r.product.itemName || r.product.productCode || "Product"}
                              {r.ladderLabel ? ` · ${r.ladderLabel}` : ""}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <span className="text-gray-700">{REWARD_LABELS[r.rewardType] || r.rewardType}</span>
                        </td>
                        <td className="px-4 py-2.5 text-xs font-semibold text-amber-600">{detectedText}</td>
                        <td className="px-4 py-2.5"><Badge status={r.status} /></td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => setSelectedReward(r)}
                            className="inline-flex items-center gap-1.5 rounded border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-100"
                          >
                            <Eye size={12} />
                            {r.status === "Pending" ? "Review & Give" : "View"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ------------------------------ REPORTS ------------------------------ */}
      {tab === "reports" && (
        <>
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">From</label>
              <input type="date" value={reportRange.from}
                onChange={(e) => setReportRange({ ...reportRange, from: e.target.value })}
                className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">To</label>
              <input type="date" value={reportRange.to}
                onChange={(e) => setReportRange({ ...reportRange, to: e.target.value })}
                className="rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none" />
            </div>
            <button onClick={loadReport}
              className="flex items-center gap-2 rounded bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
              <FileText size={14} /> Generate
            </button>
            <button onClick={loadReport} className="rounded border border-gray-300 bg-white p-2 text-gray-500 hover:bg-gray-100">
              <RefreshCw size={15} className={loadingReport ? "animate-spin" : ""} />
            </button>
          </div>

          {loadingReport ? (
            <Spinner label="Building report…" />
          ) : !report || (report.byScheme || []).length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No rewards given in this range"
              hint="Once rewards are processed, each offer shows how many dealers availed it and how much was given."
            />
          ) : (
            <div className="space-y-6">
              <section>
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800">
                  <Award size={15} className="text-indigo-600" /> Offer-wise
                </h2>
                <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-4 py-2.5">Scheme Code</th>
                        <th className="px-4 py-2.5">Scheme Name</th>
                        <th className="px-4 py-2.5 text-right">Dealers Availed</th>
                        <th className="px-4 py-2.5 text-right">Amount Given</th>
                        <th className="px-4 py-2.5 text-right">Points Given</th>
                        <th className="px-4 py-2.5 text-right">Qty Given</th>
                        <th className="px-4 py-2.5 text-right">Pending</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {(report.byScheme || []).map((row, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-4 py-2.5">
                            <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
                              {row.schemeCode}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-gray-700">{row.schemeName || "—"}</td>
                          <td className="px-4 py-2.5 text-right text-gray-800">{row.beneficiaryCount}</td>
                          <td className="px-4 py-2.5 text-right text-gray-800">{inr(row.totalGivenAmount)}</td>
                          <td className="px-4 py-2.5 text-right text-gray-800">{row.totalGivenPoints || 0}</td>
                          <td className="px-4 py-2.5 text-right text-gray-800">{row.totalGivenQuantity || 0}</td>
                          <td className="px-4 py-2.5 text-right">
                            {row.pending > 0 ? (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
                                {row.pending}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {(report.byRoute || []).length > 0 && (
                <section>
                  <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800">
                    <MapPin size={15} className="text-indigo-600" /> Route-wise
                  </h2>
                  <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                        <tr>
                          <th className="px-4 py-2.5">Route</th>
                          <th className="px-4 py-2.5">Scheme Code</th>
                          <th className="px-4 py-2.5 text-right">Dealers</th>
                          <th className="px-4 py-2.5 text-right">Amount Given</th>
                          <th className="px-4 py-2.5 text-right">Points Given</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {(report.byRoute || []).map((row, i) => (
                          <tr key={i} className="hover:bg-gray-50">
                            <td className="px-4 py-2.5 text-gray-700">{row.routeName || "—"}</td>
                            <td className="px-4 py-2.5">
                              <span className="font-mono text-xs text-indigo-700">{row.schemeCode}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-800">{row.beneficiaryCount}</td>
                            <td className="px-4 py-2.5 text-right text-gray-800">{inr(row.totalGivenAmount)}</td>
                            <td className="px-4 py-2.5 text-right text-gray-800">{row.totalGivenPoints || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {showForm && (
        <SchemeForm
          scheme={editing}
          saving={saving}
          masters={masters}
          onSave={saveScheme}
          onCancel={() => { setShowForm(false); setEditing(null); }}
        />
      )}

      {selectedReward && (
        <RewardDrawer
          item={selectedReward}
          onClose={() => setSelectedReward(null)}
          onSaved={() => { loadRewards(); loadReport(); }}
        />
      )}

      {detailsScheme && (
        <SchemeDetailsDrawer
          scheme={detailsScheme}
          onClose={() => setDetailsScheme(null)}
          onEdit={(s) => { setDetailsScheme(null); setEditing(s); setShowForm(true); }}
        />
      )}
    </div>
  );
};

export default SchemeManagement;
