import type { InputHTMLAttributes, ReactNode } from "react";

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  id: string;
  label: ReactNode;
  error?: string;
};

// Checkbox with its label on the right (prototype label.chk). The whole label
// is clickable; the error is read by screen readers with the checkbox.
export function Checkbox({ id, label, error, className = "", ...props }: CheckboxProps) {
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-2.5 text-[15px] text-ink">
        <input
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          className="mt-[3px] size-[18px] flex-none accent-brand-600"
          {...props}
        />
        <span>{label}</span>
      </label>
      {error && (
        <p id={errorId} className="mt-1 ml-7 text-sm text-accent-red">
          {error}
        </p>
      )}
    </div>
  );
}
