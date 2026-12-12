import type { ReactNode } from "react";
import {
  ChevronDown,
  FileCode2,
  Folder,
  GitBranch,
} from "lucide-react";
import { clsx } from "@/lib/clsx";

/* ------------------------------------------------------------------ */
/* File tree                                                           */
/* ------------------------------------------------------------------ */

export type TreeItem = {
  name: string;
  kind: "folder" | "file";
  depth: number;
  open?: boolean;
  active?: boolean;
};

export const demoTree: TreeItem[] = [
  { name: "src", kind: "folder", depth: 0, open: true },
  { name: "components", kind: "folder", depth: 1, open: true },
  { name: "Dashboard.tsx", kind: "file", depth: 2 },
  { name: "PatientList.tsx", kind: "file", depth: 2, active: true },
  { name: "hooks", kind: "folder", depth: 1, open: true },
  { name: "usePatients.ts", kind: "file", depth: 2 },
  { name: "server", kind: "folder", depth: 0, open: true },
  { name: "routes", kind: "folder", depth: 1, open: true },
  { name: "api.js", kind: "file", depth: 2 },
  { name: "controllers", kind: "folder", depth: 1, open: true },
  { name: "patientController.js", kind: "file", depth: 2 },
  { name: "package.json", kind: "file", depth: 0 },
];

export function FileTree({
  items = demoTree,
  activeFile,
  onSelectFile,
  className,
}: {
  items?: TreeItem[];
  activeFile?: string;
  onSelectFile?: (name: string) => void;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-[2px]", className)}>
      {items.map((item) => {
        const isActive = activeFile ? item.name === activeFile : item.active;
        const RowTag = item.kind === "file" && onSelectFile ? "button" : "div";
        return (
          <RowTag
            key={`${item.depth}-${item.name}`}
            {...(RowTag === "button"
              ? { type: "button" as const, onClick: () => onSelectFile?.(item.name) }
              : {})}
            className={clsx(
              "flex w-full items-center gap-1.5 rounded-[5px] py-[4px] pr-2 text-left font-mono text-[9px] leading-[1.6] transition-colors",
              isActive
                ? "bg-blush font-medium text-ink"
                : "text-muted hover:bg-canvas",
            )}
            style={{ paddingLeft: 6 + item.depth * 10 }}
          >
            {item.kind === "folder" ? (
              <>
                <ChevronDown
                  size={9}
                  strokeWidth={1.8}
                  className={clsx("shrink-0 text-lilac", !item.open && "-rotate-90")}
                />
                <Folder size={11} strokeWidth={1.6} className="shrink-0 text-lilac" />
              </>
            ) : (
              <>
                <span className="w-[9px] shrink-0" />
                <FileCode2
                  size={11}
                  strokeWidth={1.6}
                  className={clsx(
                    "shrink-0",
                    isActive ? "text-rose" : "text-lilac/80",
                  )}
                />
              </>
            )}
            <span className="truncate">{item.name}</span>
          </RowTag>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Repository window                                                   */
/* ------------------------------------------------------------------ */

export function RepoWindow({
  repo = "ShreeduttaClinic",
  branch = "main",
  tabs = ["Architecture", "Dependencies"],
  activeTab = "Architecture",
  onTabChange,
  activeFile,
  onSelectFile,
  children,
  footer,
  className,
  bodyClassName,
  sidebarClassName = "hidden nav:flex w-[144px]",
  rightPanel,
}: {
  repo?: string;
  branch?: string;
  tabs?: string[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  activeFile?: string;
  onSelectFile?: (name: string) => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  sidebarClassName?: string;
  rightPanel?: ReactNode;
}) {
  return (
    <div
      className={clsx(
        "flex flex-col overflow-hidden rounded-[12px] border border-line bg-surface shadow-float",
        className,
      )}
    >
      {/* toolbar */}
      <div className="flex items-center gap-2.5 border-b border-line bg-surface px-4 py-2.5">
        <div className="flex items-center gap-[5px]">
          <span className="h-[6px] w-[6px] rounded-full bg-rose" />
          <span className="h-[6px] w-[6px] rounded-full bg-line" />
          <span className="h-[6px] w-[6px] rounded-full bg-line" />
        </div>
        <div className="ml-1 flex min-w-0 items-center gap-1.5">
          <GitBranch size={11} strokeWidth={1.6} className="shrink-0 text-lilac" />
          <span className="truncate font-mono text-[9px] text-ink">
            {repo}
          </span>
        </div>
        <span className="ml-auto shrink-0 rounded-[5px] border border-line bg-blush/50 px-2 py-[2px] font-sans text-[10px] text-muted">
          {branch}
        </span>
      </div>

      {/* body: explorer + workspace (+ optional right intelligence panel) */}
      <div
        className={clsx(
          "flex min-h-0 flex-1",
          Boolean(rightPanel) && "flex-col desk:flex-row",
          bodyClassName,
        )}
      >
        <div className="flex min-h-0 min-w-0 flex-1">
          <aside
            className={clsx(
              "shrink-0 flex-col gap-2 border-r border-line bg-surface p-3",
              sidebarClassName,
            )}
          >
            <span className="px-1 font-sans text-[10px] uppercase tracking-[0.06em] text-muted">
              Explorer
            </span>
            <FileTree activeFile={activeFile} onSelectFile={onSelectFile} />
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-4 border-b border-line px-4 py-2.5">
              {tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTabChange?.(t)}
                  className={clsx(
                    "font-sans text-[11px] transition-colors",
                    t === activeTab
                      ? "font-medium text-ink"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {t}
                </button>
              ))}
              <svg
                viewBox="0 0 12 12"
                className="h-3 w-3 shrink-0 text-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                aria-hidden="true"
              >
                <path d="M1.5 4V2.5C1.5 1.95 1.95 1.5 2.5 1.5H4M8 1.5H9.5C10.05 1.5 10.5 1.95 10.5 2.5V4M10.5 8V9.5C10.5 10.05 10.05 10.5 9.5 10.5H8M4 10.5H2.5C1.95 10.5 1.5 10.05 1.5 9.5V8" />
              </svg>
            </div>
            <div className="relative min-h-0 flex-1">{children}</div>
            {footer}
          </div>
        </div>

        {rightPanel}
      </div>
    </div>
  );
}
