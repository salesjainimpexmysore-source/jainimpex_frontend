import React, { useState, useEffect } from 'react';
import { ref, onValue, update, remove } from 'firebase/database';
import { rtdb } from '../config/firebase';
import { useAuth } from '../Context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Bell, X, CheckCheck, Trash2, ExternalLink, ShoppingCart, FileText,
  Wallet, Truck, TruckIcon, RefreshCw, UserPlus, Receipt, AlertTriangle,
  Calendar, Target, Trophy, Settings, Clock, ChevronRight
} from 'lucide-react';

const TYPES = {
  order_request:           { Icon: ShoppingCart,  label: 'Order Request',     iconBg: 'bg-orange-100', iconColor: 'text-orange-600', cardBorder: 'border-l-orange-500' },
  sales_order:             { Icon: FileText,      label: 'Sales Order',       iconBg: 'bg-blue-100',   iconColor: 'text-blue-600',   cardBorder: 'border-l-blue-500' },
  payment:                 { Icon: Wallet,        label: 'Payment',           iconBg: 'bg-green-100',  iconColor: 'text-green-600',  cardBorder: 'border-l-green-500' },
  delivery_completed:      { Icon: Truck,         label: 'Delivered',         iconBg: 'bg-emerald-100',iconColor: 'text-emerald-600',cardBorder: 'border-l-emerald-500' },
  delivery_failed:         { Icon: TruckIcon,     label: 'Delivery Failed',   iconBg: 'bg-red-100',    iconColor: 'text-red-600',    cardBorder: 'border-l-red-500' },
  delivery_rescheduled:    { Icon: RefreshCw,     label: 'Rescheduled',       iconBg: 'bg-yellow-100', iconColor: 'text-yellow-600', cardBorder: 'border-l-yellow-500' },
  new_dealer:              { Icon: UserPlus,      label: 'New Dealer',        iconBg: 'bg-purple-100', iconColor: 'text-purple-600', cardBorder: 'border-l-purple-500' },
  expense:                 { Icon: Receipt,       label: 'Expense',           iconBg: 'bg-slate-100',  iconColor: 'text-slate-600',  cardBorder: 'border-l-slate-400' },
  no_punch:                { Icon: AlertTriangle, label: 'No Punch-In',       iconBg: 'bg-amber-100',  iconColor: 'text-amber-600',  cardBorder: 'border-l-amber-500' },
  absent_review:           { Icon: AlertTriangle, label: 'Absent Review',     iconBg: 'bg-rose-100',   iconColor: 'text-rose-600',   cardBorder: 'border-l-rose-500' },
  leave_request:           { Icon: Calendar,      label: 'Leave Request',     iconBg: 'bg-indigo-100', iconColor: 'text-indigo-600', cardBorder: 'border-l-indigo-500' },
  turnover_achieved:       { Icon: Target,        label: 'Turnover Achieved', iconBg: 'bg-teal-100',   iconColor: 'text-teal-600',   cardBorder: 'border-l-teal-500' },
  dealer_turnover_achieved:{ Icon: Trophy,        label: 'Dealer Turnover',   iconBg: 'bg-violet-100', iconColor: 'text-violet-600', cardBorder: 'border-l-violet-500' },
  system:                  { Icon: Settings,      label: 'System',            iconBg: 'bg-gray-100',   iconColor: 'text-gray-500',   cardBorder: 'border-l-gray-300' },
};

const ROUTES = {
  order_request:        { path: '/dealer-app/order-requests', permission: 'dealer.order.requests' },
  sales_order:          { path: '/sales-purchase/sales-order-dashboard', permission: 'sales.order.dashboard' },
  payment:              { path: '/se-app/collections', permission: 'sales.executive.app' },
  leave_request:        { path: '/hrms-admin/geo-attendance', permission: 'attendance.master' },
  no_punch:             { path: '/hrms-admin/geo-attendance', permission: 'attendance.master' },
  absent_review:        { path: '/hrms-admin/absent-review', permission: 'attendance.master' },
  expense:              { path: '/se-app/expenses', permission: 'expense.management' },
  delivery_completed:   { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
  delivery_failed:      { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
  delivery_rescheduled: { path: '/de-app/monitoring', permission: 'delivery.executive.app' },
  new_dealer:           { path: '/masters/dealers', permission: 'dealer.master' },
  turnover_achieved:    { path: '/sales-purchase/purchasing-points', permission: 'purchasing.points' },
  dealer_turnover_achieved: { path: '/sales-purchase/purchasing-points', permission: 'purchasing.points' },
  system:               { path: '/dashboard', permission: 'dashboard.view' },
};

const getMeta = (t) => TYPES[t] || TYPES.system;

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const company = localStorage.getItem('selectedCompany') || 'jain-impex';
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const notifRef = ref(rtdb, `/notifications/${company}`);
    const unsub = onValue(notifRef, (snapshot) => {
      const data = snapshot.val();
      if (!data) { setNotifications([]); return; }
      setNotifications(
        Object.entries(data)
          .map(([id, n]) => ({ ...n, id }))
          .filter((n) => !Array.isArray(n.visibleToRoles) || n.visibleToRoles.includes(user?.role))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      );
    });
    return unsub;
  }, [company, user?.role]);

  const canAccess = (type) => user?.role === 'super_admin' || (ROUTES[type] && hasPermission(ROUTES[type].permission));
  const handleClick = (n) => { markRead(n.id); if (ROUTES[n.type] && canAccess(n.type)) navigate(ROUTES[n.type].path); };
  const markRead = (id) => update(ref(rtdb, `/notifications/${company}/${id}`), { read: true });
  const markAll  = () => notifications.filter(n => !n.read).forEach(n => markRead(n.id));
  const del      = (id) => remove(ref(rtdb, `/notifications/${company}/${id}`));
  const clearAll = () => remove(ref(rtdb, `/notifications/${company}`));

  const filtered = notifications.filter(n => filter === 'all' ? true : filter === 'unread' ? !n.read : n.type === filter);
  const unread = notifications.filter(n => !n.read).length;
  const types = [...new Set(notifications.map(n => n.type))];

  const timeAgo = (ts) => {
    if (!ts) return '';
    const d = Date.now() - ts;
    if (d < 60000) return 'Just now';
    if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
    if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
    return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="p-6 w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-lg">
            <Bell className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
            <p className="text-sm text-slate-500">{unread > 0 ? `${unread} unread` : 'All caught up'} · {notifications.length} total</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {unread > 0 && (
            <button onClick={markAll} className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition shadow-sm">
              <CheckCheck size={16} /> Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <button onClick={clearAll} className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition">
              <Trash2 size={16} /> Clear all
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {[{ key: 'all', label: 'All' }, { key: 'unread', label: `Unread (${unread})` }].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${filter === f.key ? 'bg-slate-900 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>
            {f.label}
          </button>
        ))}
        <div className="w-px h-6 bg-slate-200 mx-1" />
        {types.map(t => {
          const m = getMeta(t);
          const Icon = m.Icon;
          return (
            <button key={t} onClick={() => setFilter(t)}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition flex items-center gap-1.5 ${filter === t ? 'bg-slate-900 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>
              <Icon size={14} /> {m.label}
            </button>
          );
        })}
      </div>

      {/* Notification List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24">
          <div className="h-20 w-20 rounded-full bg-slate-100 flex items-center justify-center mb-4">
            <Bell size={32} className="text-slate-300" />
          </div>
          <p className="text-lg font-semibold text-slate-400">No notifications</p>
          <p className="text-sm text-slate-400 mt-1">You're all caught up</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(n => {
            const m = getMeta(n.type);
            const Icon = m.Icon;
            return (
              <div
                key={n.id}
                onClick={() => handleClick(n)}
                className={`group relative flex items-center gap-5 rounded-xl border-l-4 ${m.cardBorder} bg-white border border-slate-100 px-6 py-5 cursor-pointer transition-all hover:shadow-md hover:border-slate-200 ${!n.read ? 'ring-1 ring-blue-100' : ''}`}
              >
                {/* Icon */}
                <div className={`flex-shrink-0 h-11 w-11 rounded-lg ${m.iconBg} flex items-center justify-center`}>
                  <Icon size={20} className={m.iconColor} />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className={`text-[15px] leading-tight ${!n.read ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>
                      {n.title}
                    </h3>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-blue-500 flex-shrink-0" />}
                  </div>
                  <p className="text-sm text-slate-600 font-medium line-clamp-1">{n.message}</p>
                </div>

                {/* Time + Action */}
                <div className="flex-shrink-0 flex items-center gap-4">
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-xs text-slate-400">
                      <Clock size={12} /> {timeAgo(n.createdAt)}
                    </div>
                    {canAccess(n.type) && (
                      <div className="flex items-center gap-0.5 text-xs text-blue-500 font-medium mt-1 opacity-0 group-hover:opacity-100 transition">
                        View <ChevronRight size={12} />
                      </div>
                    )}
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); del(n.id); }}
                    className="p-2 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 text-slate-300 hover:text-red-500 transition"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
