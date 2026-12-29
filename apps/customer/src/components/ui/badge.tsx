import * as React from 'react';
import { cn } from '../../lib/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'danger' | 'pending' | 'neutral';
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  const variants = {
    success: 'bg-success/10 text-success border border-success/20',
    danger: 'bg-failure/10 text-failure border border-failure/20',
    pending: 'bg-pending/10 text-pending border border-pending/20',
    neutral: 'bg-workspace text-secondary border border-secondary/20',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

