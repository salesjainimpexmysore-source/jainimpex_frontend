import React from "react";
import {
  X,
  Award,
  Layers,
  Target,
  Users,
  History,
  Package,
  CreditCard,
} from "lucide-react";
import {
  REWARD_LABELS,
  STATUS_STYLES,
  FREE_ITEM_RULES,
  SCOPE_LEVEL_LABELS,
  inr,
  fmtDate,
  fmtDateTime,
} from "./schemeLabels.js";

/* -------------------------------------------------------------------------
 * Scheme Details — read-only, full picture of one scheme.
 *
 * The list row only shows a handful of columns, so this drawer exists to answer
 * "what exactly does this offer do?" without opening the edit form (which is
 * easy to mis-save).
 *
 * Every label comes from ./schemeLabels.js, so this view and the list can never
 * drift apart.
 * ------------------------------------------------------------------------- */

/** A populated ref's display name, tolerating every shape we populate with. */
const nameOf = (ref) => {
  if (!ref) return "";
  if (typeof ref === "string") return ref;
  return ref.name || ref.itemName || ref.dealerName || ref.code || String(ref._id || "");
};

const productLabel = (p) => {
  if (!p) return "";
  if (typeof p === "string") return p;
  return p.productCode ? `${p.itemName || "Product"} (${p.productCode})` : (p.itemName || "Product");
};

/** `to === null` means "and above", which a bare "→ —" would hide. */
const rangeLabel = (from, to, basis) => {
  const lo = basis === "amount" ? inr(from) : `${Number(from || 0)}`;
  if (to === null || to === undefined || to === "") return `${lo} and above`;
  const hi = basis === "amount" ? inr(to) : `${Number(to)}`;
  return `${lo} → ${hi}`;
};

/** The payment window a slab is limited to. */
const paymentTermsLabel = (terms) => {
  if (!terms) return "Any payment";
  const from = Number(terms.fromCreditDays || 0);
  const to = terms.toCreditDays === null || terms.toCreditDays === undefined
    ? null
    : Number(terms.toCreditDays);

  if (from === 0 && to === null) return terms.label?.trim() || "Any payment";
  if (from === 0 && to === 0) return terms.label?.trim() || "Immediate";
  if (from === to) return terms.label?.trim() || `${from} days credit`;
  if (to === null) return terms.label?.trim() || `${from}+ days credit`;
  return terms.label?.trim() || `${from}–${to} days credit`;
};

/** One-line "what you get" for a slab. */
const describeReward = (reward = {}) => {
  const parts = [];
  if (Number(reward.points) > 0) parts.push(`${reward.points} points`);
  if (Number(reward.freeItemQuantity) > 0) {
    parts.push(`${reward.freeItemQuantity} free item(s)`);
  }
  if (Number(reward.percentage) > 0) parts.push(`${reward.percentage}%`);
  if (Number(reward.amount) > 0) parts.push(inr(reward.amount));
  if (reward.giftName) parts.push(reward.giftName);
  return parts;
};

/** A short human summary of what a scheme's scope covers. */
const scopeSummary = (scope = {}) => {
  const level = scope.level || "all";
  if (level === "all") return "All products";
  if (level === "brand") return nameOf(scope.brand) || "—";
  if (level === "category") return nameOf(scope.category) || "—";
  if (level === "subcategory") return nameOf(scope.subcategory) || "—";
  if (level === "product") return `${(scope.products || []).length} product(s)`;
  if (level === "mix") return `${(scope.mixGroups || []).length} group(s)`;
  return level;
};

/** Does any slab actually limit itself to a payment window? */
const usesPaymentTerms = (slabs = []) =>
  slabs.some((s) => {
    const t = s.paymentTerms || {};
    const from = Number(t.fromCreditDays || 0);
    const to = t.toCreditDays === null || t.toCreditDays === undefined
      ? null
      : Number(t.toCreditDays);
    return !(from === 0 && to === null);
  });

/**
 * A titled section.
 *
 * `icon` is rendered through `createElement` rather than as `<Icon />` because
 * ESLint's core `no-unused-vars` cannot see JSX usage, and this repo's config
 * only ignores uppercase *variables* — not destructured parameters. Passing the
 * component through a plain expression keeps the lint honest.
 */
const Section = ({ icon, title, children }) => (
  <section>
    <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900">
      {React.createElement(icon, { size: 15, className: "text-indigo-600" })}
      {title}
    </h3>
    {children}
  </section>
);

const Field = ({ label, children }) => (
  <div className="flex justify-between gap-4 py-1.5 text-xs">
    <dt className="shrink-0 text-gray-500">{label}</dt>
    <dd className="text-right font-medium text-gray-800">{children}</dd>
  </div>
);

const Chip = ({ children }) => (
  <span className="rounded border border-gray-300 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700">
    {children}
  </span>
);

/**
 * One reward cell, shared by the main ladder and the per-product ladders.
 *
 * The free-item product comes from the SLAB's own `reward.freeItemProduct`
 * (populated by the API). `fallbackFreeProduct` is only used by per-product
 * ladders, where a slab may leave it blank and the ladder's own product is the
 * sensible thing to name.
 */
const RewardCell = ({ reward, fallbackFreeProduct }) => {
  if (!reward) return <span className="text-xs text-gray-400">—</span>;
  const parts = describeReward(reward);
  const typeLabel = REWARD_LABELS[reward.type] || reward.type || "—";
  const freeProduct = reward.freeItemProduct || fallbackFreeProduct;

  return (
    <div className="text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
          {typeLabel}
        </span>
        {parts.length > 0 ? (
          <span className="font-semibold text-gray-900">{parts.join(" + ")}</span>
        ) : (
          <span className="text-gray-400">no value set</span>
        )}
      </div>

      {reward.type === "freeItem" && (
        <p className="mt-1 text-[11px] text-gray-500">
          Rule: {FREE_ITEM_RULES[reward.freeItemRule] || reward.freeItemRule || "—"}
          {reward.freeItemRule === "specificProduct" && (
            <>
              {" · "}
              <span className="text-gray-700">
                {productLabel(freeProduct) || "no product selected"}
              </span>
            </>
          )}
        </p>
      )}

      {reward.description && (
        <p className="mt-1 text-[11px] text-gray-500">{reward.description}</p>
      )}
    </div>
  );
};

/** One ladder table. `fallbackFreeProduct` is only used by per-product ladders. */
const SlabTable = ({ slabs, basis, showPayment, fallbackFreeProduct }) => {
  if (!Array.isArray(slabs) || slabs.length === 0) {
    return (
      <p className="rounded border border-dashed border-gray-300 p-3 text-xs text-gray-500">
        No slabs configured.
      </p>
    );
  }

  const ordered = [...slabs].sort((a, b) => Number(a.from || 0) - Number(b.from || 0));

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-3 py-2">Slab</th>
            <th className="px-3 py-2">
              {basis === "amount" ? "Amount from → to" : "Quantity from → to"}
            </th>
            {showPayment && <th className="px-3 py-2">Payment condition</th>}
            <th className="px-3 py-2">Reward</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {ordered.map((slab, i) => (
            <tr key={slab._id || i}>
              <td className="px-3 py-2 align-top">
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                  {slab.seq || i + 1}
                </span>
                {slab.label && (
                  <p className="mt-1 text-[11px] text-gray-500">{slab.label}</p>
                )}
              </td>
              <td className="px-3 py-2 align-top text-xs font-medium text-gray-800">
                {rangeLabel(slab.from, slab.to, basis)}
              </td>
              {showPayment && (
                <td className="px-3 py-2 align-top text-xs text-gray-700">
                  {paymentTermsLabel(slab.paymentTerms)}
                </td>
              )}
              <td className="px-3 py-2 align-top">
                <RewardCell reward={slab.reward} fallbackFreeProduct={fallbackFreeProduct} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const SchemeDetailsDrawer = ({ scheme, onClose, onEdit }) => {
  if (!scheme) return null;

  const scope = scheme.scope || {};
  const condition = scheme.condition || {};
  const basis = condition.basis === "amount" ? "amount" : "quantity";
  const slabs = scheme.slabs || [];
  const productSlabs = scheme.productSlabs || [];
  const dealerScope = scheme.dealerScope || {};

  const showPayment = usesPaymentTerms(slabs)
    || productSlabs.some((g) => usesPaymentTerms(g.slabs || []));

  const scopeProducts = scope.products || [];
  const mixGroups = scope.mixGroups || [];

  const dealerTargets = [
    (dealerScope.dealerTypes || []).length > 0 && `${dealerScope.dealerTypes.length} dealer type(s)`,
    (dealerScope.dealerCategories || []).length > 0 && `${dealerScope.dealerCategories.length} dealer category(ies)`,
    (dealerScope.regions || []).length > 0 && `${dealerScope.regions.length} region(s)`,
    (dealerScope.routes || []).length > 0 && `${dealerScope.routes.length} route(s)`,
    (dealerScope.dealers || []).length > 0 && `${dealerScope.dealers.length} specific dealer(s)`,
  ].filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="flex h-full w-full max-w-3xl flex-col border-l border-gray-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-200 px-5 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Award size={17} className="text-indigo-600" />
              <h2 className="truncate text-base font-semibold text-gray-900">
                {scheme.schemeName || "Untitled scheme"}
              </h2>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                  STATUS_STYLES[scheme.status] || STATUS_STYLES.Draft
                }`}
              >
                {scheme.status || "Draft"}
              </span>
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-indigo-700">
              {scheme.schemeCode}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onEdit && (
              <button
                onClick={() => onEdit(scheme)}
                className="rounded border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Edit
              </button>
            )}
            <button onClick={onClose} className="rounded p-1 text-gray-500 hover:bg-gray-100">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {scheme.description && (
            <p className="rounded border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
              {scheme.description}
            </p>
          )}

          {/* At a glance */}
          <section className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
              At a glance
            </h3>
            <dl className="divide-y divide-gray-200">
              <Field label="Applies to">{scheme.appliesTo === "dealer" ? "Dealer" : (scheme.appliesTo || "—")}</Field>
              <Field label="Counts">
                {basis === "amount" ? "Invoice value (₹)" : "Quantity (pcs)"}
                {" · "}
                {condition.accumulation === "perInvoice" ? "per invoice" : "cumulative across orders"}
              </Field>
              <Field label="Scope">
                {SCOPE_LEVEL_LABELS[scope.level] || scope.level || "All products"}
                {scope.level !== "all" && scope.level !== "mix" && (
                  <span className="ml-1 text-gray-500">· {scopeSummary(scope)}</span>
                )}
              </Field>
              <Field label="Slabs">{slabs.length}</Field>
              {productSlabs.length > 0 && (
                <Field label="Per-product ladders">{productSlabs.length}</Field>
              )}
              <Field label="Reward delivery">
                {scheme.redemptionMode === "autoAtInvoice"
                  ? "Automatic at invoice approval"
                  : "Manual — released from the Rewards tab"}
              </Field>
              <Field label="Repeat allowed">
                {scheme.allowRepeat
                  ? "Yes — the dealer can earn it again"
                  : "No — one achievement per dealer"}
              </Field>
              <Field label="Validity">
                {fmtDate(scheme.validFrom)} → {fmtDate(scheme.validTo)}
              </Field>
              <Field label="Priority">{Number(scheme.priority || 0)}</Field>
            </dl>
          </section>

          {/* Scope */}
          <Section icon={Target} title="What counts (scope)">
            <p className="mb-2 text-xs text-gray-600">
              {SCOPE_LEVEL_LABELS[scope.level] || scope.level}
              {scope.level !== "all" && scope.level !== "mix" && scope.level !== "product" && (
                <>
                  {" · "}
                  <span className="font-medium text-gray-800">{scopeSummary(scope)}</span>
                </>
              )}
            </p>

            {scope.level === "product" && (
              <div className="flex flex-wrap gap-1.5">
                {scopeProducts.length === 0 ? (
                  <span className="text-xs text-gray-500">No products selected.</span>
                ) : (
                  scopeProducts.map((p) => (
                    <Chip key={p?._id || p}>{productLabel(p)}</Chip>
                  ))
                )}
              </div>
            )}

            {scope.level === "mix" && (
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-3 py-2">Group</th>
                      <th className="px-3 py-2">Covers</th>
                      <th className="px-3 py-2">Minimum</th>
                      <th className="px-3 py-2 text-right">Ratio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {mixGroups.map((g, i) => {
                      const covers = [
                        g.brand && `Brand: ${nameOf(g.brand)}`,
                        g.category && `Category: ${nameOf(g.category)}`,
                        g.subcategory && `Subcategory: ${nameOf(g.subcategory)}`,
                        (g.products || []).length > 0 && `${g.products.length} product(s)`,
                      ].filter(Boolean);

                      const minimums = [
                        Number(g.minQuantity) > 0 && `${g.minQuantity} qty`,
                        Number(g.minAmount) > 0 && inr(g.minAmount),
                      ].filter(Boolean);

                      return (
                        <tr key={g._id || i}>
                          <td className="px-3 py-2 align-top text-xs font-medium text-gray-800">
                            {g.groupName || `Group ${i + 1}`}
                          </td>
                          <td className="px-3 py-2 align-top text-xs text-gray-700">
                            {covers.length > 0 ? covers.join(" · ") : <span className="text-gray-400">—</span>}
                          </td>
                          <td className="px-3 py-2 align-top text-xs text-gray-700">
                            {minimums.length > 0 ? minimums.join(" + ") : <span className="text-gray-400">none</span>}
                          </td>
                          <td className="px-3 py-2 align-top text-right text-xs font-medium text-gray-800">
                            {Number(g.ratioPercentage) > 0 ? `${g.ratioPercentage}%` : <span className="text-gray-400">—</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {scope.level === "all" && (
              <p className="text-xs text-gray-600">
                Every product counts — no brand, category or product restriction.
              </p>
            )}
          </Section>

          {/* Main ladder */}
          <Section icon={Layers} title={`Slabs & rewards (${slabs.length})`}>
            <p className="mb-2 rounded border border-indigo-200 bg-indigo-50 p-2 text-[11px] text-indigo-800">
              When a value qualifies for more than one slab, the{" "}
              <strong>highest qualifying slab wins</strong>. Slabs never add up.
            </p>
            <SlabTable slabs={slabs} basis={basis} showPayment={showPayment} />
          </Section>

          {/* Per-product ladders */}
          {productSlabs.length > 0 && (
            <Section icon={Package} title={`Per-product ladders (${productSlabs.length})`}>
              <p className="mb-2 text-xs text-gray-600">
                Each product is measured only on its own lines, and resolves its own highest slab.
              </p>
              <div className="space-y-3">
                {productSlabs.map((group, i) => (
                  <div key={group._id || i} className="rounded-lg border border-gray-200 p-3">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-gray-900">
                        {productLabel(group.product) || "Product not set"}
                      </span>
                      {group.label && <Chip>{group.label}</Chip>}
                    </div>
                    <SlabTable
                      slabs={group.slabs || []}
                      basis={basis}
                      showPayment={showPayment}
                      fallbackFreeProduct={group.product}
                    />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Dealer targeting */}
          <Section icon={Users} title="Who gets it (dealer targeting)">
            {dealerTargets.length === 0 ? (
              <p className="text-xs text-gray-600">All dealers.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {dealerTargets.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            )}
          </Section>

          {/* Audit */}
          <Section icon={History} title="History">
            <dl className="divide-y divide-gray-200 rounded-lg border border-gray-200 px-3 py-1">
              <Field label="Created by">{nameOf(scheme.createdBy) || "—"}</Field>
              <Field label="Created at">{fmtDateTime(scheme.createdAt)}</Field>
              <Field label="Last updated by">{nameOf(scheme.updatedBy) || "—"}</Field>
              <Field label="Last updated at">{fmtDateTime(scheme.updatedAt)}</Field>
            </dl>
          </Section>

          <p className="flex items-center gap-2 text-[11px] text-gray-500">
            <CreditCard size={12} />
            This is a read-only view. Use <strong>Edit</strong> to change anything.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default SchemeDetailsDrawer;
