import React from 'react';
import { Loader2 } from 'lucide-react';

export default function DeLoading({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 size={32} className="animate-spin text-orange-500" />
      <p className="mt-3 text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}
