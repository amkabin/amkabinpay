import * as React from 'react';
import { cn } from '../../lib/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'danger' | 'pending' | 'neutral';
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  const variants = {
    success: 'bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/20',
    danger: 'bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/20',
    pending: 'bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/20',
    neutral: 'bg-[#F4F8FB] text-[#213B52] border border-[#213B52]/20',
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

