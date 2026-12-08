import * as React from 'react';
import { cn } from '../../lib/cn';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#213B52] bg-[#ffffff] p-6 shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

export interface CardHeaderProps {
  title?: string;
  subtitle?: string | number;
}

export function CardHeader({ className, title, subtitle, ...props }: CardHeaderProps & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mb-4', className)} {...props}>
      {title && <h2 className="text-xl font-semibold text-[#061528]">{title}</h2>}
      {subtitle && <p className="mt-1 text-sm text-[#213B52]">{subtitle}</p>}
    </div>
  );
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('mt-6 flex items-center gap-3', className)}
      {...props}
    />
  );
}

