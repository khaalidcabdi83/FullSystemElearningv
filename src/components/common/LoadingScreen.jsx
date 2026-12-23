import React from 'react';

export function Spinner({ size = 'md', className = '' }) {
  const dims = {
    sm: 'w-4 h-4 border-2',
    md: 'w-7 h-7 border-[3px]',
    lg: 'w-11 h-11 border-4',
  };
  return (
    <span
      className={`inline-block rounded-full border-slate-200 dark:border-slate-700 border-t-[#DC2626] animate-spin ${dims[size] || dims.md} ${className}`}
      role="status"
      aria-label="Loading"
    />
  );
}

export default function LoadingScreen({ message = 'Loading AQOONLEARN...' }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-8 text-center">
      <Spinner size="lg" />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">{message}</p>
    </div>
  );
}
