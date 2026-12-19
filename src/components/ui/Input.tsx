import React from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id, ...props }, ref) => {
    const inputId = id || props.name;

    return (
      <div className="flex flex-col gap-1 w-full text-left">
        {label && (
          <label htmlFor={inputId} className="text-xs font-semibold text-brand-textPrimary">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          className={cn(
            'h-10 px-3 py-2 bg-white text-sm text-brand-textPrimary border border-brand-border rounded-card outline-none transition-all placeholder:text-slate-400',
            'focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20',
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '',
            className
          )}
          {...props}
        />
        {error && <span className="text-xs text-rose-600 font-medium">{error}</span>}
        {!error && helperText && <span className="text-xs text-brand-textMuted">{helperText}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const selectId = id || props.name;

    return (
      <div className="flex flex-col gap-1 w-full text-left">
        {label && (
          <label htmlFor={selectId} className="text-xs font-semibold text-brand-textPrimary">
            {label}
          </label>
        )}
        <select
          id={selectId}
          ref={ref}
          className={cn(
            'h-10 px-3 bg-white text-sm text-brand-textPrimary border border-brand-border rounded-card outline-none transition-all',
            'focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20',
            error ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : '',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <span className="text-xs text-rose-600 font-medium">{error}</span>}
      </div>
    );
  }
);

Select.displayName = 'Select';
