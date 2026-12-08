/**
 * Hydrating a scheme fetched from the API into the shape the EDIT form expects.
 *
 * ## Why this module exists
 *
 * `GET /api/schemes` returns populated refs — `scope.brand` is `{ _id, name }`,
 * not an id. `SchemeForm` spread that straight into its form state, so the
 * searchable dropdowns received an OBJECT as their `value`. They match with
 *
 *   options.find((o) => o._id === value)
 *
 * which is a strict comparison against a string, so nothing ever matched and the
 * field rendered its placeholder. The symptom was confusing: the View Details
 * drawer showed the brand correctly (it reads `name` off the populated object)
 * while the Edit form looked empty — the data was never lost, only mis-shaped.
 *
 * It also leaked into the save payload: an object survives `JSON.stringify`, and
 * mongoose happens to unwrap `value._id` when casting, so saving "worked" and hid
 * the problem further.
 *
 * Normalising on hydrate fixes the display AND keeps the payload clean.
 * Pure and dependency-free, so it is unit-testable with plain node.
 */

/**
 * A populated ref, a raw id, or nothing -> an id string.
 *
 * Returns "" (not null) because that is what the form's controlled inputs and
 * `emptyForm()` use for "nothing selected".
 */
export const refId = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") return value._id ? String(value._id) : "";
  return "";
};

/** A list of populated refs / ids -> a list of id strings. */
export const refIds = (list) =>
  (Array.isArray(list) ? list.map(refId).filter(Boolean) : []);

/**
 * Normalise a scope object for the form.
 *
 * Unknown keys are preserved so a future scope dimension needs no change here.
 */
export const hydrateScope = (scope) => {
  const base = scope && typeof scope === "object" ? scope : {};
  return {
    ...base,
    brand: refId(base.brand),
    category: refId(base.category),
    subcategory: refId(base.subcategory),
    products: refIds(base.products),
    mixGroups: (Array.isArray(base.mixGroups) ? base.mixGroups : []).map((group) => ({
      ...group,
      brand: refId(group.brand),
      category: refId(group.category),
      subcategory: refId(group.subcategory),
      products: refIds(group.products)
    }))
  };
};

/**
 * Normalise a slab reward.
 *
 * `freeItemProduct` is a populated ref on the way in and must be an id for the
 * free-product picker; every other field is passed through.
 */
export const hydrateReward = (reward) => {
  const base = reward && typeof reward === "object" ? reward : {};
  return { ...base, freeItemProduct: refId(base.freeItemProduct) };
};

/**
 * Normalise the per-product ladders.
 *
 * `product` must become an id. When the ladder has no label of its own, fall
 * back to the populated product's name so the row is still identifiable.
 */
export const hydrateProductSlabs = (groups) =>
  (Array.isArray(groups) ? groups : []).map((group) => {
    const g = group && typeof group === "object" ? group : {};
    return {
      ...g,
      product: refId(g.product),
      label: g.label || (g.product && typeof g.product === "object"
        ? (g.product.itemName || g.product.name || "")
        : ""),
      slabs: Array.isArray(g.slabs) ? g.slabs : []
    };
  });

/**
 * Normalise a slab ladder. `defaultReward` is the form's empty reward, so a
 * partial reward from an older scheme is filled in rather than left undefined.
 */
export const hydrateSlabs = (slabs, defaultReward = {}) =>
  (Array.isArray(slabs) ? slabs : []).map((slab) => {
    const s = slab && typeof slab === "object" ? slab : {};
    return {
      ...s,
      paymentTerms: {
        label: "",
        fromCreditDays: 0,
        toCreditDays: null,
        ...(s.paymentTerms || {})
      },
      reward: { ...defaultReward, ...hydrateReward(s.reward) }
    };
  });

export default { refId, refIds, hydrateScope, hydrateReward, hydrateProductSlabs, hydrateSlabs };
