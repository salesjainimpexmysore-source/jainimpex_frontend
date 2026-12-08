import { ChevronLeft, ChevronRight } from "lucide-react";

/* eslint-disable react-refresh/only-export-components */

/**
 * Reusable pagination component for report tables.
 *
 * Props:
 *   page        - current page (1-indexed)
 *   totalItems  - total number of items
 *   pageSize    - items per page
 *   onPageChange(newPage)
 *   onPageSizeChange(newSize)  [optional — if provided, shows page-size selector]
 *   pageSizes   - array of sizes [10, 20, 50] [optional]
 */
const Pagination = ({
  page,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizes = [10, 20, 50, 100],
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const from = Math.min((page - 1) * pageSize + 1, totalItems);
  const to = Math.min(page * pageSize, totalItems);

  if (totalItems === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-gray-100 text-sm text-gray-600">
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2 py-1 border border-gray-300 rounded text-xs"
          >
            {pageSizes.map((s) => (
              <option key={s} value={s}>{s} / page</option>
            ))}
          </select>
        )}
        <span className="text-xs text-gray-400">
          {from}–{to} of {totalItems}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="px-2 text-xs font-medium">
          {page} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="p-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

/**
 * Helper: slice an array for the current page.
 * Returns the subset of items to display.
 */
export const paginate = (items, page, pageSize) => {
  const start = (page - 1) * pageSize;
  return items.slice(start, start + pageSize);
};

export default Pagination;
