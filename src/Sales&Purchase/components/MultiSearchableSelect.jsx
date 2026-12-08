import React, { useState, useRef, useEffect, useMemo } from "react";
import { X, ChevronDown } from "lucide-react";
import { SELECT_THEMES } from "./searchableSelectThemes";

/* -------------------------------------------------------------------------
 * MultiSearchableSelect — same control, but keeps a list of chosen ids and
 * renders them as removable chips. Used for "Selected Products".
 * ------------------------------------------------------------------------- */
const MultiSearchableSelect = ({
  options = [],
  values = [],
  onChange,
  placeholder = "Search and add…",
  theme = "dark",
  disabled = false,
  maxChips = 40,
}) => {
  const t = SELECT_THEMES[theme] || SELECT_THEMES.dark;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selectedSet = useMemo(() => new Set(values || []), [values]);

  const filtered = useMemo(() => {
    const q = String(query || "").trim().toLowerCase();
    return (options || []).filter((o) => {
      if (selectedSet.has(o._id)) return false;
      if (!q) return true;
      const name = String(o.name || "").toLowerCase();
      const code = String(o.code || o.productCode || "").toLowerCase();
      return name.includes(q) || code.includes(q);
    });
  }, [options, query, selectedSet]);

  const add = (option) => {
    onChange?.([...(values || []), option._id]);
    setQuery("");
    setOpen(true);
  };
  const remove = (id) => onChange?.((values || []).filter((v) => v !== id));

  const chosen = (options || []).filter((o) => selectedSet.has(o._id));

  return (
    <div ref={wrapRef}>
      <div className="relative">
        <input
          type="text"
          value={query}
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className={`${t.input} disabled:opacity-60`}
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-2">
          <ChevronDown size={14} className={t.icon} />
        </div>
        {open && !disabled && (
          <div className={t.panel}>
            {filtered.length > 0 ? (
              filtered.slice(0, 200).map((option) => (
                <button
                  key={option._id}
                  type="button"
                  onClick={() => add(option)}
                  className={t.option}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {option.name}
                      {option.code || option.productCode ? (
                        <span className={`ml-2 text-xs ${t.optionMeta}`}>
                          ({option.code || option.productCode})
                        </span>
                      ) : null}
                    </span>
                    {option.meta ? (
                      <span className={`shrink-0 text-xs ${t.optionMeta}`}>{option.meta}</span>
                    ) : null}
                  </div>
                </button>
              ))
            ) : (
              <div className={t.empty}>
                {query ? `No matches for “${query}”` : "All options already selected"}
              </div>
            )}
          </div>
        )}
      </div>

      {chosen.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chosen.slice(0, maxChips).map((o) => (
            <span key={o._id} className={t.pill}>
              {o.name}
              <button
                type="button"
                onClick={() => remove(o._id)}
                className={t.pillBtn}
                title="Remove"
              >
                <X size={12} />
              </button>
            </span>
          ))}
          {chosen.length > maxChips && (
            <span className={`text-xs ${t.optionMeta}`}>
              +{chosen.length - maxChips} more
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default MultiSearchableSelect;
