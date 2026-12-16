import { RefreshCw } from "lucide-react";

const RefreshButton = ({ onClick, refreshing = false, disabled = false, title = "Refresh data" }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={refreshing || disabled}
    className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
    title={title}
  >
    <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
    {refreshing ? "Refreshing..." : "Refresh"}
  </button>
);

export default RefreshButton;
