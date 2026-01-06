import React from 'react';

interface LoadingSkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular' | 'card';
  width?: string | number;
  height?: string | number;
  className?: string;
  count?: number;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  variant = 'rectangular',
  width = '100%',
  height = '20px',
  className = '',
  count = 1,
}) => {
  const baseClasses = 'bg-shimmer-gradient bg-gray-700 animate-shimmer';
  
  const variantClasses = {
    text: 'rounded h-4',
    circular: 'rounded-full',
    rectangular: 'rounded',
    card: 'rounded-lg',
  };

  const skeletonStyle = {
    width: typeof width === 'number' ? `${width}px` : width,
    height: typeof height === 'number' ? `${height}px` : height,
    backgroundSize: '1000px 100%',
  };

  const skeletons = Array.from({ length: count }, (_, i) => (
    <div
      key={i}
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      style={skeletonStyle}
    />
  ));

  return count > 1 ? <div className="space-y-2">{skeletons}</div> : <>{skeletons}</>;
};

// Specialized skeleton components
export const CardSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`bg-gray-800 rounded-lg p-4 space-y-3 ${className}`}>
    <LoadingSkeleton variant="text" width="60%" height="24px" />
    <LoadingSkeleton variant="rectangular" height="100px" />
    <div className="flex gap-2">
      <LoadingSkeleton variant="rectangular" width="30%" height="40px" />
      <LoadingSkeleton variant="rectangular" width="30%" height="40px" />
      <LoadingSkeleton variant="rectangular" width="30%" height="40px" />
    </div>
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number; className?: string }> = ({ 
  rows = 5, 
  className = '' 
}) => (
  <div className={`space-y-2 ${className}`}>
    <div className="flex gap-4 pb-2 border-b border-gray-700">
      <LoadingSkeleton variant="text" width="25%" height="16px" />
      <LoadingSkeleton variant="text" width="25%" height="16px" />
      <LoadingSkeleton variant="text" width="25%" height="16px" />
      <LoadingSkeleton variant="text" width="25%" height="16px" />
    </div>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex gap-4">
        <LoadingSkeleton variant="text" width="25%" height="20px" />
        <LoadingSkeleton variant="text" width="25%" height="20px" />
        <LoadingSkeleton variant="text" width="25%" height="20px" />
        <LoadingSkeleton variant="text" width="25%" height="20px" />
      </div>
    ))}
  </div>
);

export const ChartSkeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`bg-gray-800 rounded-lg p-4 ${className}`}>
    <LoadingSkeleton variant="text" width="40%" height="20px" className="mb-4" />
    <div className="flex items-end gap-2 h-48">
      {Array.from({ length: 10 }, (_, i) => (
        <LoadingSkeleton
          key={i}
          variant="rectangular"
          width="100%"
          height={`${Math.random() * 80 + 20}%`}
        />
      ))}
    </div>
  </div>
);
