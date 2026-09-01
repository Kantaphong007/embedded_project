import React from 'react';

interface LoadingSkeletonProps {
  type?: 'card' | 'table' | 'calendar';
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({ type = 'card', count = 3 }) => {
  if (type === 'table') {
    return (
      <div className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="light-card p-4 rounded-2xl flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-4 w-1/3 skeleton rounded-lg"></div>
              <div className="h-3 w-1/2 skeleton rounded-lg"></div>
            </div>
            <div className="h-8 w-24 skeleton rounded-xl"></div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'calendar') {
    return (
      <div className="grid grid-cols-7 gap-3">
        {Array.from({ length: 28 }).map((_, i) => (
          <div key={i} className="h-24 light-card p-3 rounded-2xl flex flex-col justify-between">
            <div className="h-4 w-6 skeleton rounded"></div>
            <div className="h-3 w-full skeleton rounded mt-2"></div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="light-card p-5 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 skeleton rounded-lg"></div>
            <div className="h-4 w-16 skeleton rounded-lg"></div>
          </div>
          <div className="h-6 w-3/4 skeleton rounded-lg"></div>
          <div className="h-4 w-full skeleton rounded-lg"></div>
          <div className="pt-4 border-t border-slate-100 flex gap-2">
            <div className="h-9 flex-1 skeleton rounded-xl"></div>
            <div className="h-9 w-20 skeleton rounded-xl"></div>
          </div>
        </div>
      ))}
    </div>
  );
};
