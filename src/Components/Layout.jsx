import React, { useState, useEffect } from "react";
import { useAuth } from "../Context/AuthContext";
import CRMSidebar from "./CRMSidebar";
import NotificationBell from "./NotificationBell";

const Layout = ({ children }) => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Company logos mapping
  const companyLogos = {
    'jain-impex': '/logo.jpeg',
    'ridhi': '/ridhi-logo.png',
    'shree-jain-impex': '/shree-jain-impex-logo.png'
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleLogout = () => {
    logout();
    // You might want to redirect after logout
  };

  // Global Tally-style Alt+G / Ctrl+K -> Focus Sidebar Go-To search
  // Global Escape -> Close topmost open modal if page didn't already close it
  useEffect(() => {
    const onGlobalKey = (e) => {
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const mod = isMac ? e.metaKey : e.ctrlKey;
      const key = (e.key || "").toLowerCase();
      if ((e.altKey && !mod && key === "g") || (mod && !e.altKey && key === "k")) {
        e.preventDefault();
        window.dispatchEvent(new Event("crm:focus-sidebar-search"));
        return;
      }

      if (e.key === "Escape" && !e.defaultPrevented) {
        const overlays = Array.from(
          document.querySelectorAll('.fixed.inset-0, [role="dialog"], .ant-modal-wrap')
        ).filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== "none" && style.visibility !== "hidden" && el.offsetParent !== null;
        });
        const topModal = overlays[overlays.length - 1];
        if (!topModal) return;

        // Wait one microtask/frame so component-level onEscape handlers run first
        requestAnimationFrame(() => {
          if (!document.body.contains(topModal)) return;
          const style = window.getComputedStyle(topModal);
          if (style.display === "none" || style.visibility === "hidden") return;

          const closeBtn =
            topModal.querySelector(
              'button.ant-modal-close, button[aria-label*="close" i], button[title*="close" i]'
            ) ||
            Array.from(topModal.querySelectorAll("button")).find((btn) => {
              const txt = (btn.textContent || "").trim().toLowerCase();
              if (txt === "cancel" || txt === "close" || txt === "×") return true;
              return Boolean(btn.querySelector("svg.lucide-x"));
            });

          closeBtn?.click();
        });
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  // Global Tally-style Enter = Move to next field inside forms (unless handled by component)
  const handleTallyEnterNav = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const target = e.target;
    if (!target || target.dataset?.noEnterNav !== undefined) return;
    const tag = target.tagName;
    if (tag !== "INPUT" && tag !== "SELECT") return;
    const type = (target.type || "").toLowerCase();
    if (["submit", "button", "reset", "checkbox", "radio", "file"].includes(type)) return;
    if (target.getAttribute("aria-expanded") === "true") return;

    const form = target.closest("form");
    if (!form) return;

    const focusables = Array.from(
      form.querySelectorAll(
        'input:not([type="hidden"]):not(:disabled):not([readonly]), select:not(:disabled), textarea:not(:disabled), button[type="submit"]:not(:disabled)'
      )
    ).filter((el) => el.offsetParent !== null && !el.closest('[aria-hidden="true"]'));

    const idx = focusables.indexOf(target);
    if (idx > -1 && idx + 1 < focusables.length) {
      e.preventDefault();
      focusables[idx + 1].focus();
      if (focusables[idx + 1].select && focusables[idx + 1].tagName === "INPUT") {
        focusables[idx + 1].select();
      }
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100" onKeyDown={handleTallyEnterNav}>
      {/* Sidebar - hidden on mobile, shown on desktop */}
      <div
        className={`fixed inset-0 z-40 md:hidden ${
          sidebarOpen ? "block" : "hidden"
        }`}
      >
        {/* Overlay */}
        <div
          className="fixed inset-0 bg-gray-600 bg-opacity-75"
          onClick={() => setSidebarOpen(false)}
        ></div>

        {/* Sidebar */}
        <div className="relative flex-1 flex flex-col max-w-xs w-full ">
          <div className="absolute top-0 right-0 -mr-12 pt-2">
            <button
              className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-only">Close sidebar</span>
              <svg
                className="h-6 w-6 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
          <CRMSidebar currentUser={user} />
        </div>
      </div>

      {/* Static sidebar for desktop */}
      <div className="hidden md:flex md:w-64 md:flex-col">
        <div className="flex flex-col flex-grow bg-white pt-5 ">
          <CRMSidebar currentUser={user} />
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Navbar */}
        <header className="bg-white shadow">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <button
                  className="px-4 border-r border-gray-200 text-gray-500 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 md:hidden"
                  onClick={toggleSidebar}
                >
                  <span className="sr-only">Open sidebar</span>
                  <svg
                    className="h-6 w-6"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M4 6h16M4 12h16M4 18h7"
                    />
                  </svg>
                </button>
                <div className="p-4 border-b border-gray-200">
                  <div className="flex items-center space-x-3">
                    {/* Logo - dynamic based on selected company */}
                    <div className="w-60 h-60">
                      <img
                        src={companyLogos[localStorage.getItem('selectedCompany') || 'jain-impex'] || '/logo.jpeg'}
                        alt="Company Logo"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                <NotificationBell />
                <div className="ml-3 relative">
                  <div className="flex items-center space-x-3">
                    <div className="hidden md:block">
                      <p className="text-sm font-medium text-gray-700">
                        {user?.name}
                      </p>
                      <p className="text-xs font-medium text-gray-500 capitalize">
                        {user?.role}
                      </p>
                    </div>

                    {/* Profile dropdown */}
                    <div className="relative">
                      <button className="max-w-xs flex items-center text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#EF7F1B]">
                        <span className="sr-only">Open user menu</span>
                        <div className="h-8 w-8 rounded-full bg-[#EF7F1B] flex items-center justify-center text-white font-bold">
                          {user?.name?.charAt(0) || "U"}
                        </div>
                      </button>

                      {/* Dropdown menu (shown on hover/focus) */}
                      <div className="origin-top-right absolute right-0 mt-2 w-48 rounded-md shadow-lg py-1 bg-white ring-1 ring-black ring-opacity-5 focus:outline-none opacity-0 invisible transition-opacity duration-300 hover:opacity-100 hover:visible">
                        <a
                          href="#"
                          className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          Your Profile
                        </a>
                        <a
                          href="#"
                          className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          Settings
                        </a>
                        <button
                          onClick={handleLogout}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                        >
                          Sign out
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto bg-gray-100">
          <div className="w-full px-2 sm:px-4 py-6">
            {children}
          </div>
        </main>
      </div>

      {/* RRR Watermark - subtle fixed corner */}
      <div
        style={{
          position: 'fixed',
          bottom: '8px',
          right: '12px',
          fontSize: '11px',
          color: 'rgba(0, 0, 0, 0.04)',
          pointerEvents: 'none',
          zIndex: 9999,
          userSelect: 'none',
          fontWeight: 'bold',
          letterSpacing: '1px',
        }}
      >
        RRR
      </div>
      {/* Ravi Watermark - left side */}
      <div
        style={{
          position: 'fixed',
          bottom: '8px',
          left: '280px',
          fontSize: '10px',
          color: 'rgba(0, 0, 0, 0.04)',
          pointerEvents: 'none',
          zIndex: 9999,
          userSelect: 'none',
          letterSpacing: '1px',
        }}
      >
        Ravi
      </div>
      {/* Ravi Watermark - right side */}
      <div
        style={{
          position: 'fixed',
          top: '8px',
          right: '12px',
          fontSize: '10px',
          color: 'rgba(0, 0, 0, 0.08)',
          pointerEvents: 'none',
          zIndex: 9999,
          userSelect: 'none',
          letterSpacing: '1px',
        }}
      >
        Ravi
      </div>
    </div>
  );
};

export default Layout;
