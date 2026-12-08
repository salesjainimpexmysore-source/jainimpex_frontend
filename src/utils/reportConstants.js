/**
 * Shared constants and helpers for the report screens.
 *
 * These values were previously copy-pasted into each report, which meant a change
 * (e.g. how many financial years to offer) had to be made in five places and could
 * silently drift between screens.
 */

const FY_START_MONTH = 3; // April (0-indexed)
const FY_YEARS_TO_OFFER = 6;

/** Today as YYYY-MM-DD in local terms, safe for <input type="date">. */
export const todayISO = () => new Date().toISOString().split("T")[0];

/** The financial year containing today, e.g. "2026-27" (Indian FY: 1 Apr – 31 Mar). */
export const currentFY = (date = new Date()) => {
  const startYear = date.getMonth() >= FY_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
};

/** First day of the financial year containing today, e.g. "2026-04-01". */
export const currentFYStart = (date = new Date()) => {
  const startYear = date.getMonth() >= FY_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}-04-01`;
};

/** Last day of the financial year containing today, e.g. "2027-03-31". */
export const currentFYEnd = (date = new Date()) => {
  const startYear = date.getMonth() >= FY_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear + 1}-03-31`;
};

/**
 * Recent Indian financial years, newest first, e.g. ["2026-27", "2025-26", ...].
 * The current financial year is always the first entry.
 */
export const buildFYOptions = (count = FY_YEARS_TO_OFFER) => {
  const now = new Date();
  const startYear = now.getMonth() >= FY_START_MONTH ? now.getFullYear() : now.getFullYear() - 1;
  const opts = [];
  for (let y = startYear; y > startYear - count; y--) {
    opts.push(`${y}-${String((y + 1) % 100).padStart(2, "0")}`);
  }
  return opts;
};

// Alias kept so existing call sites read naturally.
export const fyOptions = buildFYOptions;

/**
 * Ageing buckets. The keys must match the field names the ageing API returns.
 */
export const AGING_BUCKETS = [
  { key: "notDue", label: "Not Due" },
  { key: "d0_30", label: "0–30 days" },
  { key: "d31_60", label: "31–60 days" },
  { key: "d61_90", label: "61–90 days" },
  { key: "d90plus", label: "90+ days" },
];

/** Tailwind text colour for an ageing bucket. */
export const agingBucketColor = (key) => {
  switch (key) {
    case "notDue": return "text-gray-600";
    case "d0_30": return "text-green-600";
    case "d31_60": return "text-amber-600";
    case "d61_90": return "text-orange-600";
    case "d90plus": return "text-red-600";
    default: return "text-gray-600";
  }
};

/**
 * Common TDS sections with typical rates.
 * REFERENCE ONLY — these are the usual rates, not legal advice, and the user can
 * override the rate on each entry. Verify against the current Finance Act before
 * relying on them for a return.
 */
export const TDS_SECTIONS = [
  { code: "194C", label: "194C — Contractors", rate: 1 },
  { code: "194J", label: "194J — Professional/Technical", rate: 10 },
  { code: "194I", label: "194I — Rent", rate: 10 },
  { code: "194H", label: "194H — Commission/Brokerage", rate: 5 },
  { code: "194Q", label: "194Q — Purchase of goods", rate: 0.1 },
  { code: "194A", label: "194A — Interest", rate: 10 },
];

export default {
  todayISO,
  currentFY,
  currentFYStart,
  currentFYEnd,
  buildFYOptions,
  fyOptions,
  AGING_BUCKETS,
  agingBucketColor,
  TDS_SECTIONS,
};
