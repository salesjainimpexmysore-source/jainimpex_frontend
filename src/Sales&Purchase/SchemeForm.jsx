import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Loader,
  Save,
  X,
  Award,
  Layers,
  AlertTriangle,
  TrendingUp,
  Target,
  Scale,
  CreditCard,
  Package,
} from "lucide-react";
import apiService from "../services/api";
import SearchableSelect from "./components/SearchableSelect";
import MultiSearchableSelect from "./components/MultiSearchableSelect";
import { hydrateScope, hydrateSlabs, hydrateProductSlabs } from "./schemeHydrate.js";

/* -------------------------------------------------------------------------
 * Scheme Master + Slab Builder
 *
 * A scheme is:  Scope (what to buy) -> Condition -> Slabs -> Reward
 *
 * Scope level is ONE common selector mechanism, not separate scheme types:
 *   all | brand | category | subcategory | product | mix
 *
 * Slabs are ordered tiers. Matching is HIGHEST-QUALIFYING ONLY — buy 20 with
 * slabs at 10 and 20 gives the slab-20 reward, never 10+20 stacked.
 *
 * The Scheme Code is unique per company and is shown on Sales Order, Invoice,
 * Reward and every report.
 *
 * Advanced dimensions, all optional and all off by default:
 *   - Ratio          : mix groups can demand a share, not just a minimum.
 *   - Per-product     : a scheme can hold one ladder per product.
 *   - Payment terms   : a slab can target Immediate vs 30-day-credit.
 * ------------------------------------------------------------------------- */

const REWARD_TYPES = [
  { value: "points", label: "Points", hint: "Earned at invoice, spent later" },
  { value: "freeItem", label: "Free Item", hint: "Given at order/invoice time" },
  { value: "discount", label: "Extra Discount", hint: "Given at order/invoice time" },
  { value: "creditNote", label: "Credit Note", hint: "Manual, from Rewards module" },
  { value: "cashback", label: "Cashback", hint: "Manual, credits dealer ledger" },
  { value: "gift", label: "Gift / Trip", hint: "Manual, tracked by name" },
];

const SCOPE_LEVELS = [
  { value: "all", label: "All Products" },
  { value: "brand", label: "Brand" },
  { value: "category", label: "Category" },
  { value: "subcategory", label: "Subcategory" },
  { value: "product", label: "Selected Products" },
  { value: "mix", label: "Product Mix (Groups)" },
];

// The four free-item rules the engine implements, worded the way the business
// describes them.
const FREE_ITEM_RULES = [
  { value: "sameProduct", label: "Same Product", hint: "Give back the same product that was bought" },
  { value: "lowestPrice", label: "Lowest-price Product", hint: "Give the cheapest product in the cart" },
  { value: "equalOrLower", label: "Equal / Lower-value Product", hint: "Free item must not cost more than the cheapest qualifying line" },
  { value: "specificProduct", label: "Specific Free Product", hint: "Always give one particular product" },
];

// Quick presets for the payment-terms dimension.
const PAYMENT_PRESETS = [
  { label: "Any payment", fromCreditDays: 0, toCreditDays: null },
  { label: "Immediate", fromCreditDays: 0, toCreditDays: 0 },
  { label: "30 Days Credit", fromCreditDays: 30, toCreditDays: null },
  { label: "60 Days Credit", fromCreditDays: 60, toCreditDays: null },
];

const emptySlab = (seq) => ({
  seq,
  from: seq === 1 ? 0 : "",
  to: seq === 1 ? "" : "",
  label: "",
  // An untargeted payment window means "applies under any payment condition".
  paymentTerms: { label: "", fromCreditDays: 0, toCreditDays: null },
  reward: {
    type: "points",
    points: 0,
    percentage: 0,
    amount: 0,
    freeItemQuantity: 0,
    freeItemRule: "sameProduct",
    freeItemProduct: "",
    giftName: "",
    description: "",
  },
});

const emptyMixGroup = () => ({
  name: "",
  minQuantity: "",
  minAmount: "",
  ratioPercentage: 0,
  products: [],
});

const emptyProductSlabGroup = () => ({
  product: "",
  label: "",
  slabs: [emptySlab(1)],
});

const emptyForm = () => ({
  schemeCode: "",
  schemeName: "",
  description: "",
  appliesTo: "dealer",
  scope: {
    level: "all",
    brand: "",
    category: "",
    subcategory: "",
    products: [],
    mixGroups: [],
  },
  condition: { basis: "quantity", accumulation: "cumulative" },
  slabs: [emptySlab(1)],
  productSlabs: [],
  redemptionMode: "manual",
  allowRepeat: false,
  dealerScope: { dealerTypes: [], dealers: [] },
  validFrom: new Date().toISOString().split("T")[0],
  validTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
  status: "Active",
  priority: 0,
});

/**
 * Client-side mirror of the server's slab validation. The server is still the
 * authority — this only exists so the builder can block an obviously broken
 * slab set before a round trip.
 */
const validateSlabs = (slabs) => {
  if (!Array.isArray(slabs) || slabs.length === 0) return "Add at least one slab.";
  const ordered = [...slabs].sort((a, b) => Number(a.from) - Number(b.from));

  // Rungs that share a payment window must not overlap each other; rungs in
  // DIFFERENT windows legitimately share the same band.
  const key = (s) => {
    const t = s.paymentTerms || {};
    const from = Number(t.fromCreditDays || 0);
    const to = t.toCreditDays === null || t.toCreditDays === undefined ? "null" : Number(t.toCreditDays);
    return `${from}:${to}`;
  };
  const lanes = new Map();
  for (const s of ordered) {
    const k = key(s);
    if (!lanes.has(k)) lanes.set(k, []);
    lanes.get(k).push(s);
  }
  for (const lane of lanes.values()) {
    for (let i = 0; i < lane.length; i += 1) {
      const s = lane[i];
      const next = lane[i + 1];
      if (next && s.to !== "" && s.to !== null && Number(s.to) >= Number(next.from)) {
        const lbl = s.paymentTerms?.label || "same terms";
        return `Slabs ${s.from}-${s.to} and ${next.from}-${next.to ?? "open"} overlap under ${lbl}.`;
      }
    }
  }

  for (let i = 0; i < ordered.length; i += 1) {
    const s = ordered[i];
    if (s.from === "" || Number(s.from) < 0) return `Slab ${i + 1}: "From" must be 0 or more.`;
    if (s.to !== "" && s.to !== null && Number(s.to) < Number(s.from)) {
      return `Slab ${i + 1}: "To" cannot be lower than "From".`;
    }
    if (!s.reward?.type) return `Slab ${i + 1}: choose a reward type.`;
    if (s.reward.type === "points" && !Number(s.reward.points)) {
      return `Slab ${i + 1}: enter points to give.`;
    }
    if (s.reward.type === "freeItem" && !Number(s.reward.freeItemQuantity)) {
      return `Slab ${i + 1}: enter how many free items to give.`;
    }
    if (s.reward.type === "freeItem" && s.reward.freeItemRule === "specificProduct" && !s.reward.freeItemProduct) {
      return `Slab ${i + 1}: choose which product is given free.`;
    }
    if (
      (s.reward.type === "discount" || s.reward.type === "creditNote" || s.reward.type === "cashback") &&
      !Number(s.reward.percentage) &&
      !Number(s.reward.amount)
    ) {
      return `Slab ${i + 1}: enter either a percentage or a fixed amount.`;
    }
    if (s.reward.type === "gift" && !s.reward.giftName) {
      return `Slab ${i + 1}: enter the gift name.`;
    }
    const terms = s.paymentTerms;
    if (terms && terms.fromCreditDays !== undefined) {
      const from = Number(terms.fromCreditDays || 0);
      const to = terms.toCreditDays === null || terms.toCreditDays === undefined
        ? null
        : Number(terms.toCreditDays);
      if (to !== null && to < from) {
        return `Slab ${i + 1}: payment terms "To" cannot be lower than "From".`;
      }
    }
  }
  return null;
};

const validateProductSlabs = (groups) => {
  if (!Array.isArray(groups) || groups.length === 0) return null;
  const seen = new Set();
  for (let i = 0; i < groups.length; i += 1) {
    const g = groups[i];
    if (!g.product) return `Product ladder ${i + 1}: choose a product.`;
    if (seen.has(g.product)) return `Product ladder ${i + 1}: that product is already listed.`;
    seen.add(g.product);
    const err = validateSlabs(g.slabs);
    if (err) return `Product ladder ${i + 1}: ${err}`;
  }
  return null;
};


/* ------------------------------------------------------------------ */
/* Slab builder row                                                    */
/* ------------------------------------------------------------------ */

const SlabRow = ({
  slab,
  index,
  canDelete,
  onChange,
  onDelete,
  products = [],
  showPaymentTerms = false,
}) => {
  const setReward = (patch) =>
    onChange({ ...slab, reward: { ...slab.reward, ...patch } });

  const setTerms = (patch) =>
    onChange({ ...slab, paymentTerms: { ...(slab.paymentTerms || {}), ...patch } });

  const basisIsAmount = slab.__basis === "amount";
  const terms = slab.paymentTerms || {};
  const productOptions = (products || []).map((p) => ({
    _id: p._id,
    name: p.itemName || p.name || p.productName || "",
    code: p.productCode,
  }));

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
          {index + 1}
        </span>
        <span className="text-xs font-medium text-gray-700">Slab {index + 1}</span>
        {terms.label && (
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] text-sky-700">
            {terms.label}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="rounded p-1 text-rose-600 hover:bg-rose-50"
              title="Remove slab"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] text-gray-500">
            {basisIsAmount ? "From (₹)" : "From (Qty)"} <span className="text-rose-600">*</span>
          </label>
          <input
            type="number"
            min="0"
            value={slab.from}
            onChange={(e) => onChange({ ...slab, from: e.target.value })}
            className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-gray-500">
            To ({basisIsAmount ? "₹" : "Qty"}) — blank = no limit
          </label>
          <input
            type="number"
            min="0"
            value={slab.to ?? ""}
            placeholder="∞"
            onChange={(e) => onChange({ ...slab, to: e.target.value })}
            className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div className="col-span-2">
          <label className="mb-1 block text-[11px] text-gray-500">Slab Label</label>
          <input
            type="text"
            value={slab.label}
            placeholder={basisIsAmount ? "e.g. ₹50,000 - ₹1,00,000" : "e.g. Buy 10 - 19 pcs"}
            onChange={(e) => onChange({ ...slab, label: e.target.value })}
            className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <label className="mb-1 block text-[11px] text-gray-500">Reward Type</label>
          <select
            value={slab.reward.type}
            onChange={(e) => setReward({ type: e.target.value })}
            className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
          >
            {REWARD_TYPES.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>

        {slab.reward.type === "points" && (
          <div>
            <label className="mb-1 block text-[11px] text-gray-500">Points</label>
            <input
              type="number" min="0" value={slab.reward.points}
              onChange={(e) => setReward({ points: e.target.value })}
              className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}

        {slab.reward.type === "freeItem" && (
          <>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">Free Qty</label>
              <input
                type="number" min="0" value={slab.reward.freeItemQuantity}
                onChange={(e) => setReward({ freeItemQuantity: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-[11px] text-gray-500">Which Product is Free</label>
              <select
                value={slab.reward.freeItemRule}
                onChange={(e) => setReward({ freeItemRule: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              >
                {FREE_ITEM_RULES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <p className="mt-1 text-[10px] text-gray-500">
                {FREE_ITEM_RULES.find((r) => r.value === slab.reward.freeItemRule)?.hint}
              </p>
            </div>
            {slab.reward.freeItemRule === "specificProduct" && (
              <div className="col-span-2 sm:col-span-4">
                <label className="mb-1 block text-[11px] text-gray-500">Free Product</label>
                <SearchableSelect
                  options={productOptions}
                  value={slab.reward.freeItemProduct || ""}
                  onChange={(v) => setReward({ freeItemProduct: v })}
                  placeholder="Search the product to give free…"
                  theme="light"
                />
              </div>
            )}
          </>
        )}

        {(slab.reward.type === "discount" ||
          slab.reward.type === "creditNote" ||
          slab.reward.type === "cashback") && (
          <>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">Percentage %</label>
              <input
                type="number" min="0" max="100" value={slab.reward.percentage}
                onChange={(e) => setReward({ percentage: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-gray-500">Fixed Amount ₹</label>
              <input
                type="number" min="0" value={slab.reward.amount}
                onChange={(e) => setReward({ amount: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </>
        )}

        {slab.reward.type === "gift" && (
          <div className="col-span-2">
            <label className="mb-1 block text-[11px] text-gray-500">Gift Name</label>
            <input
              type="text" value={slab.reward.giftName}
              placeholder="e.g. Pressure Cooker Set"
              onChange={(e) => setReward({ giftName: e.target.value })}
              className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Payment-terms dimension. Hidden unless the admin turned it on, so the
          common case stays uncluttered. */}
      {showPaymentTerms && (
        <div className="rounded border border-sky-200 bg-sky-50 p-2">
          <div className="mb-1.5 flex items-center gap-1.5">
            <CreditCard size={12} className="text-sky-400" />
            <span className="text-[11px] font-medium text-sky-700">
              Applies under which payment condition?
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="col-span-2">
              <label className="mb-1 block text-[10px] text-gray-500">Payment condition</label>
              <select
                value={terms.label || "Any payment"}
                onChange={(e) => {
                  const preset = PAYMENT_PRESETS.find((p) => p.label === e.target.value);
                  if (preset) {
                    setTerms({
                      label: preset.label === "Any payment" ? "" : preset.label,
                      fromCreditDays: preset.fromCreditDays,
                      toCreditDays: preset.toCreditDays,
                    });
                  }
                }}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              >
                {PAYMENT_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>{p.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">From (credit days)</label>
              <input
                type="number" min="0" value={terms.fromCreditDays ?? 0}
                onChange={(e) => setTerms({ fromCreditDays: e.target.value })}
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">To — blank = above</label>
              <input
                type="number" min="0" value={terms.toCreditDays ?? ""}
                placeholder="∞"
                onChange={(e) =>
                  setTerms({ toCreditDays: e.target.value === "" ? null : e.target.value })
                }
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {(slab.reward.type === "discount" ||
        slab.reward.type === "creditNote" ||
        slab.reward.type === "cashback" ||
        slab.reward.type === "freeItem") && (
        <p className="text-[11px] text-amber-700">
          {slab.reward.type === "freeItem"
            ? "Free item is given at order/invoice time — it appears on the order screen."
            : "Given manually from the Rewards module after the invoice is approved."}
        </p>
      )}
    </div>
  );
};


/* ------------------------------------------------------------------ */
/* Mix group editor                                                    */
/* ------------------------------------------------------------------ */

const MixGroupEditor = ({ groups, onChange, brands = [], categories = [], subcategories = [], products = [], basis = "quantity" }) => {
  const add = () => onChange([...groups, emptyMixGroup()]);
  const update = (i, patch) =>
    onChange(groups.map((g, idx) => (idx === i ? { ...g, ...patch } : g)));
  const remove = (i) => onChange(groups.filter((_, idx) => idx !== i));

  const ratioTotal = groups.reduce((s, g) => s + Number(g.ratioPercentage || 0), 0);
  const ratioActive = groups.some((g) => Number(g.ratioPercentage || 0) > 0);

  const brandOptions = brands.map((b) => ({ _id: b._id, name: b.name }));
  const categoryOptions = categories.map((c) => ({ _id: c._id, name: c.name }));
  const subcategoryOptions = subcategories.map((s) => ({ _id: s._id, name: s.name }));
  const productOptions = products.map((p) => ({
    _id: p._id,
    name: p.itemName || p.name || p.productName || "",
    code: p.productCode,
  }));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500">
          Every group must be met for the slab to unlock. Set a Minimum for an
          absolute floor, and a Share % for a ratio split.
        </p>
        <button
          type="button"
          onClick={add}
          className="flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-xs text-white hover:bg-indigo-500"
        >
          <Plus size={12} /> Group
        </button>
      </div>

      {groups.length === 0 && (
        <p className="rounded border border-dashed border-gray-300 p-3 text-center text-xs text-gray-500">
          No mix groups yet.
        </p>
      )}

      {groups.map((g, i) => (
        <div key={i} className="space-y-2 rounded border border-gray-200 bg-gray-50 p-2">
          <div className="grid grid-cols-12 gap-2">
            <input
              className="col-span-4 rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              placeholder="Group name e.g. Pipes"
              value={g.name}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <input
              type="number" min="0"
              className="col-span-3 rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              placeholder={basis === "amount" ? "Min ₹" : "Min Qty"}
              value={g.minQuantity}
              onChange={(e) => update(i, { minQuantity: e.target.value })}
            />
            <div className="col-span-3">
              <input
                type="number" min="0" max="100"
                className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
                placeholder="Share %"
                value={g.ratioPercentage}
                onChange={(e) => update(i, { ratioPercentage: e.target.value })}
              />
            </div>
            <button
              type="button"
              onClick={() => remove(i)}
              className="col-span-2 rounded p-1 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 size={14} className="mx-auto" />
            </button>
          </div>

          {/* A group can be identified by a brand, a category, a subcategory, or an
              explicit product list — the same one-selector idea as the scope. */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">Brand (optional)</label>
              <SearchableSelect
                options={brandOptions}
                value={g.brand || ""}
                onChange={(v) => update(i, { brand: v })}
                placeholder="Search brand…"
                theme="light"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">Category (optional)</label>
              <SearchableSelect
                options={categoryOptions}
                value={g.category || ""}
                onChange={(v) => update(i, { category: v })}
                placeholder="Search category…"
                theme="light"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">Subcategory (optional)</label>
              <SearchableSelect
                options={subcategoryOptions}
                value={g.subcategory || ""}
                onChange={(v) => update(i, { subcategory: v })}
                placeholder="Search subcategory…"
                theme="light"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-gray-500">
                Products (optional, {(g.products || []).length} chosen)
              </label>
              <MultiSearchableSelect
                options={productOptions}
                values={g.products || []}
                onChange={(v) => update(i, { products: v })}
                placeholder="Search and add products…"
                theme="light"
              />
            </div>
          </div>
        </div>
      ))}

      {ratioActive && (
        <p className={`rounded border p-2 text-[11px] ${
          Math.abs(ratioTotal - 100) < 0.01
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-amber-200 bg-amber-50 text-amber-800"
        }`}>
          <Scale size={11} className="mr-1 inline" />
          Shares total {ratioTotal}%. They are treated as relative weights, so
          {" "}50/50 and 70/30 both work — a total of 100% is just the easiest to read.
        </p>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Per-product ladder editor (one scheme, many product ladders)        */
/* ------------------------------------------------------------------ */

const ProductSlabEditor = ({ groups, onChange, products = [] }) => {
  const productOptions = products.map((p) => ({
    _id: p._id,
    name: p.itemName || p.name || p.productName || "",
    code: p.productCode,
  }));

  const add = () => onChange([...groups, emptyProductSlabGroup()]);
  const update = (i, patch) =>
    onChange(groups.map((g, idx) => (idx === i ? { ...g, ...patch } : g)));
  const remove = (i) => onChange(groups.filter((_, idx) => idx !== i));

  const setSlab = (gi, si, next) =>
    update(gi, { slabs: groups[gi].slabs.map((s, idx) => (idx === si ? next : s)) });
  const addSlab = (gi) => update(gi, { slabs: [...groups[gi].slabs, emptySlab(groups[gi].slabs.length + 1)] });
  const removeSlab = (gi, si) =>
    update(gi, {
      slabs: groups[gi].slabs
        .filter((_, idx) => idx !== si)
        .map((s, idx) => ({ ...s, seq: idx + 1 })),
    });

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-gray-500">
          Give each product its own ladder. Product A can be on its 2nd slab while
          Product B is still on its 1st — they are measured separately.
        </p>
        <button
          type="button"
          onClick={add}
          className="flex shrink-0 items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-xs text-white hover:bg-indigo-500"
        >
          <Plus size={12} /> Product Ladder
        </button>
      </div>

      {groups.length === 0 && (
        <p className="rounded border border-dashed border-gray-300 p-3 text-center text-xs text-gray-500">
          No per-product ladders. The flat slab ladder above applies to the whole scope.
        </p>
      )}

      {groups.map((g, gi) => (
        <div key={gi} className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] text-gray-500">Product</label>
              <SearchableSelect
                options={productOptions}
                value={g.product || ""}
                onChange={(v) => {
                  const match = productOptions.find((p) => p._id === v);
                  update(gi, { product: v, label: match?.name || g.label });
                }}
                placeholder="Search product…"
                theme="light"
              />
            </div>
            <button
              type="button"
              onClick={() => remove(gi)}
              className="mb-1 rounded p-1.5 text-rose-600 hover:bg-rose-50"
              title="Remove this product ladder"
            >
              <Trash2 size={14} />
            </button>
          </div>

          <div className="space-y-2">
            {g.slabs.map((slab, si) => (
              <SlabRow
                key={si}
                slab={{ ...slab, __basis: g.__basis }}
                index={si}
                canDelete={g.slabs.length > 1}
                onChange={(next) => setSlab(gi, si, next)}
                onDelete={() => removeSlab(gi, si)}
                products={products}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => addSlab(gi)}
            className="flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
          >
            <Plus size={12} /> Add Slab to this product
          </button>
        </div>
      ))}
    </div>
  );
};


/* ------------------------------------------------------------------ */
/* Scheme form                                                         */
/* ------------------------------------------------------------------ */

const SchemeForm = ({ scheme, onSave, onCancel, saving, masters }) => {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [codeState, setCodeState] = useState({ checking: false, available: null, message: "" });
  // When true, each slab also shows a payment-condition selector.
  const [paymentTermsOn, setPaymentTermsOn] = useState(false);
  // Open/closed state for the searchable dropdown, one boolean per field, exactly
  // like the Product Master control — this is what lets them close each other.
  const [openField, setOpenField] = useState(null);

  // Populated refs must be reduced to ids before they reach the form.
  //
  // GET /api/schemes populates `scope.brand` into `{ _id, name }`, and the
  // searchable dropdowns match with a strict `options.find(o => o._id === value)`.
  // An object never matches, so a scheme that clearly had a brand — the View
  // Details drawer showed it — rendered an EMPTY Brand field in Edit. The data was
  // never lost, only mis-shaped. See ./schemeHydrate.js.
  const hydrateSlab = (s) => hydrateSlabs([s], emptySlab(1).reward)[0];

  useEffect(() => {
    if (scheme) {
      const slabs = (scheme.slabs || []).length
        ? scheme.slabs.map(hydrateSlab)
        : [emptySlab(1)];
      const productSlabs = hydrateProductSlabs(scheme.productSlabs).map((g) => ({
        ...g,
        slabs: g.slabs.length ? g.slabs.map(hydrateSlab) : [emptySlab(1)],
      }));
      setForm({
        ...emptyForm(),
        ...scheme,
        scope: hydrateScope({ ...emptyForm().scope, ...(scheme.scope || {}) }),
        condition: { ...emptyForm().condition, ...(scheme.condition || {}) },
        dealerScope: { ...emptyForm().dealerScope, ...(scheme.dealerScope || {}) },
        validFrom: scheme.validFrom
          ? new Date(scheme.validFrom).toISOString().split("T")[0]
          : emptyForm().validFrom,
        validTo: scheme.validTo
          ? new Date(scheme.validTo).toISOString().split("T")[0]
          : emptyForm().validTo,
        slabs,
        productSlabs,
      });
      // Turn the payment column on if this scheme already uses it, so an edit
      // does not silently hide the targeting.
      setPaymentTermsOn(
        [...slabs, ...productSlabs.flatMap((g) => g.slabs)].some(
          (s) => s.paymentTerms && s.paymentTerms.label
        )
      );
    } else {
      setForm(emptyForm());
      setPaymentTermsOn(false);
    }
    setError("");
  }, [scheme]);

  const isEdit = Boolean(scheme?._id);

  // Option lists for the searchable controls. The effect is only called once, so
  // a plain derivation is fine here (unlike the memoised Product Master control).
  const brandOptions = (masters?.brands || []).map((b) => ({ _id: b._id, name: b.name }));
  const categoryOptions = (masters?.categories || []).map((c) => ({ _id: c._id, name: c.name }));
  const subcategoryOptions = (masters?.subcategories || []).map((s) => ({ _id: s._id, name: s.name }));
  const productOptions = (masters?.products || []).map((p) => ({
    _id: p._id,
    name: p.itemName || p.name || p.productName || "",
    code: p.productCode,
    meta: p.salesType,
  }));

  const setSlab = (i, next) =>
    setForm((f) => ({ ...f, slabs: f.slabs.map((s, idx) => (idx === i ? next : s)) }));

  const addSlab = () =>
    setForm((f) => ({ ...f, slabs: [...f.slabs, emptySlab(f.slabs.length + 1)] }));

  const removeSlab = (i) =>
    setForm((f) => ({ ...f, slabs: f.slabs.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, seq: idx + 1 })) }));

  const checkCode = async () => {
    const code = form.schemeCode.trim();
    if (!code) return;
    setCodeState({ checking: true, available: null, message: "" });
    try {
      // NOTE: the shared axios instance unwraps `response.data` in its response
      // interceptor, so `res` IS the payload — `res.data` would be undefined and
      // would make every code look "already used".
      const res = await apiService.checkSchemeCode(code);
      const payload = res?.data ?? res ?? {};
      const available = payload.available;
      setCodeState({
        checking: false,
        available,
        message: available
          ? "Code is available"
          : `Already used by "${payload.existingName || "another scheme"}"`,
      });
    } catch {
      setCodeState({ checking: false, available: null, message: "Could not check the code" });
    }
  };

  const submit = () => {
    setError("");
    if (!form.schemeCode.trim()) return setError("Scheme Code is required.");
    if (!form.schemeName.trim()) return setError("Scheme Name is required.");
    if (form.scope.level !== "all" && form.scope.level !== "mix") {
      if (!form.scope[form.scope.level]) {
        return setError(`Select a ${form.scope.level} for this scope.`);
      }
    }
    if (form.scope.level === "product" && !(form.scope.products || []).length) {
      return setError("Select at least one product.");
    }
    if (form.scope.level === "mix" && !(form.scope.mixGroups || []).length) {
      return setError("Add at least one mix group.");
    }
    const slabError = validateSlabs(form.slabs);
    if (slabError) return setError(slabError);
    const productSlabError = validateProductSlabs(form.productSlabs);
    if (productSlabError) return setError(productSlabError);
    if (new Date(form.validTo) < new Date(form.validFrom)) {
      return setError("Valid To must be after Valid From.");
    }

    // Serialize a slab ladder, honouring the payment-terms window when it is on.
    const serializeSlabs = (slabs) =>
      slabs.map((s, i) => ({
        seq: i + 1,
        from: Number(s.from),
        to: s.to === "" || s.to === null ? null : Number(s.to),
        label: s.label,
        paymentTerms: {
          label: s.paymentTerms?.label || "",
          fromCreditDays: Number(s.paymentTerms?.fromCreditDays || 0),
          toCreditDays:
            s.paymentTerms?.toCreditDays === null || s.paymentTerms?.toCreditDays === undefined || s.paymentTerms?.toCreditDays === ""
              ? null
              : Number(s.paymentTerms.toCreditDays),
        },
        reward: {
          type: s.reward.type,
          points: Number(s.reward.points || 0),
          percentage: Number(s.reward.percentage || 0),
          amount: Number(s.reward.amount || 0),
          freeItemQuantity: Number(s.reward.freeItemQuantity || 0),
          freeItemRule: s.reward.freeItemRule || "sameProduct",
          freeItemProduct: s.reward.freeItemProduct || null,
          giftName: s.reward.giftName || "",
          description: s.reward.description || "",
        },
      }));

    // A blank selector must not be sent AT ALL. The server casts these paths to
    // ObjectId, and "" is not castable — that is what made every Brand-scoped
    // scheme fail to save. `undefined` vanishes in JSON, which is exactly what
    // "not selected" should mean.
    const id = (v) => (v ? v : undefined);
    const ids = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);

    onSave({
      ...form,
      slabs: serializeSlabs(form.slabs),
      productSlabs: (form.productSlabs || []).map((g) => ({
        product: id(g.product),
        label: g.label || "",
        slabs: serializeSlabs(g.slabs || []),
      })),
      scope: {
        ...form.scope,
        brand: id(form.scope.brand),
        category: id(form.scope.category),
        subcategory: id(form.scope.subcategory),
        products: ids(form.scope.products),
        mixGroups: (form.scope.mixGroups || []).map((g) => ({
          groupName: g.name || "",
          brand: id(g.brand),
          category: id(g.category),
          subcategory: id(g.subcategory),
          products: ids(g.products),
          minQuantity: Number(g.minQuantity || 0),
          minAmount: Number(g.minAmount || 0),
          ratioPercentage: Number(g.ratioPercentage || 0),
        })),
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-8 w-full max-w-4xl rounded-xl border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-3">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-indigo-600" />
            <h2 className="text-base font-semibold text-gray-900">
              {isEdit ? `Edit Scheme — ${scheme.schemeCode}` : "New Scheme"}
            </h2>
          </div>
          <button onClick={onCancel} className="rounded p-1 text-gray-500 hover:bg-gray-50">
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-4">
          {/* Identity */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Scheme Code <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  value={form.schemeCode}
                  onChange={(e) =>
                    setForm({ ...form, schemeCode: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "") })
                  }
                  placeholder="OCT24-BUY10"
                  disabled={isEdit}
                  className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 font-mono text-sm text-gray-900 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                />
                {!isEdit && (
                  <button
                    type="button"
                    onClick={checkCode}
                    disabled={codeState.checking || !form.schemeCode}
                    className="whitespace-nowrap rounded border border-gray-300 px-3 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    {codeState.checking ? "..." : "Check"}
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-gray-500">
                Unique per company. Shown on Sales Order, Invoice and all reports.
              </p>
              {codeState.message && (
                <p className={`mt-1 text-[11px] ${codeState.available ? "text-emerald-600" : "text-rose-600"}`}>
                  {codeState.message}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-gray-700">
                Scheme Name <span className="text-rose-600">*</span>
              </label>
              <input
                value={form.schemeName}
                onChange={(e) => setForm({ ...form, schemeName: e.target.value })}
                placeholder="e.g. October Buy 10 Get 1 Free"
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium text-gray-700">Description</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </section>

          {/* Scope */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-800">
              <Target size={15} className="text-indigo-600" /> 1. What to Purchase (Scope)
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-gray-500">Scope Level</label>
                <select
                  value={form.scope.level}
                  onChange={(e) =>
                    setForm({ ...form, scope: { ...emptyForm().scope, level: e.target.value } })
                  }
                  className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
                >
                  {SCOPE_LEVELS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-gray-500">
                  One selector for every scope — brand, category or subcategory are all
                  the same mechanism with CD and Regular products counted together.
                </p>
              </div>

              {form.scope.level === "brand" && (
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Brand</label>
                  <SearchableSelect
                    options={brandOptions}
                    value={form.scope.brand || ""}
                    onChange={(v) => setForm({ ...form, scope: { ...form.scope, brand: v } })}
                    placeholder="Search brand…"
                    theme="light"
                    open={openField === "scopeBrand"}
                    setOpen={(o) => setOpenField(o ? "scopeBrand" : null)}
                  />
                </div>
              )}

              {form.scope.level === "category" && (
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Category</label>
                  <SearchableSelect
                    options={categoryOptions}
                    value={form.scope.category || ""}
                    onChange={(v) => setForm({ ...form, scope: { ...form.scope, category: v } })}
                    placeholder="Search category…"
                    theme="light"
                    open={openField === "scopeCategory"}
                    setOpen={(o) => setOpenField(o ? "scopeCategory" : null)}
                  />
                </div>
              )}

              {form.scope.level === "subcategory" && (
                <div>
                  <label className="mb-1 block text-xs text-gray-500">Subcategory</label>
                  <SearchableSelect
                    options={subcategoryOptions}
                    value={form.scope.subcategory || ""}
                    onChange={(v) => setForm({ ...form, scope: { ...form.scope, subcategory: v } })}
                    placeholder="Search subcategory…"
                    theme="light"
                    open={openField === "scopeSubcategory"}
                    setOpen={(o) => setOpenField(o ? "scopeSubcategory" : null)}
                  />
                </div>
              )}
            </div>

            {form.scope.level === "product" && (
              <div className="mt-3">
                <label className="mb-1 block text-xs text-gray-500">
                  Products ({(form.scope.products || []).length} selected)
                </label>
                <MultiSearchableSelect
                  options={productOptions}
                  values={form.scope.products || []}
                  onChange={(products) => setForm({ ...form, scope: { ...form.scope, products } })}
                  placeholder="Type to search and add a product…"
                  theme="light"
                />
              </div>
            )}

            {form.scope.level === "mix" && (
              <div className="mt-3">
                <MixGroupEditor
                  groups={form.scope.mixGroups || []}
                  onChange={(mixGroups) => setForm({ ...form, scope: { ...form.scope, mixGroups } })}
                  brands={masters.brands || []}
                  categories={masters.categories || []}
                  subcategories={masters.subcategories || []}
                  products={masters.products || []}
                  basis={form.condition.basis}
                />
              </div>
            )}
          </section>

          {/* Condition */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-800">
              <Layers size={15} className="text-indigo-600" /> 2. Qualification Condition
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-gray-500">Measure By</label>
                <select
                  value={form.condition.basis}
                  onChange={(e) => setForm({ ...form, condition: { ...form.condition, basis: e.target.value } })}
                  className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="quantity">Total Quantity</option>
                  <option value="amount">Purchase Amount (₹)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">Accumulation</label>
                <select
                  value={form.condition.accumulation}
                  onChange={(e) => setForm({ ...form, condition: { ...form.condition, accumulation: e.target.value } })}
                  className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="cumulative">Cumulative — across all orders in the window</option>
                  <option value="perInvoice">Per Invoice — each invoice judged alone</option>
                </select>
                <p className="mt-1 text-[11px] text-gray-500">
                  Cumulative is what makes "5 on the 10th + 5 on the 12th = 1 free" work,
                  even when the order is split into CD and Regular.
                </p>
              </div>
            </div>
          </section>

          {/* Slabs */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                <TrendingUp size={15} className="text-indigo-600" /> 3. Slabs & Rewards
              </h3>
              <button
                type="button"
                onClick={addSlab}
                className="flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1.5 text-xs text-white hover:bg-indigo-500"
              >
                <Plus size={13} /> Add Slab
              </button>
            </div>
            <p className="mb-3 rounded border border-indigo-200 bg-indigo-50 p-2 text-[11px] text-indigo-800">
              The highest qualifying slab wins. A dealer who reaches slab 2 gets only the
              slab-2 reward — slabs are never added together.
            </p>

            <label className="mb-3 flex cursor-pointer items-center gap-2 rounded border border-gray-200 bg-gray-50 p-2">
              <input
                type="checkbox"
                checked={paymentTermsOn}
                onChange={(e) => setPaymentTermsOn(e.target.checked)}
                className="accent-sky-500"
              />
              <CreditCard size={13} className="text-sky-400" />
              <span className="text-xs text-gray-700">
                Give a different reward for Immediate vs Credit purchase
              </span>
              <span className="ml-auto text-[10px] text-gray-500">
                e.g. Immediate 5 → 1 free, 30-day credit 8 → 1 free
              </span>
            </label>

            <div className="space-y-3">
              {form.slabs.map((slab, i) => (
                <SlabRow
                  key={i}
                  slab={{ ...slab, __basis: form.condition.basis }}
                  index={i}
                  canDelete={form.slabs.length > 1}
                  onChange={(next) => setSlab(i, next)}
                  onDelete={() => removeSlab(i)}
                  products={masters?.products || []}
                  showPaymentTerms={paymentTermsOn}
                />
              ))}
            </div>
          </section>

          {/* Per-product ladders */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Package size={15} className="text-indigo-600" />
              <h3 className="text-sm font-semibold text-gray-800">
                4. Per-Product Ladders (optional)
              </h3>
            </div>
            <ProductSlabEditor
              groups={form.productSlabs || []}
              onChange={(productSlabs) => setForm({ ...form, productSlabs })}
              products={masters?.products || []}
            />
          </section>

          {/* Delivery + validity */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-gray-500">Reward Delivery</label>
              <select
                value={form.redemptionMode}
                onChange={(e) => setForm({ ...form, redemptionMode: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="manual">Manual — decide from Rewards module</option>
                <option value="autoAtInvoice">Automatic at Invoice</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Valid From</label>
              <input
                type="date"
                value={form.validFrom}
                onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Valid To</label>
              <input
                type="date"
                value={form.validTo}
                onChange={(e) => setForm({ ...form, validTo: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              >
                {["Draft", "Active", "Paused", "Expired", "Cancelled"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-gray-500">Priority</label>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-gray-500">Higher wins when several schemes match.</p>
            </div>
            <label className="flex items-end gap-2 pb-2">
              <input
                type="checkbox"
                checked={form.allowRepeat}
                onChange={(e) => setForm({ ...form, allowRepeat: e.target.checked })}
                className="accent-indigo-500"
              />
              <span className="text-xs text-gray-700">Allow repeat (award per multiple of the slab)</span>
            </label>
          </section>

          {error && (
            <div className="flex items-start gap-2 rounded border border-rose-300 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-3">
          <button
            onClick={onCancel}
            className="rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="flex items-center gap-2 rounded bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? <Loader size={14} className="animate-spin" /> : <Save size={14} />}
            {isEdit ? "Save Changes" : "Create Scheme"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SchemeForm;
