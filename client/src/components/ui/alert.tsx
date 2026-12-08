import * as React from 'react';
import { cn } from '../../lib/cn';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'error' | 'success' | 'info';
}

export function Alert({ className, variant = 'info', ...props }: AlertProps) {
  const variants = {
    error: 'bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444]',
    success: 'bg-[#10B981]/10 border border-[#10B981]/20 text-[#10B981]',
    info: 'bg-[#06CBF6]/10 border border-[#06CBF6]/20 text-[#061528]',
  };

  return (
    <div
      role="alert"
      className={cn(
        'rounded-md border p-4 text-sm',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

