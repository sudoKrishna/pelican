import type { ButtonHTMLAttributes, ReactNode } from "react";

type PillVariant = "primary" | "secondary" | "success" | "ghost";

type PillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: PillVariant;
};

const variantClass: Record<PillVariant, string> = {
  primary: "pelican-pill pelican-pill-primary",
  secondary: "pelican-pill pelican-pill-secondary",
  success: "pelican-pill pelican-pill-success",
  ghost: "pelican-pill pelican-pill-ghost",
};

export function PillButton({
  children,
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: PillButtonProps) {
  return (
    <button
      type={type}
      className={`${variantClass[variant]} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}
