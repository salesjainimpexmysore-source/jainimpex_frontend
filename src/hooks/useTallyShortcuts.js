import { useEffect, useRef } from "react";

/**
 * Reusable Tally-style keyboard shortcut hook for CRM modules.
 *
 * Supported shortcuts:
 * - Alt + N        -> onNew (Add new record)
 * - Ctrl/Cmd + S   -> onSave (Save active form/modal, works while typing)
 * - Ctrl/Cmd + F   -> onSearch (Focus search input)
 * - Alt + R        -> onRefresh (Refresh list without browser reload)
 * - Escape         -> onEscape (Close active modal / popup)
 * - F1 or ?        -> onHelp (Show shortcuts help)
 */
export const useTallyShortcuts = (handlers = {}) => {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const onKeyDown = (e) => {
      const h = handlersRef.current || {};
      const activeTag = document.activeElement?.tagName;
      const isTyping =
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        document.activeElement?.isContentEditable;

      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const mod = isMac ? e.metaKey : e.ctrlKey;
      const key = (e.key || "").toLowerCase();

      if (e.altKey && !mod && key === "n" && !isTyping && h.onNew) {
        e.preventDefault();
        h.onNew();
        return;
      }

      if (mod && !e.altKey && key === "s" && h.onSave) {
        const handled = h.onSave();
        if (handled !== false) {
          e.preventDefault();
        }
        return;
      }

      if (mod && !e.altKey && key === "f" && h.onSearch) {
        e.preventDefault();
        h.onSearch();
        return;
      }

      if (e.altKey && !mod && key === "r" && !isTyping && h.onRefresh) {
        e.preventDefault();
        h.onRefresh();
        return;
      }

      if (e.key === "Escape" && h.onEscape) {
        h.onEscape();
        return;
      }

      if ((e.key === "F1" || (e.key === "?" && !isTyping)) && h.onHelp) {
        e.preventDefault();
        h.onHelp();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};

export default useTallyShortcuts;
