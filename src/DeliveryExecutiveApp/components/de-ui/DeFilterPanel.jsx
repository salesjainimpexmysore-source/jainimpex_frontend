import React, { useState } from 'react';
import { Filter, ChevronDown, ChevronUp, X } from 'lucide-react';
import DeButton from './DeButton';

const DEFAULT_LAYOUT = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4';

/**
 * Collapsible filter shell.
 *
 * `headerExtra` renders in the header row and stays visible while collapsed — use it for
 * controls that apply immediately (toggles), as opposed to `children`, which are the
 * deferred fields committed by `onApply`.
 */
export default function DeFilterPanel({
  children,
  onClear,
  onApply,
  onClearLabel = 'Clear',
  onApplyLabel = 'Apply',
  applyDisabled = false,
  applyPending = false,
  activeCount = 0,
  headerExtra,
  layout = DEFAULT_LAYOUT,
}) {
  const [open, setOpen] = useState(true);

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 text-sm font-bold text-slate-800"
        >
          <Filter size={16} className="text-orange-500" />
          Filters
          {activeCount > 0 && (
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700">
              {activeCount} active
            </span>
          )}
        </button>
        <div className="flex items-center gap-3">
          {headerExtra}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Collapse filters' : 'Expand filters'}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3">
          <div className={layout}>{children}</div>
          {(onClear || onApply) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onClear && (
                <DeButton variant="ghost" icon={X} onClick={onClear}>
                  {onClearLabel}
                </DeButton>
              )}
              {onApply && (
                <DeButton
                  variant="primary"
                  onClick={onApply}
                  disabled={applyDisabled}
                  className={applyPending ? 'ring-2 ring-orange-200' : ''}
                >
                  {onApplyLabel}
                </DeButton>
              )}
              {onApply && applyPending && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-orange-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                  Filters changed — apply to refresh
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
