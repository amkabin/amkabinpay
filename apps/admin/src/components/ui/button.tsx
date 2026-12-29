import * as React from 'react';
import { cn } from '../../lib/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'success' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  asChild?: boolean;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  disabled,
  asChild,
  children,
  ...props
}: ButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';

  const variants = {
    primary: 'bg-[#061528] text-[#ffffff] focus:ring-[#061528] hover:bg-[#041527]',
    secondary: 'bg-[#213B52] text-[#ffffff] focus:ring-[#213B52] hover:bg-[#1C3144]',
    outline: 'border border-[#061528] bg-[#ffffff] text-[#061528] focus:ring-[#061528] hover:bg-[#F4F8FB]',
    ghost: 'text-[#061528] hover:bg-[#F4F8FB] focus:ring-[#061528]',
    success: 'bg-[#10B981] text-[#ffffff] focus:ring-[#10B981] hover:bg-[#0E9A6E]',
    danger: 'bg-[#EF4444] text-[#ffffff] focus:ring-[#EF4444] hover:bg-[#DC2626]',
  };

  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-base',
    lg: 'h-12 px-6 text-lg',
  };

  const buttonProps = {
    className: cn(base, variants[variant], sizes[size], className),
    disabled,
    ...props,
  };

  if (asChild) {
    const child = React.Children.only(children) as React.ReactElement<{ className?: string }>;
    return React.cloneElement(child, {
      className: cn(buttonProps.className, child.props.className),
      ...(disabled ? { disabled: true } : {}),
    });
  }

  return <button {...buttonProps}>{children}</button>;
}

