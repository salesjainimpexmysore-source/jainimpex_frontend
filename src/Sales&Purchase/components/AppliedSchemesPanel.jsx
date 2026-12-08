import React from "react";
import { Award } from "lucide-react";

/* -------------------------------------------------------------------------
 * AppliedSchemesPanel — "which schemes were given on this document".
 *
 * The Sales Order screen used to WRITE `appliedSchemes` and never read it back,
 * so once an order was saved there was nowhere in the UI that said a scheme had
 * been applied — not in the list, not in View Details, not in Edit. The same was
 * true of the Dealer Invoice, whose scheme block was driven by a dead
 * client-side service that always returned nothing.
 *
 * The backend persists `appliedSchemes` on both documents (the invoice inherits
 * its order's selection), so this is purely a display concern.
 *
 * Renders NOTHING when the list is empty, so callers can drop it in
 * unconditionally without an extra guard.
 * ------------------------------------------------------------------------- */

const STATUS_BADGE = {
  eligible: "border-emerald-300 bg-emerald-50 text-emerald-700",
  progress: "border-amber-300 bg-amber-50 text-amber-700",
};

/** Tolerates a populated ref, a raw id, or nothing. */
const schemeKey = (row, index) => {
  const id = row?.schemeId?._id || row?.schemeId || row?._id;
  return id ? String(id) : `scheme-${index}`;
};

const AppliedSchemesPanel = ({
  schemes,
  title = "Schemes & Rewards",
  note = "",
  compact = false,
}) => {
  const rows = (Array.isArray(schemes) ? schemes : []).filter(Boolean);
  if (rows.length === 0) return null;

  // Compact form for a table cell: just the codes, with the names in the title.
  if (compact) {
    return (
      <span
        className="inline-flex flex-wrap items-center gap-1"
        title={rows
          .map((s) => `${s.schemeCode || ""} ${s.schemeName || ""}`.trim())
          .join("\n")}
      >
        <Award size={12} className="shrink-0 text-indigo-600" />
        {rows.map((s, i) => (
          <span
            key={schemeKey(s, i)}
            className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700"
          >
            {s.schemeCode || "—"}
          </span>
        ))}
      </span>
    );
  }

  return (
    <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4">
      <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900">
        <Award size={15} className="text-indigo-600" />
        {title}
        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
          {rows.length}
        </span>
      </h4>

      {note && <p className="mb-2 text-xs text-gray-600">{note}</p>}

      <ul className="space-y-2">
        {rows.map((s, i) => (
          <li
            key={schemeKey(s, i)}
            className="flex flex-wrap items-center gap-2 rounded border border-gray-200 bg-white px-3 py-2"
          >
            <span className="font-mono text-xs font-semibold text-indigo-700">
              {s.schemeCode || "—"}
            </span>
            <span className="text-sm text-gray-800">{s.schemeName || ""}</span>
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                s.eligibleAtOrder ? STATUS_BADGE.eligible : STATUS_BADGE.progress
              }`}
            >
              {s.eligibleAtOrder ? "Eligible at order" : "In progress"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default AppliedSchemesPanel;
