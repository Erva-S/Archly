import type { ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { clsx } from "@/lib/clsx";

export function FullPageSpinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas">
      <Loader2 size={20} className="animate-spin text-rose" />
      <p className="type-eyebrow text-muted">{label}</p>
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-muted">
      <Loader2 size={14} className="animate-spin text-rose" />
      <span className="type-body !text-[13px]">{label}</span>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col items-start gap-3 rounded-card border border-[#f0d9df] bg-blush/50 p-5",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <AlertCircle size={15} className="text-[#b06d80]" />
        <p className="font-display text-[15px] font-semibold text-ink">{title}</p>
      </div>
      <p className="type-body !text-[13px] text-[#6d5f68]">{message}</p>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center",
        className,
      )}
    >
      {icon && <div className="text-[#c3bbc6]">{icon}</div>}
      <p className="font-display text-[16px] font-semibold text-ink">{title}</p>
      <p className="type-body max-w-[380px] !text-[13px]">{message}</p>
      {action}
    </div>
  );
}

/** Shown when an integration is not configured — never fakes a result. */
export function SetupNotice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-card border border-[#efe1c9] bg-[#fbf7ef] p-5">
      <p className="font-display text-[14px] font-semibold text-[#7a5f34]">
        {title}
      </p>
      <div className="type-body mt-1.5 !text-[13px] text-[#7a6a4e]">{children}</div>
    </div>
  );
}
