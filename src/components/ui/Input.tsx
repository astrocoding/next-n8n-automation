import React, { useId } from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({
  label,
  error,
  helperText,
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[var(--color-ink)]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={
          error ? errorId : helperText ? helperId : undefined
        }
        className={`w-full rounded-md border px-3.5 py-2 text-sm text-[var(--color-ink)] bg-white transition-colors placeholder:text-[var(--color-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)] ${
          error
            ? "border-[var(--color-danger)] focus:ring-[var(--color-danger)]"
            : "border-[var(--color-border)] hover:border-[var(--color-muted)]"
        } ${className}`}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-xs text-[var(--color-danger)] font-medium">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p id={helperId} className="text-xs text-[var(--color-muted)]">
          {helperText}
        </p>
      )}
    </div>
  );
}
