import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  FileCode2,
  Loader2,
  Maximize,
  Minus,
  Plus,
  Search,
  X,
} from "lucide-react";
import { api, ApiError, type RepoGraph } from "@/lib/api";
import { useRepo } from "./RepoLayout";
import { ErrorState } from "@/components/app/States";
import { Chip } from "@/components/ui";
import { layoutGraph, type PlacedGraph } from "@/lib/graphLayout";
import { clsx } from "@/lib/clsx";

type View = { x: number; y: number; w: number; h: number };

export default function Explorer() {
  const { repo } = useRepo();
  const [raw, setRaw] = useState<RepoGraph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View | null>(null);
  const [code, setCode] = useState<{ path: string; content: string } | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [tab, setTab] = useState<"details" | "code">("details");
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (repo.status !== "ready") return;
    let alive = true;
    api
      .graph(repo.id)
      .then((g) => alive && setRaw(g))
      .catch((err) =>
        alive
          ? setError(err instanceof ApiError ? err.message : "Could not load the graph.")
          : undefined,
      );
    return () => {
      alive = false;
    };
  }, [repo.id, repo.status]);

  const layout: PlacedGraph | null = useMemo(() => (raw ? layoutGraph(raw) : null), [raw]);

  const fit = useCallback(() => {
    if (!layout) return;
    const pad = 40;
    setView({
      x: -pad,
      y: -pad,
      w: layout.width + pad * 2,
      h: layout.height + pad * 2,
    });
  }, [layout]);

  useEffect(() => {
    fit();
  }, [fit]);

  const matches = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.trim().toLowerCase();
    return new Set(
      (layout?.nodes ?? [])
        .filter((n) => n.path.toLowerCase().includes(q))
        .map((n) => n.path),
    );
  }, [query, layout]);

  const edges = useMemo(() => {
    if (!layout || !raw) return [];
    return raw.edges
      .map((e) => {
        const a = layout.byPath.get(e.from);
        const b = layout.byPath.get(e.to);
        return a && b ? { ...e, a, b } : null;
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);
  }, [layout, raw]);

  const inbound = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of raw?.edges ?? []) {
      if (!map.has(e.to)) map.set(e.to, []);
      map.get(e.to)!.push(e.from);
    }
    return map;
  }, [raw]);

  const outbound = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of raw?.edges ?? []) {
      if (!map.has(e.from)) map.set(e.from, []);
      map.get(e.from)!.push(e.to);
    }
    return map;
  }, [raw]);

  async function loadCode(path: string) {
    setTab("code");
    if (code?.path === path) return;
    setCodeBusy(true);
    setCode(null);
    try {
      setCode(await api.fileContent(repo.id, path));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the file.");
    } finally {
      setCodeBusy(false);
    }
  }

  // Wheel must be a non-passive native listener, otherwise preventDefault is
  // ignored and the page scrolls while zooming.
  useEffect(() => {
    const el = svgRef.current;
    if (!el || !view) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      const nw = Math.min(Math.max(view.w * factor, 120), 4000);
      const nh = Math.min(Math.max(view.h * factor, 90), 3000);
      setView({
        x: view.x + (view.w - nw) * px,
        y: view.y + (view.h - nh) * py,
        w: nw,
        h: nh,
      });
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view]);

  function zoom(factor: number) {
    if (!view) return;
    const nw = view.w * factor;
    const nh = view.h * factor;
    setView({
      x: view.x + (view.w - nw) / 2,
      y: view.y + (view.h - nh) / 2,
      w: nw,
      h: nh,
    });
  }

  if (repo.status !== "ready") {
    return (
      <div className="flex items-center gap-2 rounded-card border border-line bg-surface px-4 py-3">
        <Loader2 size={14} className="animate-spin text-rose" />
        <p className="type-body !text-[13px]">
          The architecture map appears once indexing finishes.
        </p>
      </div>
    );
  }

  if (error) return <ErrorState message={error} />;

  if (!layout || !view) {
    return (
      <div className="flex items-center gap-2 py-8 text-muted">
        <Loader2 size={14} className="animate-spin text-rose" />
        <span className="type-body !text-[13px]">Building the map…</span>
      </div>
    );
  }

  const sel = selected ? layout.byPath.get(selected) : null;

  return (
    <div className="flex flex-col gap-3">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#b3aab6]"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files…"
            className="h-8 w-full rounded-btn border border-line bg-surface pl-8 pr-7 font-sans text-[12.5px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#b3aab6] hover:text-ink"
              aria-label="Clear search"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-btn border border-line bg-surface p-0.5">
          <button
            type="button"
            onClick={() => zoom(0.85)}
            className="flex h-7 w-7 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Zoom in"
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            onClick={() => zoom(1.18)}
            className="flex h-7 w-7 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Zoom out"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            onClick={fit}
            className="flex h-7 w-7 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Fit to view"
          >
            <Maximize size={12} />
          </button>
        </div>

        <span className="type-eyebrow hidden sm:block">
          {layout.nodes.length} nodes · {edges.length} resolved connections
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_310px]">
        {/* canvas */}
        <div className="relative h-[520px] overflow-hidden rounded-card border border-line bg-[#fdfcfb]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(#ece7ea 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />
          <svg
            ref={svgRef}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            className="relative h-full w-full cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
              (e.target as Element).setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current || !svgRef.current) return;
              const rect = svgRef.current.getBoundingClientRect();
              const dx = ((e.clientX - drag.current.x) / rect.width) * view.w;
              const dy = ((e.clientY - drag.current.y) / rect.height) * view.h;
              setView({ ...view, x: drag.current.vx - dx, y: drag.current.vy - dy });
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerLeave={() => {
              drag.current = null;
            }}
          >
            {edges.map((e, i) => {
              const active =
                selected !== null && (e.from === selected || e.to === selected);
              const dim =
                matches !== null && !matches.has(e.from) && !matches.has(e.to);
              return (
                <path
                  key={`${e.from}-${e.to}-${i}`}
                  d={`M ${e.a.x + e.a.w / 2} ${e.a.y} C ${e.a.x + e.a.w / 2} ${(e.a.y + e.b.y) / 2}, ${e.b.x + e.b.w / 2} ${(e.a.y + e.b.y) / 2}, ${e.b.x + e.b.w / 2} ${e.b.y}`}
                  fill="none"
                  stroke={active ? "#c78fa3" : "#ddd5da"}
                  strokeWidth={active ? 1.4 : 1}
                  strokeDasharray="4 3"
                  opacity={dim ? 0.18 : 1}
                />
              );
            })}

            {layout.nodes.map((n) => {
              const isSel = n.path === selected;
              const dim = matches !== null && !matches.has(n.path);
              return (
                <g
                  key={n.path}
                  transform={`translate(${n.x}, ${n.y - n.h / 2})`}
                  onClick={() => {
                    setSelected(n.path);
                    setTab("details");
                    setCode(null);
                  }}
                  className="cursor-pointer"
                  opacity={dim ? 0.22 : 1}
                >
                  <rect
                    width={n.w}
                    height={n.h}
                    rx={6}
                    fill={isSel ? "#f6edf1" : "#ffffff"}
                    stroke={isSel ? "#c78fa3" : "#eae5e7"}
                    strokeWidth={isSel ? 1.4 : 1}
                  />
                  <circle cx={9} cy={n.h / 2} r={2.2} fill={dotColor(n.language)} />
                  <text
                    x={16}
                    y={n.h / 2 + 3.4}
                    fontSize={9}
                    fill="#5f5462"
                    fontFamily="Inter, sans-serif"
                  >
                    {n.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {layout.nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="type-body !text-[13px]">
                No import relationships were found in this repository.
              </p>
            </div>
          )}
        </div>

        {/* details */}
        <aside className="flex h-[520px] flex-col overflow-hidden rounded-card border border-line bg-surface">
          {!sel ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
              <FileCode2 size={20} className="text-[#c3bbc6]" />
              <p className="font-display text-[14px] font-semibold text-ink">
                Pick a file
              </p>
              <p className="type-body !text-[12.5px]">
                Click any node to see its language, what it imports, and what
                depends on it.
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-line p-3">
                <p className="truncate font-mono text-[11.5px] font-medium text-ink">
                  {sel.path}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {sel.language && <Chip tone="rose">{sel.language}</Chip>}
                  <Chip>{sel.group === "." ? "root" : sel.group}</Chip>
                </div>
                <div className="mt-2.5 flex gap-1">
                  {(["details", "code"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTab(t);
                        if (t === "code") void loadCode(sel.path);
                      }}
                      className={clsx(
                        "rounded-chip px-2 py-1 font-sans text-[11px] capitalize transition-colors",
                        tab === t ? "bg-blush font-medium text-ink" : "text-muted hover:text-ink",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-auto mock-scroll p-3">
                {tab === "details" ? (
                  <div className="flex flex-col gap-4">
                    <RelationList
                      title="Imports"
                      items={outbound.get(sel.path) ?? []}
                      onPick={setSelected}
                      empty="This file imports nothing Archly could resolve."
                    />
                    <RelationList
                      title="Depended on by"
                      items={inbound.get(sel.path) ?? []}
                      onPick={setSelected}
                      empty="Nothing imports this file."
                    />
                    <div className="flex flex-col gap-1.5 border-t border-line pt-3">
                      <Link
                        to={`../impact?file=${encodeURIComponent(sel.path)}`}
                        className="flex items-center gap-1 font-sans text-[12px] font-medium text-ink underline underline-offset-2"
                      >
                        Trace the impact of changing this file
                        <ArrowUpRight size={11} />
                      </Link>
                      <Link
                        to={`../assistant?q=${encodeURIComponent(`Explain what ${sel.path} does`)}`}
                        className="flex items-center gap-1 font-sans text-[12px] text-muted underline underline-offset-2 hover:text-ink"
                      >
                        Ask Archly about this file
                        <ArrowUpRight size={11} />
                      </Link>
                    </div>
                  </div>
                ) : codeBusy ? (
                  <div className="flex items-center gap-2 text-muted">
                    <Loader2 size={12} className="animate-spin text-rose" />
                    <span className="type-eyebrow">Loading file…</span>
                  </div>
                ) : code ? (
                  <pre className="whitespace-pre-wrap break-words font-mono text-[10.5px] leading-[1.7] text-[#4b3f4e]">
                    {code.content.split("\n").slice(0, 400).map((line, i) => (
                      <div key={i} className="flex gap-2">
                        <span className="w-6 shrink-0 select-none text-right text-[#c3bbc6]">
                          {i + 1}
                        </span>
                        <span className="whitespace-pre-wrap">{line || " "}</span>
                      </div>
                    ))}
                  </pre>
                ) : (
                  <p className="type-body !text-[12.5px]">No preview available.</p>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      <p className="type-eyebrow">
        Connections are extracted statically from import statements. Unresolved
        imports are excluded rather than guessed.
      </p>
    </div>
  );
}

function RelationList({
  title,
  items,
  onPick,
  empty,
}: {
  title: string;
  items: string[];
  onPick: (path: string) => void;
  empty: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="font-sans text-[11px] font-medium text-ink">
        {title}
        <span className="ml-1.5 font-mono text-[10px] text-muted">{items.length}</span>
      </p>
      {items.length === 0 ? (
        <p className="type-eyebrow !normal-case">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {items.slice(0, 40).map((p) => (
            <li key={p}>
              <button
                type="button"
                onClick={() => onPick(p)}
                className="flex w-full items-center gap-1.5 rounded-chip px-1 py-1 text-left transition-colors hover:bg-canvas"
              >
                <FileCode2 size={10} className="shrink-0 text-[#b3aab6]" />
                <span className="truncate font-mono text-[10.5px] text-[#5f5462]">{p}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function dotColor(language: string | null) {
  switch (language) {
    case "TypeScript":
    case "TSX":
      return "#c78fa3";
    case "JavaScript":
    case "JSX":
      return "#c69b63";
    case "Python":
      return "#789b86";
    case "CSS":
      return "#a98bae";
    default:
      return "#c3bbc6";
  }
}
