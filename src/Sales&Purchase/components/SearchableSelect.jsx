import React, { useState, useRef, useEffect, useMemo } from "react";
import { Search, X } from "lucide-react";
import { SELECT_THEMES } from "./searchableSelectThemes";

/* -------------------------------------------------------------------------
 * SearchableSelect — a type-to-filter dropdown.
 *
 * Ported from the Product Master "SearchableDropdown" pattern
 * (src/Components/MasterManagement/ProductMaster.jsx). That control is the
 * house standard, so this mirrors its behaviour deliberately:
 *
 *   - the parent owns the open/closed state (one boolean per field), which is
 *     why `open` / `setOpen` are props rather than internal state;
 *   - an option click sets BOTH the id (`onChange`) and the label
 *     (`onSearchChange`), so the box shows the chosen name;
 *   - the selected value is also echoed as a pill under the input;
 *   - the dropdown closes on an outside click, which is what makes the parent
 *     boolean safe to share between several fields.
 *
 * Two variants, so the control can sit on either surface:
 *   theme="light" -> white surfaces (Scheme module, Purchasing Points module)
 *   theme="dark"  -> slate surfaces (kept for any future dark panel)
 *
 * Single-select only. For multi-select (e.g. "Selected Products") use
 * MultiSearchableSelect below, which keeps a chip list.
 * ------------------------------------------------------------------------- */

const SearchableSelect = ({
  options = [],
  value = "",
  onChange,
  placeholder = "Select…",
  theme = "dark",
  disabled = false,
  clearable = true,
  open,
  setOpen,
  disablePortal = false,
}) => {
  const t = SELECT_THEMES[theme] || SELECT_THEMES.dark;
  const [query, setQuery] = useState("");
  const [localOpen, setLocalOpen] = useState(false);
  const wrapRef = useRef(null);

  // Controlled or standalone. The Scheme form passes open/setOpen so the parent
  // can close sibling dropdowns; standalone callers just get local state.
  const isControlled = typeof open === "boolean" && typeof setOpen === "function";
  const isOpen = isControlled ? open : localOpen;
  const setOpenState = isControlled ? setOpen : setLocalOpen;

  const selected = useMemo(
    () => (options || []).find((o) => o._id === value) || null,
    [options, value]
  );

  // Keep the visible text in sync with the chosen value without fighting the
  // user while they are typing. Only overwrite when the value actually changed.
  useEffect(() => {
    if (selected) setQuery(selected.name || "");
    else if (!value) setQuery("");
  }, [selected, value]);

  // Close on an outside click. React delegates at the root, so a plain
  // document listener that checks containment is the reliable approach.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpenState(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [isOpen, setOpenState]);

  const filtered = useMemo(() => {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return options || [];
    return (options || []).filter((o) => {
      const name = String(o.name || "").toLowerCase();
      const code = String(o.code || o.productCode || "").toLowerCase();
      // A selected value keeps its own label in the box — show the full list
      // again so the user can pick a different one.
      if (selected && o._id === selected._id && name === q) return true;
      return name.includes(q) || code.includes(q);
    });
  }, [options, query, selected]);

  const pick = (option) => {
    onChange?.(option._id);
    setQuery(option.name || "");
    setOpenState(false);
  };

  const clear = () => {
    onChange?.("");
    setQuery("");
    setOpenState(false);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <div className="relative">
        <input
          type="text"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpenState(true);
          }}
          onFocus={() => setOpenState(true)}
          className={`${t.input} disabled:opacity-60`}
        />
        <div className="absolute inset-y-0 right-0 flex items-center gap-1 pr-2">
          {clearable && value && !disabled && (
            <button
              type="button"
              onClick={clear}
              className={`rounded p-0.5 ${t.icon} hover:opacity-80`}
              title="Clear"
            >
              <X size={14} />
            </button>
          )}
          <Search size={14} className={t.icon} />
        </div>
      </div>

      {isOpen && !disabled && (
        <div className={`${t.panel} ${disablePortal ? "" : ""}`}>
          {filtered.length > 0 ? (
            filtered.map((option) => (
              <button
                key={option._id}
                type="button"
                onClick={() => pick(option)}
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
            <div className={t.empty}>No matches for “{query}”</div>
          )}
        </div>
      )}

      {value && selected && (
        <div className="mt-1.5">
          <span className={t.pill}>
            {selected.name}
            {clearable && (
              <button type="button" onClick={clear} className={t.pillBtn} title="Clear">
                <X size={12} />
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
