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
    primary: 'bg-navy text-white focus:ring-navy hover:bg-navy-dark',
    secondary: 'bg-secondary text-white focus:ring-secondary hover:bg-secondary/90',
    outline: 'border border-navy bg-white text-navy focus:ring-navy hover:bg-workspace',
    ghost: 'text-navy hover:bg-workspace focus:ring-navy',
    success: 'bg-success text-white focus:ring-success hover:bg-success/90',
    danger: 'bg-failure text-white focus:ring-failure hover:bg-failure/90',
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

