import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldAlert, LogOut } from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import apiService from "../services/api";

/**
 * Global modal shown when the current web session is invalidated
 * (e.g., the same user logged in from another browser/device).
 * Clicking OK logs out cleanly and redirects to login.
 */
const SessionExpiredModal = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [modalState, setModalState] = useState(null); // { message, anotherDevice }
  const lastCheckRef = useRef(0);

  useEffect(() => {
    const handleSessionExpired = (event) => {
      if (!user) return;
      const detail = event?.detail || {};
      setModalState((prev) =>
        prev || {
          message:
            detail.message ||
            "Session expired. You have been logged in from another device.",
          anotherDevice: Boolean(detail.anotherDevice),
        }
      );
    };

    window.addEventListener("session-expired", handleSessionExpired);
    return () => window.removeEventListener("session-expired", handleSessionExpired);
  }, [user]);

  // Also check session when user switches back to this browser tab
  useEffect(() => {
    if (!user) return undefined;

    const verifyOnFocus = () => {
      if (document.visibilityState && document.visibilityState !== "visible") {
        return;
      }
      const now = Date.now();
      if (now - lastCheckRef.current < 15000) return;
      lastCheckRef.current = now;
      apiService.getCurrentUser().catch(() => {
        // 401 is handled globally via the 'session-expired' event in api.js
      });
    };

    document.addEventListener("visibilitychange", verifyOnFocus);
    window.addEventListener("focus", verifyOnFocus);
    return () => {
      document.removeEventListener("visibilitychange", verifyOnFocus);
      window.removeEventListener("focus", verifyOnFocus);
    };
  }, [user]);

  const handleConfirmLogout = async () => {
    setModalState(null);
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  };

  if (!modalState) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h3
              id="session-expired-title"
              className="text-lg font-bold text-slate-900"
            >
              {modalState.anotherDevice
                ? "Logged In From Another Device"
                : "Session Expired"}
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {modalState.message}
            </p>
            {modalState.anotherDevice && (
              <p className="mt-1.5 text-xs text-slate-500">
                Only one active session is allowed per account. Click OK to
                return to the login screen.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={handleConfirmLogout}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition"
          >
            <LogOut className="h-4 w-4" />
            OK, Logout
          </button>
        </div>
      </div>
    </div>
  );
};

export default SessionExpiredModal;
