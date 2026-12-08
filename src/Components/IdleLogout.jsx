import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '../Context/AuthContext';

const IDLE_TIMEOUT = 15 * 60 * 1000; // 15 minutes
const WARNING_BEFORE = 60 * 1000;    // Show warning 1 minute before logout

/**
 * IdleLogout — auto-logs out the CRM web user after 15 minutes of inactivity.
 * Activity = mouse move, click, keypress, scroll, touch.
 * Shows a 1-minute warning popup before logging out.
 */
export default function IdleLogout() {
  const { user, logout } = useAuth();
  const [showWarning, setShowWarning] = useState(false);
  const timerRef = useRef(null);
  const warningTimerRef = useRef(null);

  const doLogout = useCallback(() => {
    setShowWarning(false);
    logout();
  }, [logout]);

  const resetTimers = useCallback(() => {
    // Clear existing timers
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    setShowWarning(false);

    // Set warning timer (fires 1 min before logout)
    warningTimerRef.current = setTimeout(() => {
      setShowWarning(true);
    }, IDLE_TIMEOUT - WARNING_BEFORE);

    // Set logout timer
    timerRef.current = setTimeout(() => {
      doLogout();
    }, IDLE_TIMEOUT);
  }, [doLogout]);

  useEffect(() => {
    if (!user) return; // Only track when logged in

    const events = ['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart', 'click'];

    const handleActivity = () => {
      resetTimers();
    };

    // Start timers
    resetTimers();

    // Listen for activity
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    };
  }, [user, resetTimers]);

  const handleStayLoggedIn = () => {
    resetTimers();
  };

  if (!showWarning || !user) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]">
      <div className="bg-white rounded-2xl p-6 shadow-2xl max-w-sm w-full mx-4 text-center">
        <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-2">Session Expiring</h3>
        <p className="text-sm text-slate-600 mb-5">
          You'll be logged out in <span className="font-bold text-amber-600">1 minute</span> due to inactivity.
        </p>
        <button
          onClick={handleStayLoggedIn}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition"
        >
          Stay Logged In
        </button>
      </div>
    </div>
  );
}
