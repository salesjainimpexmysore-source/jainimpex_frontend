import React from 'react';

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-orange-500 to-orange-600 text-white shadow-md shadow-orange-200 hover:from-orange-600 hover:to-orange-700',
  secondary:
    'border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700',
  ghost: 'text-slate-600 hover:bg-slate-100',
};

export default function DeButton({
  children,
  variant = 'secondary',
  className = '',
  icon: Icon,
  loading,
  disabled,
  href,
  ...props
}) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${VARIANTS[variant]} ${className}`;
  const inner = (
    <>
      {Icon && <Icon size={16} className={loading ? 'animate-spin' : ''} />}
      {children}
    </>
  );

  // Anchor when a destination is given, button otherwise — an <a> keeps the
  // open-in-new-tab and middle-click behaviour that a button cannot provide.
  if (href) {
    return (
      <a href={href} className={cls} {...props}>
        {inner}
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cls}
      {...props}
    >
      {inner}
    </button>
  );
}
