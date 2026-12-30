import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(function FormInput(
  { label, error, hint, leftIcon, rightElement, id, className = '', required, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-primary dark:text-gray-200 mb-1.5"
        >
          {label}
          {required && <span className="text-error ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          className={`w-full h-10 rounded-lg border bg-card dark:bg-gray-900 text-sm text-primary dark:text-gray-100 placeholder:text-muted outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            leftIcon ? 'pl-9' : 'px-3'
          } ${rightElement ? 'pr-10' : 'pr-3'} ${
            error
              ? 'border-error focus:border-error'
              : 'border-border dark:border-gray-700 focus:border-brand-500 dark:focus:border-brand-400'
          } ${className}`}
          {...props}
        />
        {rightElement && (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
            {rightElement}
          </span>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-error dark:text-error-100">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-muted dark:text-gray-400">{hint}</p>}
    </div>
  );
});
