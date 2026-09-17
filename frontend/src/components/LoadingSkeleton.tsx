import React from 'react';

interface LoadingSkeletonProps {
  type?: 'card' | 'table' | 'calendar' | 'list';
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ type = 'card', count = 3 }) => {
  if (type === 'list') {
    const titleWidths = ['w-28', 'w-36', 'w-24', 'w-32', 'w-28'];
    const statusWidths = ['w-16', 'w-14', 'w-16', 'w-14', 'w-16'];

    return (
      <div className="space-y-2.5">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="p-3 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] flex items-center justify-between"
          >
            <div className="space-y-1.5 flex-1 pr-3">
              <div className={`h-3.5 ${titleWidths[i % titleWidths.length]} skeleton rounded-full`}></div>
              <div className="h-2.5 w-20 skeleton rounded-full opacity-70"></div>
            </div>
            <div className={`h-5 ${statusWidths[i % statusWidths.length]} skeleton rounded-full shrink-0`}></div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'table') {
    return (
      <div className="divide-y divide-[#e5eae3]">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <div className="h-5 w-20 skeleton rounded-full"></div>
                <div className="h-4 w-32 skeleton rounded-full"></div>
                <div className="h-4 w-16 skeleton rounded-full"></div>
              </div>
              <div className="h-3 w-48 skeleton rounded-full opacity-70"></div>
            </div>
            <div className="h-8 w-24 skeleton rounded-full shrink-0"></div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'calendar') {
    return (
      <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
        {Array.from({ length: 35 }).map((_, i) => (
          <div
            key={i}
            className="h-14 sm:h-16 p-1.5 sm:p-3 rounded-xl sm:rounded-2xl border border-[#e1ebe0] bg-white flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 sm:h-4 w-4 sm:w-5 skeleton rounded-full"></div>
              {i % 4 === 0 && <div className="hidden sm:block h-3 w-7 skeleton rounded-full"></div>}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 skeleton rounded-full"></div>
              {i % 3 === 0 && <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 skeleton rounded-full"></div>}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sage-card p-5 rounded-[24px] space-y-4 border border-[#e1ebe0]">
          <div className="flex items-center justify-between">
            <div className="h-4 w-28 skeleton rounded-full"></div>
            <div className="h-5 w-20 skeleton rounded-full"></div>
          </div>
          <div className="h-7 w-3/4 skeleton rounded-full"></div>
          <div className="h-4 w-full skeleton rounded-full"></div>
          <div className="pt-3 border-t border-[#e1ebe0] flex gap-2">
            <div className="h-9 flex-1 skeleton rounded-full"></div>
            <div className="h-9 w-20 skeleton rounded-full"></div>
          </div>
        </div>
      ))}
    </div>
  );
};
