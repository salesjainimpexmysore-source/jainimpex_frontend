import React, { useState, useEffect, useRef } from 'react';
import { ref, onValue, update, remove } from 'firebase/database';
import { rtdb } from '../config/firebase';
import { useAuth } from '../Context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Bell, X, Check, CheckCheck, Trash2 } from 'lucide-react';

const TYPE_ICONS = {
  order_request: '🛒',
  sales_order: '📋',
  payment: '💰',
  delivery_completed: '✅',
  delivery_failed: '❌',
  delivery_rescheduled: '🔄',
  new_dealer: '👤',
  expense: '🧾',
  turnover_achieved: '🎯',
  dealer_turnover_achieved: '🏆',
  default: '🔔',
};

const TYPE_COLORS = {
  order_request: 'border-l-orange-400',
  sales_order: 'border-l-blue-400',
  payment: 'border-l-green-400',
  delivery_completed: 'border-l-emerald-400',
  delivery_failed: 'border-l-red-400',
  delivery_rescheduled: 'border-l-yellow-400',
  new_dealer: 'border-l-purple-400',
  expense: 'border-l-slate-400',
  turnover_achieved: 'border-l-teal-400',
  dealer_turnover_achieved: 'border-l-indigo-400',
};

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);
  const company = localStorage.getItem('selectedCompany') || 'jain-impex';
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();

  // Route mapping for each notification type + required permission
  const NOTIFICATION_ROUTES = {
    order_request: { path: '/dealer-app/order-requests', permission: 'dealer.order.requests' },
    sales_order: { path: '/sales-purchase/sales-order-dashboard', permission: 'sales.order.dashboard' },
    payment: { path: '/se-app/collections', permission: 'sales.executive.app' },
    leave_request: { path: '/hrms-admin/geo-attendance', permission: 'attendance.master' },
    no_punch: { path: '/hrms-admin/geo-attendance', permission: 'attendance.master' },
    absent_review: { path: '/hrms-admin/absent-review', permission: 'attendance.master' },
    expense: { path: '/se-app/expenses', permission: 'expense.management' },
    delivery_completed: { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
    delivery_failed: { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
    delivery_rescheduled: { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
    new_dealer: { path: '/masters/dealers', permission: 'dealer.master' },
    turnover_achieved: { path: '/sales-purchase/purchasing-points', permission: 'purchasing.points' },
    dealer_turnover_achieved: { path: '/sales-purchase/purchasing-points', permission: 'purchasing.points' },
    system: { path: '/dashboard', permission: 'dashboard.view' },
  };

  // Check if user can access a notification's target page
  const canAccessRoute = (type) => {
    if (user?.role === 'super_admin') return true;
    const route = NOTIFICATION_ROUTES[type];
    if (!route || !route.permission) return false;
    return hasPermission(route.permission);
  };

  // Handle notification click — mark read + redirect if allowed
  const handleNotificationClick = (notif) => {
    markAsRead(notif.id);
    const route = NOTIFICATION_ROUTES[notif.type];
    if (route && canAccessRoute(notif.type)) {
      setIsOpen(false);
      navigate(route.path);
    }
    // If no access, just marks as read — no redirect
  };

  // Listen to Firebase RTDB for notifications
  useEffect(() => {
    const notifRef = ref(rtdb, `/notifications/${company}`);

    const unsub = onValue(notifRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }

      const list = Object.entries(data)
        .map(([id, notif]) => ({ ...notif, id }))
        .filter((notif) => !Array.isArray(notif.visibleToRoles) || notif.visibleToRoles.includes(user?.role))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 50); // Keep last 50

      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.read).length);

      // Play sound for new high-priority notifications
      if (list.length > 0 && !list[0].read && list[0].priority === 'high') {
        playNotificationSound();
      }
    });

    return unsub;
  }, [company, user?.role]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Request browser notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Show browser notification for new items
  useEffect(() => {
    if (notifications.length > 0 && !notifications[0].read && notifications[0].priority === 'high') {
      showBrowserNotification(notifications[0]);
    }
  }, [notifications]);

  const playNotificationSound = () => {
    try {
      const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbsGczHjqIxN/Xu2Y2Fx5Eli0A');
      audio.volume = 0.3;
      audio.play().catch(() => {});
    } catch { /* browser audio is optional */ }
  };

  const showBrowserNotification = (notif) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(notif.title, {
        body: notif.message,
        icon: '/logo.jpeg',
        tag: notif.id,
      });
    }
  };

  const markAsRead = (notifId) => {
    const notifRef = ref(rtdb, `/notifications/${company}/${notifId}`);
    update(notifRef, { read: true });
  };

  const markAllRead = () => {
    notifications.filter((n) => !n.read).forEach((n) => markAsRead(n.id));
  };

  const deleteNotification = (notifId) => {
    const notifRef = ref(rtdb, `/notifications/${company}/${notifId}`);
    remove(notifRef);
  };

  const clearAll = () => {
    const notifRef = ref(rtdb, `/notifications/${company}`);
    remove(notifRef);
  };

  const formatTime = (ts) => {
    if (!ts) return '';
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-lg hover:bg-slate-100 transition"
        aria-label="Notifications"
      >
        <Bell size={20} className="text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-96 max-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h3 className="font-bold text-slate-900">Notifications</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="text-[11px] font-medium text-blue-600 hover:underline flex items-center gap-1">
                  <CheckCheck size={12} /> Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button onClick={clearAll} className="text-[11px] font-medium text-red-500 hover:underline flex items-center gap-1">
                  <Trash2 size={12} /> Clear
                </button>
              )}
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-[440px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                <Bell size={32} className="mb-2 opacity-40" />
                <p className="text-sm">No notifications</p>
              </div>
            ) : (
              notifications.slice(0, 10).map((notif) => (
                <div
                  key={notif.id}
                  className={`flex items-start gap-3 border-b border-slate-50 px-4 py-3 border-l-4 transition cursor-pointer hover:bg-slate-50 ${
                    TYPE_COLORS[notif.type] || 'border-l-slate-200'
                  } ${!notif.read ? 'bg-blue-50/40' : ''}`}
                  onClick={() => handleNotificationClick(notif)}
                >
                  <span className="text-lg mt-0.5">{TYPE_ICONS[notif.type] || TYPE_ICONS.default}</span>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-tight ${!notif.read ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
                      {notif.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{notif.message}</p>
                    <p className="text-[10px] text-slate-400 mt-1">{formatTime(notif.createdAt)}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteNotification(notif.id); }}
                    className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-red-500 transition"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* View All Footer — always visible */}
          <div className="border-t border-slate-100 px-4 py-2.5 text-center">
            <button
              onClick={() => { setIsOpen(false); navigate('/notifications'); }}
              className="text-sm font-semibold text-blue-600 hover:text-blue-800 transition"
            >
              View All Notifications {notifications.length > 0 ? `(${notifications.length})` : ''}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
