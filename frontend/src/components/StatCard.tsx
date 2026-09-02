import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
}) => {
  return (
    <div className="sage-card p-5 rounded-[24px] flex items-center justify-between transition-all hover:border-[#b8ca9e]">
      <div className="space-y-1">
        <p className="text-xs font-bold text-[#566557] tracking-tight">{title}</p>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-[#142116] tracking-tight">{value}</span>
        </div>
        {subtitle && <p className="text-[11px] text-[#718272] font-medium">{subtitle}</p>}
      </div>
      <div className="btn-circle shrink-0">
        <Icon className="w-4.5 h-4.5 text-[#243525]" />
      </div>
    </div>
  );
};
