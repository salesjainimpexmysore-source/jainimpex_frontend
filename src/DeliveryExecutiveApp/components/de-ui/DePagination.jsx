import React from 'react';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';

/**
 * Pager.
 *
 * `pageSize` + `onPageSizeChange` are optional — pass both to render a rows-per-page
 * selector beside the Prev/Next buttons. When omitted the component behaves exactly as
 * before (single page => nothing rendered), so existing callers are unaffected.
 */
export default function DePagination({
  page,
  pages,
  total,
  onPageChange,
  showSummary = true,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  className = 'mt-4 border-t border-slate-100 pt-4',
}) {
  const showSize = pageSize != null && typeof onPageSizeChange === 'function';
  const showNav = pages > 1;

  // Preserve the original contract for callers that don't opt into the size selector.
  if (!pages || pages < 1) return null;
  if (!showNav && !showSize) return null;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 ${className}`}>
      {showSummary && (
        <p className="text-xs text-slate-500">
          Page {page} of {pages}
          {total != null && ` · ${total} total`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {showSize && (
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            Rows
            <span className="relative inline-flex items-center">
              <select
                aria-label="Rows per page"
                value={String(pageSize)}
                onChange={(e) => onPageSizeChange(parseInt(e.target.value, 10))}
                className="h-8 cursor-pointer appearance-none rounded-lg border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              >
                {pageSizeOptions.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute right-2 text-slate-400"
              />
            </span>
          </label>
        )}
        {showNav && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
