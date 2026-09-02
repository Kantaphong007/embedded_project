import React from 'react';

interface LoadingSkeletonProps {
  type?: 'card' | 'table' | 'calendar' | 'list';
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ type = 'card', count = 3 }) => {
  if (type === 'list') {
    return (
      <div className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="p-3.5 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="h-4 w-32 skeleton rounded-full"></div>
              <div className="h-4 w-16 skeleton rounded-full"></div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="h-3 w-20 skeleton rounded-full"></div>
              <div className="h-3 w-16 skeleton rounded-full"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (type === 'table') {
    return (
      <div className="sage-panel p-0 overflow-hidden space-y-0">
        <div className="p-4 bg-[#f2f6f1] border-b border-[#e1ebe0] flex items-center justify-between">
          <div className="h-4 w-40 skeleton rounded-full"></div>
          <div className="h-4 w-24 skeleton rounded-full"></div>
        </div>
        <div className="divide-y divide-[#e5eae3] p-4 space-y-4">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="pt-3 flex items-center justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-1/3 skeleton rounded-full"></div>
                <div className="h-3 w-1/2 skeleton rounded-full"></div>
              </div>
              <div className="h-8 w-24 skeleton rounded-full"></div>
            </div>
          ))}
        </div>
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
