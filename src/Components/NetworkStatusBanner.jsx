import React, { useEffect, useState } from "react";
import { WifiOff, AlertTriangle, RefreshCw, X } from "lucide-react";
import apiService from "../services/api";

/**
 * Global top banner for CRM Web when browser goes offline
 * or API requests experience slow/dropped connections.
 */
const NetworkStatusBanner = () => {
  const [status, setStatus] = useState(() =>
    typeof navigator !== "undefined" && navigator.onLine === false
      ? "offline"
      : "online"
  );
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const onOffline = () => setStatus("offline");
    const onOnline = () => {
      setStatus("online");
      apiService.setNetworkStatus("online");
    };
    const onApiNetwork = (event) => {
      const next = event?.detail?.status;
      if (next) setStatus(next);
    };

    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("network-status-change", onApiNetwork);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("network-status-change", onApiNetwork);
    };
  }, []);

  if (status === "online") return null;

  const isOffline = status === "offline";

  const handleRetry = async () => {
    if (retrying) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      return;
    }
    setRetrying(true);
    try {
      await apiService.axios.get("/auth/me", { timeout: 8000 });
      setStatus("online");
      apiService.setNetworkStatus("online");
    } catch (err) {
      if (err?.response) {
        // Any HTTP response means server & internet are reachable
        setStatus("online");
        apiService.setNetworkStatus("online");
      } else {
        setStatus(
          typeof navigator !== "undefined" && navigator.onLine === false
            ? "offline"
            : "slow"
        );
      }
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-[9998] px-4 py-2.5 text-sm shadow-md flex items-center justify-between gap-3 ${
        isOffline
          ? "bg-red-700 text-white"
          : "bg-amber-600 text-white"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isOffline ? (
          <WifiOff className="h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0" />
        )}
        <span className="font-medium truncate">
          {isOffline
            ? "No internet connection — Please check your Wi-Fi or network."
            : "Slow or unstable connection — Requests are taking longer than usual."}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-1 text-xs font-semibold text-white transition disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
          {retrying ? "Checking..." : "Retry"}
        </button>
        {!isOffline && (
          <button
            type="button"
            onClick={() => setStatus("online")}
            aria-label="Dismiss"
            className="rounded-lg p-1 hover:bg-white/20 transition"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default NetworkStatusBanner;
