import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Trash2,
  Layers,
  Loader,
  X,
  Award,
  Target,
  Percent,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Save,
} from "lucide-react";
import apiService from "../services/api";
import SearchableSelect from "./components/SearchableSelect";
import {
  emptySlab,
  emptyPointsForm,
  formFromScheme,
  toApiSlabs,
  validatePointsSlabs,
} from "./pointsSlabHelpers";

/* -------------------------------------------------------------------------
 * PointsSchemeForm — slab builder for the Purchase / Sale Points tabs.
 *
 * Same conceptual model as the dealer Scheme module:
 *     Scope (what to buy) -> Condition -> Slabs -> Reward
 *
 * Matching is HIGHEST-QUALIFYING ONLY. Buy 20 with tiers at 10 and 20 gives
 * the tier-20 reward; tiers never stack.
 *
 * Visual language is intentionally LIGHT to match PurchasingPoints.jsx. Both
 * this screen and the dealer Scheme module are light-themed now, but they are
 * still separate modules backed by separate models (Points vs Scheme).
 *
 * Pure helpers live in ./pointsSlabHelpers.js so this file exports only a
 * component (React fast-refresh) and the rules stay unit-testable.
 * ------------------------------------------------------------------------- */

const REWARD_FIELDS = [
  { key: "points", label: "Points", hint: "Awarded to the dealer" },
  { key: "extraQuantity", label: "Extra Quantity", hint: "Bonus units" },
  { key: "discountPercentage", label: "Discount %", hint: "Extra discount" },
  { key: "cashbackAmount", label: "Cashback (₹)", hint: "Credited to ledger" },
];

/* ------------------------------------------------------------------ */
/* Searchable select — shared with the dealer Scheme module            */
/* ------------------------------------------------------------------ */

// The control itself lives in ./components/SearchableSelect.jsx so the dealer
// Scheme module and this screen use one implementation (light theme here).

/* ------------------------------------------------------------------ */
/* Slab row                                                            */
/* ------------------------------------------------------------------ */

const SlabRow = ({ slab, index, canDelete, basisIsAmount, onChange, onDelete }) => {
  const setReward = (patch) =>
    onChange({ ...slab, reward: { ...slab.reward, ...patch } });

  const unit = basisIsAmount ? "₹" : "Qty";

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
          {index + 1}
        </span>
        <span className="text-xs font-semibold text-gray-700">Slab {index + 1}</span>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto rounded p-1 text-rose-500 hover:bg-rose-50"
            title="Remove slab"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-gray-600">
            From ({unit}) <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min="0"
            value={slab.from}
            onChange={(e) => onChange({ ...slab, from: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-gray-600">
            To ({unit}) — blank = no limit
          </label>
          <input
            type="number"
            min="0"
            value={slab.to ?? ""}
            placeholder="∞"
            onChange={(e) => onChange({ ...slab, to: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-[11px] font-medium text-gray-600">Slab Label</label>
          <input
            type="text"
            value={slab.label}
            placeholder={basisIsAmount ? "e.g. ₹50,000 – ₹1,00,000" : "e.g. 10 – 19 pcs"}
            onChange={(e) => onChange({ ...slab, label: e.target.value })}
            className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {REWARD_FIELDS.map((f) => (
          <div key={f.key}>
            <label className="mb-1 block text-[11px] font-medium text-gray-600" title={f.hint}>
              {f.label}
            </label>
            <input
              type="number"
              min="0"
              step={f.key === "discountPercentage" ? "0.01" : "1"}
              value={slab.reward?.[f.key] ?? 0}
              onChange={(e) => setReward({ [f.key]: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main form                                                           */
/* ------------------------------------------------------------------ */

const PointsSchemeForm = ({
  type = "purchase",
  scheme = null,
  masters = { brands: [], categories: [], subcategories: [] },
  onSaved,
  onCancel,
  onError,
}) => {
  const [form, setForm] = useState(() => emptyPointsForm(type));
  const [saving, setSaving] = useState(false);
  const [codeStatus, setCodeStatus] = useState(null); // null | 'checking' | 'ok' | 'taken'
  const [error, setError] = useState("");

  const isEdit = Boolean(scheme?._id);

  /* Seed the form. Under a real browser this replaces the blank ladder with the
     stored one; `effectiveSlabs` is what the API returns for legacy rows. */
  useEffect(() => {
    setForm(formFromScheme(scheme, type));
    setCodeStatus(null);
  }, [scheme, type]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const addSlab = () => {
    setForm((f) => {
      const next = [...f.slabs, emptySlab(f.slabs.length + 1)];
      return { ...f, slabs: next };
    });
  };

  const updateSlab = (index, next) =>
    setForm((f) => ({ ...f, slabs: f.slabs.map((s, i) => (i === index ? next : s)) }));

  const removeSlab = (index) =>
    setForm((f) => ({ ...f, slabs: f.slabs.filter((_, i) => i !== index) }));

  /* Category/subcategory cascade: brand-first hierarchy, same as before. */
  const brandOptions = masters.brands || [];
  const categoryOptions = masters.categories || [];
  const subcategoryOptions = (masters.subcategories || []).filter(
    (s) => !form.category || String(s.category?._id || s.category) === String(form.category)
  );

  const checkCode = useCallback(async () => {
    const code = form.schemeCode.trim();
    if (!code) {
      setCodeStatus(null);
      return;
    }
    setCodeStatus("checking");
    try {
      const res = await apiService.checkPointsSchemeCode(code, scheme?._id);
      setCodeStatus(res?.available ? "ok" : "taken");
    } catch {
      setCodeStatus(null);
    }
  }, [form.schemeCode, scheme?._id]);

  const submit = async () => {
    setError("");

    if (!form.brand) return setError("Select a brand.");
    if (!form.category) return setError("Select a category.");
    if (!form.subcategory) return setError("Select a subcategory.");
    if (!form.validFrom) return setError("Pick a valid-from date.");
    if (!form.validTo) return setError("Pick a valid-to date.");
    if (new Date(form.validFrom) >= new Date(form.validTo)) {
      return setError("Valid To must be after Valid From.");
    }

    const slabError = validatePointsSlabs(form.slabs);
    if (slabError) return setError(slabError);

    const payload = {
      type: form.type,
      schemeCode: form.schemeCode.trim(),
      schemeName: form.schemeName.trim(),
      brand: form.brand,
      category: form.category,
      subcategory: form.subcategory,
      validFrom: form.validFrom,
      validTo: form.validTo,
      autoApplyGRN: form.autoApplyGRN,
      autoApplySupplierInvoice: form.autoApplySupplierInvoice,
      description: form.description,
      slabs: toApiSlabs(form.slabs),
    };

    setSaving(true);
    try {
      if (isEdit) await apiService.updatePoints(scheme._id, payload);
      else await apiService.addPoints(payload);

      if (onSaved) await onSaved(isEdit ? "updated" : "created");
    } catch (e) {
      const message = e?.message || "Could not save the scheme.";
      setError(message);
      if (onError) onError(message);
    } finally {
      setSaving(false);
    }
  };

  const accent = type === "purchase" ? "blue" : "green";

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 pb-4">
        <div className="flex items-center gap-3">
          <div className={`rounded-lg bg-${accent}-100 p-2`}>
            <Layers className={`h-5 w-5 text-${accent}-600`} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">
              {isEdit ? `Edit Scheme — ${scheme?.schemeCode || ""}` : "New Slab-Based Scheme"}
            </h3>
            <p className="text-xs text-gray-500">
              Scope → Condition → Slabs → Reward. The highest qualifying slab wins.
            </p>
          </div>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto py-5">
        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-600" />
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        )}

        {/* 1. Scope */}
        <section>
          <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-700">
            <Target className="h-4 w-4 text-blue-600" />
            1. What to Purchase
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Brand *</label>
              <SearchableSelect
                options={brandOptions}
                value={form.brand}
                onChange={(v) => set({ brand: v })}
                placeholder="Search brands…"
                theme="light"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Category *</label>
              <SearchableSelect
                options={categoryOptions}
                value={form.category}
                onChange={(v) => set({ category: v, subcategory: "" })}
                placeholder="Search categories…"
                theme="light"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Subcategory *</label>
              <SearchableSelect
                options={subcategoryOptions}
                value={form.subcategory}
                onChange={(v) => set({ subcategory: v })}
                placeholder="Search subcategories…"
                theme="light"
              />
            </div>
          </div>
        </section>

        {/* 2. Condition */}
        <section>
          <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-700">
            <Percent className="h-4 w-4 text-blue-600" />
            2. Qualification Basis
          </h4>
          <div className="flex flex-wrap gap-2">
            {[
              { value: "amount", label: "Invoice Value (₹)" },
              { value: "units", label: "Quantity (units)" },
            ].map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => set({ calculationType: o.value })}
                className={`rounded-xl border-2 px-4 py-2 text-sm font-medium transition ${
                  form.calculationType === o.value
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </section>

        {/* 3. Slabs */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-bold text-gray-700">
              <Layers className="h-4 w-4 text-blue-600" />
              3. Slabs &amp; Rewards
            </h4>
            <button
              type="button"
              onClick={addSlab}
              className="flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Slab
            </button>
          </div>

          <div className="space-y-2">
            {form.slabs.map((slab, index) => (
              <SlabRow
                key={index}
                slab={slab}
                index={index}
                canDelete={form.slabs.length > 1}
                basisIsAmount={form.calculationType === "amount"}
                onChange={(next) => updateSlab(index, next)}
                onDelete={() => removeSlab(index)}
              />
            ))}
          </div>
        </section>

        {/* Identity + validity */}
        <section>
          <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-700">
            <Award className="h-4 w-4 text-blue-600" />
            4. Scheme Identity &amp; Validity
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Scheme Code</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.schemeCode}
                  onChange={(e) => {
                    set({ schemeCode: e.target.value.toUpperCase() });
                    setCodeStatus(null);
                  }}
                  onBlur={checkCode}
                  disabled={isEdit}
                  placeholder="e.g. OCT24-BUY10"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500"
                />
                {codeStatus === "checking" && (
                  <Loader className="mt-2 h-4 w-4 animate-spin text-gray-400" />
                )}
                {codeStatus === "ok" && (
                  <CheckCircle2 className="mt-2 h-4 w-4 text-emerald-500" />
                )}
                {codeStatus === "taken" && (
                  <AlertTriangle className="mt-2 h-4 w-4 text-rose-500" />
                )}
              </div>
              {isEdit && (
                <p className="mt-1 text-[11px] text-gray-400">
                  The code is locked after creation.
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Scheme Name</label>
              <input
                type="text"
                value={form.schemeName}
                onChange={(e) => set({ schemeName: e.target.value })}
                placeholder="e.g. October Buy 10 Get 1"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                <Calendar className="mr-1 inline h-3 w-3" />
                Valid From *
              </label>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => set({ validFrom: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                <Calendar className="mr-1 inline h-3 w-3" />
                Valid To *
              </label>
              <input
                type="date"
                value={form.validTo}
                onChange={(e) => set({ validTo: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {type === "purchase" && (
            <div className="mt-3 flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.autoApplyGRN}
                  onChange={(e) => set({ autoApplyGRN: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                />
                Auto-apply on GRN
              </label>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={form.autoApplySupplierInvoice}
                  onChange={(e) => set({ autoApplySupplierInvoice: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600"
                />
                Auto-apply on Supplier Invoice
              </label>
            </div>
          )}

          <div className="mt-3">
            <label className="mb-1 block text-xs font-medium text-gray-600">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Optional notes about this scheme"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </section>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-3 border-t border-gray-200 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={saving || codeStatus === "taken"}
          className={`flex items-center gap-2 rounded-xl bg-${accent}-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-${accent}-700 disabled:cursor-not-allowed disabled:opacity-50`}
        >
          {saving ? (
            <>
              <Loader className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            <>
              {isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {isEdit ? "Save Changes" : "Create Scheme"}
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default PointsSchemeForm;
