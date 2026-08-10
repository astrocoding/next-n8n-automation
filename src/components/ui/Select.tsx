import React, { useId } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
}

export function Select({
  label,
  options,
  error,
  id,
  className = "",
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-sm font-medium text-[var(--color-ink)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-md border bg-white px-3.5 py-2 text-sm text-[var(--color-ink)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] ${
          error
            ? "border-[var(--color-danger)] focus:ring-[var(--color-danger)]"
            : "border-[var(--color-border)] hover:border-[var(--color-muted)]"
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p className="text-xs text-[var(--color-danger)] font-medium">{error}</p>
      )}
    </div>
  );
}
