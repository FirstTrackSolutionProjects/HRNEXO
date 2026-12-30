import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  label: string;
  value: string;
  disabled?: boolean;
}

export interface FormSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options?: SelectOption[];
  placeholder?: string;
}

export const FormSelect = forwardRef<HTMLSelectElement, FormSelectProps>(function FormSelect(
  { label, error, hint, options, placeholder, id, className = '', required, children, ...props },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-primary dark:text-gray-200 mb-1.5"
        >
          {label}
          {required && <span className="text-error ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          className={`w-full h-10 appearance-none rounded-lg border bg-card dark:bg-gray-900 pl-3 pr-9 text-sm text-primary dark:text-gray-100 outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            error
              ? 'border-error focus:border-error'
              : 'border-border dark:border-gray-700 focus:border-brand-500 dark:focus:border-brand-400'
          } ${className}`}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
        />
      </div>
      {error && <p className="mt-1 text-xs text-error dark:text-error-100">{error}</p>}
      {!error && hint && <p className="mt-1 text-xs text-muted dark:text-gray-400">{hint}</p>}
    </div>
  );
});
