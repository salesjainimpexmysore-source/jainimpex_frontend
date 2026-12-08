/**
 * Shared display vocabulary for the Scheme & Rewards module.
 *
 * Lives in its own module for two reasons:
 *   1. React fast-refresh — a component file must export only a component, so
 *      constants cannot be shared from SchemeManagement.jsx or
 *      SchemeDetailsDrawer.jsx.
 *   2. Drift — the list, the details drawer and the reward drawer all render the
 *      same labels. Adding a reward type in one place must not silently leave the
 *      others showing a raw enum value.
 *
 * Keep the labels identical to the wording used in SchemeForm.jsx, so what an
 * admin reads matches what they configured.
 */

export const REWARD_LABELS = {
  points: "Points",
  freeItem: "Free Item",
  discount: "Extra Discount",
  creditNote: "Credit Note",
  cashback: "Cashback",
  gift: "Gift",
};

export const STATUS_STYLES = {
  Draft: "bg-gray-100 text-gray-700 border-gray-300",
  Active: "bg-emerald-50 text-emerald-700 border-emerald-300",
  Paused: "bg-amber-50 text-amber-700 border-amber-300",
  Expired: "bg-rose-50 text-rose-700 border-rose-300",
  Cancelled: "bg-gray-100 text-gray-500 border-gray-300",
  Pending: "bg-amber-50 text-amber-700 border-amber-300",
  "Partially Given": "bg-sky-50 text-sky-700 border-sky-300",
  Given: "bg-emerald-50 text-emerald-700 border-emerald-300",
  Rejected: "bg-rose-50 text-rose-700 border-rose-300",
  Revoked: "bg-gray-100 text-gray-500 border-gray-300",
};

export const FREE_ITEM_RULES = {
  sameProduct: "Same Product",
  lowestPrice: "Lowest-price Product",
  equalOrLower: "Equal / Lower-value Product",
  specificProduct: "Specific Free Product",
};

export const SCOPE_LEVEL_LABELS = {
  all: "All products",
  brand: "Brand",
  category: "Category",
  subcategory: "Subcategory",
  product: "Specific products",
  mix: "Product mix (multiple groups)",
};

export const inr = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN") : "—");

export const fmtDateTime = (d) => {
  if (!d) return "—";
  const date = new Date(d);
  return `${date.toLocaleDateString("en-IN")} ${date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

export default {
  REWARD_LABELS,
  STATUS_STYLES,
  FREE_ITEM_RULES,
  SCOPE_LEVEL_LABELS,
  inr,
  fmtDate,
  fmtDateTime,
};
