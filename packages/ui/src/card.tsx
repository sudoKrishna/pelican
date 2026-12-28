import type { CSSProperties, ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  className?: string;
  radius?: number;
  style?: CSSProperties;
};

export function Card({
  children,
  className = "",
  radius = 20,
  style,
}: CardProps) {
  return (
    <div
      className={`pelican-card ${className}`.trim()}
      style={{
        background: "var(--pelican-card)",
        borderRadius: radius,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
