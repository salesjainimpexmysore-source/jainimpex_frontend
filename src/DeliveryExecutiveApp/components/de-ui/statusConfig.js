import {
  Clock,
  Truck,
  CheckCircle,
  XCircle,
  CalendarClock,
  Package,
  AlertTriangle,
  Banknote,
  MapPin,
} from 'lucide-react';

export const ASSIGNMENT_STATUS = {
  // Confirmed sales order that has not been handed to an executive yet.
  confirmed: {
    label: 'Confirmed',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    icon: Package,
  },
  assigned: {
    label: 'Assigned',
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    dot: 'bg-amber-400',
    icon: Clock,
  },
  in_transit: {
    label: 'In Transit',
    color: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
    icon: Truck,
  },
  delivered: {
    label: 'Delivered',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    icon: CheckCircle,
  },
  failed: {
    label: 'Failed',
    color: 'text-red-700',
    bg: 'bg-red-50',
    border: 'border-red-200',
    dot: 'bg-red-500',
    icon: XCircle,
  },
  rescheduled: {
    label: 'Rescheduled',
    color: 'text-violet-700',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    dot: 'bg-violet-500',
    icon: CalendarClock,
  },
  pending_reschedule: {
    label: 'Pending Reschedule',
    color: 'text-orange-700',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
    icon: AlertTriangle,
  },
};

export const PAYMENT_STATUS = {
  pending: { label: 'Pending', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-400' },
  verified: { label: 'Verified', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  rejected: { label: 'Rejected', color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', dot: 'bg-red-500' },
};

export const PAYMENT_MODE = {
  cash: { label: 'Cash', bg: 'bg-emerald-100', color: 'text-emerald-800' },
  cheque: { label: 'Cheque', bg: 'bg-blue-100', color: 'text-blue-800' },
  upi: { label: 'UPI', bg: 'bg-violet-100', color: 'text-violet-800' },
  account: { label: 'Account', bg: 'bg-slate-100', color: 'text-slate-800' },
  mixed: { label: 'Mixed', bg: 'bg-amber-100', color: 'text-amber-800' },
};

export const DE_THEME = {
  primary: '#f97316',
  primaryDark: '#ea580c',
  accent: '#1d4ed8',
};
