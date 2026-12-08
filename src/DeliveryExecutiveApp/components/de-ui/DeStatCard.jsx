import React from 'react';

export default function DeStatCard({ label, value, sub, icon: Icon, tone = 'default' }) {
  const tones = {
    default: 'from-slate-50 to-white border-slate-200 text-slate-900',
    orange: 'from-orange-50 to-white border-orange-200 text-orange-700',
    blue: 'from-blue-50 to-white border-blue-200 text-blue-700',
    green: 'from-emerald-50 to-white border-emerald-200 text-emerald-700',
    red: 'from-red-50 to-white border-red-200 text-red-700',
    violet: 'from-violet-50 to-white border-violet-200 text-violet-700',
  };
  const iconTones = {
    default: 'bg-slate-100 text-slate-600',
    orange: 'bg-orange-100 text-orange-600',
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-emerald-100 text-emerald-600',
    red: 'bg-red-100 text-red-600',
    violet: 'bg-violet-100 text-violet-600',
  };

  return (
    <div
      className={`rounded-2xl border bg-gradient-to-br p-4 shadow-sm ${tones[tone] || tones.default}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
          {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl p-2.5 ${iconTones[tone] || iconTones.default}`}>
            <Icon size={20} />
          </div>
        )}
      </div>
    </div>
  );
}
