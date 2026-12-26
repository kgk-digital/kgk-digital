import type { InputHTMLAttributes } from "react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  hint?: string;
  error?: string;
};

// Exported so that select and textarea can share the same look later.
export const inputClasses =
  "w-full rounded-field border border-line-strong bg-white px-3 py-2.5 text-ink outline-none " +
  "transition-[border-color,box-shadow] duration-150 " +
  "focus:border-brand-600 focus:ring-3 focus:ring-brand-600/15 " +
  "aria-invalid:border-accent-red disabled:cursor-not-allowed disabled:bg-brand-50";

// A native select is lower than a text field: same height as Field (46 px).
export const selectClasses = `${inputClasses} h-11.5`;

export function Field({ id, label, hint, error, className = "", ...props }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  // Screen readers read the hint and the error when the input gets the focus.
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13.5px] font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={inputClasses}
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-[13.5px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-accent-red">
          {error}
        </p>
      )}
    </div>
  );
}
