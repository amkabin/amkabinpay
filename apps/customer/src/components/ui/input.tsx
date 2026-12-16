import * as React from 'react';
import { cn } from '../../lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ className, label, error, ...props }: InputProps) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-[#061528] mb-1">{label}</label>
      )}
      <input
        className={cn(
          'flex h-10 w-full rounded-md border border-[#213B52] bg-[#ffffff] px-3 py-1 text-sm text-[#061528] placeholder:text-[#6b7280] focus:outline-none focus:ring-2 focus:ring-[#06CBF6] focus:border-[#06CBF6] disabled:opacity-50 disabled:pointer-events-none',
          error && 'border-[#EF4444] focus:ring-[#EF4444] focus:border-[#EF4444]',
          className,
        )}
        {...props}
      />
      {error && (
        <p className="mt-1 text-xs text-[#EF4444]">{error}</p>
      )}
    </div>
  );
}

