import { useState } from "react";
import { FileCode2, Layers } from "lucide-react";
import { clsx } from "@/lib/clsx";

export type GraphNode = {
  id: string;
  label: string;
  x: number; // 0-100
  y: number; // 0-100
  kind?: "component" | "hook" | "route" | "controller" | "entry";
};

export type GraphEdge = { from: string; to: string };

export const demoNodes: GraphNode[] = [
  { id: "app", label: "App.tsx", x: 50, y: 16, kind: "entry" },
  { id: "patientList", label: "PatientList.tsx", x: 25, y: 50, kind: "component" },
  { id: "api", label: "routes/api.js", x: 75, y: 50, kind: "route" },
  { id: "usePatients", label: "usePatients.ts", x: 25, y: 84, kind: "hook" },
  { id: "controller", label: "patientController", x: 75, y: 84, kind: "controller" },
];

export const demoEdges: GraphEdge[] = [
  { from: "app", to: "patientList" },
  { from: "app", to: "api" },
  { from: "patientList", to: "usePatients" },
  { from: "patientList", to: "controller" },
  { from: "api", to: "controller" },
];

/** Vertical S-curve between bottom of source and top of target in 0-100 viewBox. */
function edgePath(a: GraphNode, b: GraphNode) {
  const startY = a.y + 5;
  const endY = b.y - 5;
  const dy = endY - startY;
  const c1x = a.x;
  const c1y = startY + dy * 0.55;
  const c2x = b.x;
  const c2y = endY - dy * 0.55;
  return `M ${a.x} ${startY} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${endY}`;
}

export function ArchitectureGraph({
  nodes = demoNodes,
  edges = demoEdges,
  selectedId,
  onSelect,
  className,
  showStatus = true,
  compact = false,
  highlightEdgeFrom = "app",
}: {
  nodes?: GraphNode[];
  edges?: GraphEdge[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  className?: string;
  animate?: boolean;
  showStatus?: boolean;
  compact?: boolean;
  highlightEdgeFrom?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const active = selectedId ?? null;

  return (
    <div className={clsx("relative flex h-full w-full flex-col bg-surface", className)}>
      <div className="relative min-h-0 flex-1 bg-canvas">
        {/* dotted field */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.7]"
          style={{
            backgroundImage: "radial-gradient(#e6dfe3 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
        />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {edges.map((e) => {
            const a = byId.get(e.from);
            const b = byId.get(e.to);
            if (!a || !b) return null;
            const d = edgePath(a, b);
            const isPrimary =
              active !== null &&
              ((e.from === highlightEdgeFrom && e.to === active) ||
                (!highlightEdgeFrom && (e.from === active || e.to === active)));
            return (
              <path
                key={`${e.from}-${e.to}`}
                d={d}
                fill="none"
                stroke={isPrimary ? "#c78fa3" : "#ddd4da"}
                strokeWidth={isPrimary ? 2.1 : 1.15}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {nodes.map((n) => {
          const isActive = active === n.id;
          const isHover = hover === n.id;
          const Icon = n.kind === "controller" ? Layers : FileCode2;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelect?.(n.id)}
              onMouseEnter={() => setHover(n.id)}
              onMouseLeave={() => setHover(null)}
              className={clsx(
                "absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-[8px] border bg-surface text-left transition-all duration-300",
                compact
                  ? "px-2 py-1"
                  : "min-w-[104px] px-3 py-2.5 nav:min-w-[126px] nav:px-3.5 nav:py-3",
                isActive
                  ? "z-10 border-rose shadow-[0_6px_18px_-6px_rgba(199,143,163,0.38)]"
                  : "border-line shadow-soft",
                isHover && !isActive && "z-10 border-rose/60",
              )}
              style={{ left: `${n.x}%`, top: `${n.y}%` }}
            >
              <Icon
                size={compact ? 9 : 11}
                strokeWidth={1.6}
                className={clsx(
                  "shrink-0",
                  isActive ? "text-rose" : "text-lilac",
                )}
              />
              <span
                className={clsx(
                  "whitespace-nowrap font-mono tracking-[-0.02em] text-ink",
                  compact ? "text-[7.5px]" : "text-[8px]",
                )}
              >
                {n.label}
              </span>
            </button>
          );
        })}
      </div>

      {showStatus && (
        <div className="flex shrink-0 items-center justify-between border-t border-line bg-surface px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-sage" aria-hidden="true" />
            <span className="font-sans text-[10px] text-muted">
              {nodes.length} modules · {edges.length} connections
            </span>
          </div>
          <span className="font-sans text-[10px] font-medium text-ink">
            100%
          </span>
        </div>
      )}
    </div>
  );
}
