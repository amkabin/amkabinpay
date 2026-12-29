import * as React from 'react';
import { cn } from '../../lib/cn';

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'error' | 'success' | 'info';
}

export function Alert({ className, variant = 'info', ...props }: AlertProps) {
  const variants = {
    error: 'bg-failure/10 border border-failure/20 text-failure',
    success: 'bg-success/10 border border-success/20 text-success',
    info: 'bg-cyan/10 border border-cyan/20 text-navy',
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

