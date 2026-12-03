import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "gold" | "white" | "outline-white";
type Size = "md" | "sm";

// Styles shared by every button (same behaviour as the prototype .btn class).
const base =
  "inline-flex items-center justify-center gap-2 font-semibold cursor-pointer " +
  "transition-[background-color,border-color,transform] duration-150 active:translate-y-px " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 " +
  "disabled:cursor-not-allowed disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-brand-600 text-white hover:bg-brand-900",
  secondary:
    "bg-white text-brand-900 border border-line-strong hover:bg-brand-50 hover:border-brand-600",
  danger: "bg-accent-red text-white hover:bg-accent-red-dark",
  // Gold needs dark text: white on gold fails the contrast check (1.7:1).
  gold: "bg-accent-gold text-ink hover:brightness-95",
  // The two variants below are meant for dark green backgrounds (hero, footer).
  white: "bg-white text-brand-900 hover:bg-brand-100",
  "outline-white": "bg-transparent text-white border border-white/55 hover:bg-white/10",
};

const sizes: Record<Size, string> = {
  md: "px-5 py-2.5 text-[15px] rounded-card",
  sm: "px-3 py-1.5 text-sm rounded-field",
};

type ButtonStyleOptions = {
  variant?: Variant;
  size?: Size;
  className?: string;
};

// Returns the classes of a button. Also used to style links as buttons:
// <Link href="/join" className={buttonClasses({ variant: "gold" })}>...</Link>
export function buttonClasses({
  variant = "primary",
  size = "md",
  className = "",
}: ButtonStyleOptions = {}) {
  return [base, variants[variant], sizes[size], className].join(" ");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, className })} {...props} />;
}
