import * as React from 'react';
import { cn } from '../../lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ className, label, error, ...props }: InputProps) {
  const id = React.useId();
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-navy mb-1" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        id={id}
        className={cn(
          'flex h-10 w-full rounded-md border border-secondary bg-white px-3 py-1 text-sm text-navy placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan focus:border-cyan disabled:opacity-50 disabled:pointer-events-none',
          error && 'border-failure focus:ring-failure focus:border-failure',
          className,
        )}
        {...props}
      />
      {error && (
        <p className="mt-1 text-xs text-failure">{error}</p>
      )}
    </div>
  );
}
