import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  colorVariant?: 'emerald' | 'amber' | 'rose' | 'blue';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
}) => {
  return (
    <div className="swiss-card p-4 rounded-md flex items-center justify-between">
      <div>
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{title}</p>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="text-2xl font-bold text-slate-900 tracking-tight font-mono">{value}</span>
          {subtitle && <span className="text-[10px] text-slate-400 font-normal">{subtitle}</span>}
        </div>
      </div>
      <div className="w-8 h-8 rounded-md bg-slate-100 flex items-center justify-center text-slate-600">
        <Icon className="w-4 h-4" />
      </div>
    </div>
  );
};
