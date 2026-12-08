/**
 * Pure helpers for the slab-based Points builder.
 *
 * Kept out of PointsSchemeForm.jsx on purpose: that file must export only the
 * component (React fast-refresh), and these functions are worth unit-testing
 * without mounting React.
 *
 * The server's `utils/pointsSlabPolicy.js` is the authority. This is the
 * client-side mirror used to block an obviously broken ladder before a round
 * trip, so the two must be kept in step when the rules change.
 */

export const emptySlab = (seq) => ({
  seq,
  from: seq === 1 ? 0 : "",
  to: "",
  label: "",
  reward: {
    points: 0,
    extraQuantity: 0,
    discountPercentage: 0,
    cashbackAmount: 0,
    description: "",
  },
});

export const emptyPointsForm = (type = "purchase") => ({
  type,
  schemeCode: "",
  schemeName: "",
  brand: "",
  category: "",
  subcategory: "",
  calculationType: "amount",
  validFrom: new Date().toISOString().split("T")[0],
  validTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
  autoApplyGRN: false,
  autoApplySupplierInvoice: false,
  description: "",
  slabs: [emptySlab(1)],
});

/** Map a stored scheme document into the editable form shape. */
export const formFromScheme = (scheme, type = "purchase") => {
  if (!scheme) return emptyPointsForm(type);

  // Legacy rows carry no `slabs[]`; the API supplies `effectiveSlabs` as a
  // synthetic one-tier ladder so the builder can render them identically.
  const stored =
    Array.isArray(scheme.slabs) && scheme.slabs.length > 0
      ? scheme.slabs
      : scheme.effectiveSlabs || [];

  return {
    type: scheme.type || type,
    schemeCode: scheme.schemeCode || "",
    schemeName: scheme.schemeName || "",
    brand: scheme.brand?._id || scheme.brand || "",
    category: scheme.category?._id || scheme.category || "",
    subcategory: scheme.subcategory?._id || scheme.subcategory || "",
    calculationType: scheme.calculationType || "amount",
    validFrom: scheme.validFrom ? String(scheme.validFrom).split("T")[0] : "",
    validTo: scheme.validTo ? String(scheme.validTo).split("T")[0] : "",
    autoApplyGRN: scheme.autoApplyGRN || false,
    autoApplySupplierInvoice: scheme.autoApplySupplierInvoice || false,
    description: scheme.description || "",
    slabs:
      stored.length > 0
        ? stored.map((s, i) => ({
            seq: i + 1,
            from: s.from ?? "",
            to: s.to ?? "",
            label: s.label || "",
            reward: {
              points: s.reward?.points ?? 0,
              extraQuantity: s.reward?.extraQuantity ?? 0,
              discountPercentage: s.reward?.discountPercentage ?? 0,
              cashbackAmount: s.reward?.cashbackAmount ?? 0,
              description: s.reward?.description || "",
            },
          }))
        : [emptySlab(1)],
  };
};

/** Convert the form ladder into the API's slab payload. */
export const toApiSlabs = (slabs) =>
  [...slabs]
    .sort((a, b) => Number(a.from) - Number(b.from))
    .map((s, index) => ({
      seq: index + 1,
      from: Number(s.from),
      to: s.to === "" || s.to === null || s.to === undefined ? null : Number(s.to),
      label: s.label,
      reward: {
        points: Number(s.reward?.points || 0),
        extraQuantity: Number(s.reward?.extraQuantity || 0),
        discountPercentage: Number(s.reward?.discountPercentage || 0),
        cashbackAmount: Number(s.reward?.cashbackAmount || 0),
        description: s.reward?.description || "",
      },
    }));

/**
 * Client-side mirror of the server's ladder validation.
 * Returns null when valid, or a human-readable message when not.
 */
export const validatePointsSlabs = (slabs) => {
  if (!Array.isArray(slabs) || slabs.length === 0) return "Add at least one slab.";

  const ordered = [...slabs].sort((a, b) => Number(a.from) - Number(b.from));
  let openEndedSeen = false;

  for (let i = 0; i < ordered.length; i += 1) {
    const s = ordered[i];
    if (s.from === "" || s.from === null || Number.isNaN(Number(s.from))) {
      return `Slab ${i + 1}: "From" must be a number.`;
    }
    if (Number(s.from) < 0) return `Slab ${i + 1}: "From" cannot be negative.`;

    const isOpen = s.to === "" || s.to === null || s.to === undefined;
    if (openEndedSeen) {
      return `Slab ${i + 1}: nothing can follow the open-ended tier (blank "To").`;
    }
    if (isOpen) {
      openEndedSeen = true;
    } else if (Number(s.to) < Number(s.from)) {
      return `Slab ${i + 1}: "To" cannot be lower than "From".`;
    }

    const r = s.reward || {};
    const total =
      Number(r.points || 0) +
      Number(r.extraQuantity || 0) +
      Number(r.discountPercentage || 0) +
      Number(r.cashbackAmount || 0);
    if (total <= 0) return `Slab ${i + 1}: define at least one reward.`;
    if (Number(r.discountPercentage || 0) > 100) {
      return `Slab ${i + 1}: discount cannot exceed 100%.`;
    }

    const next = ordered[i + 1];
    if (next && !isOpen && Number(s.to) >= Number(next.from)) {
      return `Slab ${i + 1} overlaps slab ${i + 2} (${s.to} ≥ ${next.from}).`;
    }
  }
  return null;
};

/** Short human summary of a slab's reward, for tables and cards. */
export const rewardSummary = (reward = {}) => {
  const parts = [];
  if (Number(reward.points || 0) > 0) parts.push(`${reward.points} pts`);
  if (Number(reward.extraQuantity || 0) > 0) parts.push(`+${reward.extraQuantity} qty`);
  if (Number(reward.discountPercentage || 0) > 0) parts.push(`${reward.discountPercentage}% off`);
  if (Number(reward.cashbackAmount || 0) > 0) parts.push(`₹${reward.cashbackAmount} cashback`);
  return parts.join(" · ") || "—";
};
