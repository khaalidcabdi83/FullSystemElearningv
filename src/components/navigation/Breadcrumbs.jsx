import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Breadcrumbs({ items = [], homeTo = '/professional/dashboard' }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      <Link
        to={homeTo}
        className="inline-flex items-center gap-1 hover:text-[#DC2626] transition-colors"
      >
        <Home className="w-3.5 h-3.5" />
        <span>Dashboard</span>
      </Link>
      {items.map((item, idx) => (
        <React.Fragment key={item.label || idx}>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          {item.to && idx < items.length - 1 ? (
            <Link to={item.to} className="hover:text-[#DC2626] transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="font-semibold text-[#1E293B] dark:text-white">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}
