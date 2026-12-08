import React from 'react';
import { ASSIGNMENT_STATUS } from './statusConfig';

export default function DeStatusBadge({ status, config = ASSIGNMENT_STATUS }) {
  const key = (status || '').toLowerCase().replace(/\s+/g, '_');
  const cfg = config[key] || {
    label: status || 'Unknown',
    color: 'text-slate-600',
    bg: 'bg-slate-50',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  };
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${cfg.bg} ${cfg.color} ${cfg.border}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {Icon && <Icon size={12} />}
      {cfg.label}
    </span>
  );
}
