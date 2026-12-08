import * as React from 'react';
import { cn } from '../../lib/cn';

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  size?: 'sm' | 'md' | 'lg';
}

export function Spinner({ className, size = 'md', ...props }: SpinnerProps) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  return (
    <svg
      className={cn('animate-spin text-[#06CBF6]', sizes[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

export interface LoadingProps extends React.HTMLAttributes<HTMLDivElement> {
  message?: string;
}

export function Loading({ className, message = 'Processing...', ...props }: LoadingProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center gap-3 py-10', className)}
      {...props}
    >
      <Spinner size="lg" />
      <p className="text-sm text-[#213B52]">{message}</p>
    </div>
  );
}

