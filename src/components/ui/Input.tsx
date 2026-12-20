import React, { useState } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id, type, value, onChange, onFocus, onBlur, ...props }, ref) => {
    const inputId = id || props.name;
    const isNumber = type === 'number';
    const [isFocused, setIsFocused] = useState(false);
    const [draftValue, setDraftValue] = useState<string>('');

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      if (isNumber) {
        setIsFocused(true);
        setDraftValue(value === undefined || value === null ? '' : String(value));
      }
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (isNumber) {
        setIsFocused(false);
      }
      onBlur?.(e);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isNumber) {
        let next = e.target.value;
        // Strip leading zero when user types a digit directly after 0 (e.g. "05" -> "5"), keeping "0.5" intact
        if (/^0\d+/.test(next)) {
          next = next.replace(/^0+(?=\d)/, '');
          e.target.value = next;
        }
        setDraftValue(next);
      }
      onChange?.(e);
    };

    const controlledValue =
      isNumber && value !== undefined
        ? isFocused
          ? draftValue
          : value
        : value;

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
          type={type}
          value={controlledValue}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleChange}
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
