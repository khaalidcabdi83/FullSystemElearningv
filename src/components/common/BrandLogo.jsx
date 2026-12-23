import React from 'react';
import { GraduationCap } from 'lucide-react';

export default function BrandLogo({ size = 'md', showTagline = false, lightText = false }) {
  const sizes = {
    sm: { box: 'w-8 h-8', icon: 'w-4 h-4', text: 'text-lg' },
    md: { box: 'w-10 h-10', icon: 'w-5 h-5', text: 'text-xl' },
    lg: { box: 'w-12 h-12', icon: 'w-6 h-6', text: 'text-2xl' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${s.box} relative rounded-xl bg-[#DC2626] flex items-center justify-center shadow-sm shadow-red-600/25`}
      >
        <GraduationCap className={`${s.icon} text-white`} />
        <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#FACC15] border-2 border-white dark:border-[#111827]" />
      </div>
      <div className="leading-tight">
        <div className={`font-heading font-extrabold tracking-tight ${s.text} ${lightText ? 'text-white' : 'text-[#1E293B] dark:text-white'}`}>
          AQOON<span className="text-[#DC2626]">LEARN</span>
        </div>
        {showTagline && (
          <div className="text-[11px] font-medium tracking-wider uppercase text-slate-500 dark:text-slate-400">
            Enterprise LMS
          </div>
        )}
      </div>
    </div>
  );
}
