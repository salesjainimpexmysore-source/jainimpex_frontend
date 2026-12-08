/* Shared class-name maps for the searchable dropdown controls.
 *
 * Kept in a plain module (not inside the component files) so both
 * SearchableSelect and MultiSearchableSelect can import them without either
 * component file exporting a non-component value — which the react-refresh
 * lint rule rejects.
 *
 * Both the Scheme module and the Purchasing Points module are light-themed;
 * `dark` is retained for any future slate-surfaced panel.
 */
export const SELECT_THEMES = {
  dark: {
    input:
      "w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 pr-16 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none",
    panel:
      "absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-slate-600 bg-slate-800 shadow-xl",
    option:
      "w-full px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-700 focus:bg-slate-700 focus:outline-none",
    optionMeta: "text-slate-400",
    empty: "px-3 py-3 text-center text-sm text-slate-500",
    pill: "inline-flex items-center gap-1 rounded-full bg-indigo-500/20 px-3 py-1 text-sm text-indigo-200",
    pillBtn: "ml-1 text-indigo-300 hover:text-indigo-100",
    icon: "text-slate-500",
  },
  light: {
    input:
      "w-full rounded border border-gray-300 bg-white px-3 py-2 pr-16 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none",
    panel:
      "absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-lg border border-gray-300 bg-white shadow-lg",
    option:
      "w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none",
    optionMeta: "text-gray-500",
    empty: "px-3 py-3 text-center text-sm text-gray-500",
    pill: "inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800",
    pillBtn: "ml-1 text-blue-600 hover:text-blue-800",
    icon: "text-gray-400",
  },
};

export default SELECT_THEMES;
