import React from 'react';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

const STYLES = {
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  error: 'bg-red-50 border-red-200 text-red-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
  info: 'bg-blue-50 border-blue-200 text-blue-800',
};

const ICONS = { success: CheckCircle, error: AlertCircle, warning: AlertCircle, info: Info };

export default function DeAlert({ type = 'info', message, onClose }) {
  if (!message) return null;
  const Icon = ICONS[type] || Info;
  return (
    <div className={`mb-4 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${STYLES[type]}`}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <p className="flex-1 font-medium">{message}</p>
      {onClose && (
        <button type="button" onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
