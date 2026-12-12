import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { clsx } from "@/lib/clsx";

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

const variants: Record<Variant, string> = {
  primary:
    "bg-ink text-surface hover:bg-rose active:bg-[#b57c90] shadow-soft",
  secondary:
    "bg-surface text-ink border border-line hover:border-[#d8d1d5] hover:bg-white shadow-soft",
  ghost: "bg-transparent text-muted hover:text-ink",
};

const sizes: Record<Size, string> = {
  sm: "h-[42px] px-5 text-[13px] gap-2.5",
  md: "h-[42px] px-5 text-[13px] gap-2.5",
};

type ButtonProps = {
  variant?: Variant;
  size?: Size;
  href?: string;
  to?: string;
  arrow?: boolean;
  children: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

export const Button = forwardRef<HTMLElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    href,
    to,
    arrow = false,
    children,
    className,
    ...rest
  },
  ref,
) {
  const classes = clsx(
    "inline-flex items-center justify-center rounded-btn font-sans font-medium",
    "transition-colors duration-300 ease-[cubic-bezier(.22,1,.36,1)]",
    "disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );

  const inner = (
    <>
      <span>{children}</span>
      {arrow && <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} ref={ref as never}>
        {inner}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} ref={ref as never}>
        {inner}
      </a>
    );
  }
  return (
    <button className={classes} ref={ref as never} {...rest}>
      {inner}
    </button>
  );
});

/* ------------------------------------------------------------------ */
/* Eyebrow — the small caps label with the rose accent dash            */
/* ------------------------------------------------------------------ */

export function Eyebrow({
  children,
  className,
  dash = true,
  align = "left",
}: {
  children: ReactNode;
  className?: string;
  dash?: boolean;
  align?: "left" | "center";
}) {
  return (
    <div
      className={clsx(
        "flex items-center gap-2",
        align === "center" && "justify-center",
        className,
      )}
    >
      {dash && <span className="h-px w-4 bg-rose" aria-hidden="true" />}
      <p className="type-eyebrow uppercase tracking-[0.08em]">{children}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section heading block                                               */
/* ------------------------------------------------------------------ */

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col gap-4",
        align === "center" ? "items-center text-center" : "items-start",
        className,
      )}
    >
      {eyebrow && (
        <p className="type-eyebrow uppercase tracking-[0.08em] text-lilac">
          {eyebrow}
        </p>
      )}
      <h2 className="type-h2 max-w-[760px] text-balance">{title}</h2>
      {description && (
        <p className={clsx("type-body max-w-[560px]", align === "center" && "mx-auto")}>
          {description}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={clsx(
        "rounded-card border border-line bg-surface",
        padded && "p-5",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      className={clsx("inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-sage", className)}
      aria-hidden="true"
    />
  );
}

export function Chip({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "rose" | "sage" | "lilac" | "tan";
  className?: string;
}) {
  const tones = {
    neutral: "bg-canvas text-muted border-line",
    rose: "bg-blush text-[#a5677c] border-[#edd9e1]",
    sage: "bg-[#eef3ef] text-[#5c7d69] border-[#dbe7df]",
    lilac: "bg-[#f4eef5] text-[#8b6d90] border-[#e6dbe8]",
    tan: "bg-[#f8f1e6] text-[#a37f4d] border-[#efe1c9]",
  };
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-chip border px-2 py-[3px] font-sans text-[11px] font-medium leading-[1.4]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
