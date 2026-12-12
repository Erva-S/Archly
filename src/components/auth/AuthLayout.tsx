import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArchlyMark, Heart, Sparkle } from "@/components/Doodles";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="px-6 py-5 nav:px-10">
        <Link to="/" className="inline-flex items-center gap-1.5">
          <ArchlyMark className="h-[18px] w-[17px] text-rose" />
          <span className="font-display text-[18px] font-semibold tracking-[-0.04em] text-ink">
            archly
          </span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 pb-16 pt-6">
        <div className="w-full max-w-[400px]">
          <div className="mb-6 flex flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkle className="h-3.5 w-3.5 text-rose" />
              <Heart className="h-3.5 w-3.5 text-lilac" />
            </div>
            <h1 className="type-h2 !text-[30px]">{title}</h1>
            <p className="type-body !text-[14px]">{subtitle}</p>
          </div>

          <div className="rounded-card border border-line bg-surface p-5 shadow-soft">
            {children}
          </div>

          <div className="mt-4 text-center">{footer}</div>
        </div>
      </main>

      <footer className="px-6 py-6 text-center">
        <p className="type-eyebrow text-muted">Made for curious developers.</p>
      </footer>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-sans text-[12px] font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="type-eyebrow">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "h-10 w-full rounded-btn border border-line bg-canvas px-3 font-sans text-[13.5px] text-ink placeholder:text-[#b3aab6] transition-colors focus:border-rose focus:bg-surface focus:outline-none";
