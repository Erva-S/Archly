import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  FileCode2,
  GitFork,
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
import { layoutGraph, type PlacedGraph, type PlacedNode } from "@/lib/graphLayout";
import { clsx } from "@/lib/clsx";

type View = { x: number; y: number; w: number; h: number };

const CANVAS_HEIGHT = 620;

function edgePath(a: PlacedNode, b: PlacedNode): string {
  const sameCol = Math.abs(a.x - b.x) < 10;
  if (sameCol) {
    // Route along the right gutter of the column so text inside nodes stays unobstructed.
    const ax = a.x + a.w;
    const bx = b.x + b.w;
    const gutter = Math.max(ax, bx) + Math.min(80, Math.max(32, Math.abs(b.y - a.y) * 0.25));
    return `M ${ax} ${a.y} C ${gutter} ${a.y}, ${gutter} ${b.y}, ${bx} ${b.y}`;
  }
  if (a.x < b.x) {
    const startX = a.x + a.w;
    const endX = b.x;
    const dx = Math.max(40, (endX - startX) * 0.5);
    return `M ${startX} ${a.y} C ${startX + dx} ${a.y}, ${endX - dx} ${b.y}, ${endX} ${b.y}`;
  }
  const startX = a.x;
  const endX = b.x + b.w;
  const dx = Math.max(40, (startX - endX) * 0.5);
  return `M ${startX} ${a.y} C ${startX - dx} ${a.y}, ${endX + dx} ${b.y}, ${endX} ${b.y}`;
}

export default function Explorer() {
  const { repo } = useRepo();
  const [raw, setRaw] = useState<RepoGraph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [connectedOnly, setConnectedOnly] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [code, setCode] = useState<{ path: string; content: string } | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [tab, setTab] = useState<"details" | "code">("details");
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (repo.status !== "ready") return;
    let alive = true;
    api
      .graph(repo.id)
      .then((g) => {
        if (!alive) return;
        setRaw(g);
        // For large repos with resolved edges, start focused on connected modules
        // so the diagram opens crisp and uncluttered instead of showing dozens of orphan configs.
        if (g.nodes.length > 36 && g.edges.length > 0) {
          setConnectedOnly(true);
        }
      })
      .catch((err) =>
        alive
          ? setError(err instanceof ApiError ? err.message : "Could not load the graph.")
          : undefined,
      );
    return () => {
      alive = false;
    };
  }, [repo.id, repo.status]);

  const filteredGraph = useMemo<RepoGraph | null>(() => {
    if (!raw) return null;
    if (!connectedOnly || raw.edges.length === 0) return raw;
    const connected = new Set<string>();
    for (const e of raw.edges) {
      connected.add(e.from);
      connected.add(e.to);
    }
    return {
      nodes: raw.nodes.filter((n) => connected.has(n.path)),
      edges: raw.edges,
    };
  }, [raw, connectedOnly]);

  const layout: PlacedGraph | null = useMemo(
    () => (filteredGraph ? layoutGraph(filteredGraph) : null),
    [filteredGraph],
  );

  const resetReadableView = useCallback(() => {
    if (!layout) return;
    const pad = 28;
    // Keep text crisp (>= ~10.5px on screen) by capping initial viewport width.
    if (layout.width <= 1120 && layout.height <= 820) {
      setView({
        x: -pad,
        y: -pad,
        w: layout.width + pad * 2,
        h: layout.height + pad * 2,
      });
    } else {
      const w = Math.min(layout.width + pad * 2, 1020);
      const h = w * (CANVAS_HEIGHT / 880);
      setView({ x: 0, y: 0, w, h });
    }
  }, [layout]);

  const fitAll = useCallback(() => {
    if (!layout) return;
    const pad = 32;
    setView({
      x: -pad,
      y: -pad,
      w: layout.width + pad * 2,
      h: layout.height + pad * 2,
    });
  }, [layout]);

  useEffect(() => {
    resetReadableView();
  }, [resetReadableView]);

  const panToNode = useCallback(
    (path: string) => {
      if (!layout) return;
      const node = layout.byPath.get(path);
      if (!node) return;
      setView((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          x: node.x + node.w / 2 - prev.w / 2,
          y: node.y - prev.h / 2,
        };
      });
    },
    [layout],
  );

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
    if (!layout || !filteredGraph) return [];
    return filteredGraph.edges
      .map((e) => {
        const a = layout.byPath.get(e.from);
        const b = layout.byPath.get(e.to);
        return a && b ? { ...e, a, b } : null;
      })
      .filter((e): e is NonNullable<typeof e> => e !== null);
  }, [layout, filteredGraph]);

  const inbound = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of filteredGraph?.edges ?? []) {
      if (!map.has(e.to)) map.set(e.to, []);
      map.get(e.to)!.push(e.from);
    }
    return map;
  }, [filteredGraph]);

  const outbound = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const e of filteredGraph?.edges ?? []) {
      if (!map.has(e.from)) map.set(e.from, []);
      map.get(e.from)!.push(e.to);
    }
    return map;
  }, [filteredGraph]);

  const neighborSet = useMemo(() => {
    if (!selected) return null;
    const s = new Set<string>([selected]);
    for (const p of inbound.get(selected) ?? []) s.add(p);
    for (const p of outbound.get(selected) ?? []) s.add(p);
    return s;
  }, [selected, inbound, outbound]);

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
      const nw = Math.min(Math.max(view.w * factor, 240), 5000);
      const nh = Math.min(Math.max(view.h * factor, 180), 4000);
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
    const nw = Math.min(Math.max(view.w * factor, 240), 5000);
    const nh = Math.min(Math.max(view.h * factor, 180), 4000);
    setView({
      x: view.x + (view.w - nw) / 2,
      y: view.y + (view.h - nh) / 2,
      w: nw,
      h: nh,
    });
  }

  if (repo.status !== "ready") {
    return (
      <div className="flex items-center gap-2.5 rounded-card border border-line bg-surface px-5 py-4">
        <Loader2 size={16} className="animate-spin text-rose" />
        <p className="font-sans text-[15px] text-muted">
          The architecture map appears once indexing finishes.
        </p>
      </div>
    );
  }

  if (error) return <ErrorState message={error} />;

  if (!layout || !view) {
    return (
      <div className="flex items-center gap-2.5 py-8 text-muted">
        <Loader2 size={16} className="animate-spin text-rose" />
        <span className="font-sans text-[15px]">Building the architecture map…</span>
      </div>
    );
  }

  const sel = selected ? layout.byPath.get(selected) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b3aab6]"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files or folders…"
            className="h-10 w-full rounded-btn border border-line bg-surface pl-9 pr-8 font-sans text-[14.5px] text-ink placeholder:text-[#b3aab6] focus:border-rose focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#b3aab6] hover:text-ink"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {(raw?.edges.length ?? 0) > 0 && (
          <button
            type="button"
            onClick={() => {
              setConnectedOnly((v) => !v);
              setSelected(null);
            }}
            className={clsx(
              "inline-flex h-10 items-center gap-1.5 rounded-btn border px-3.5 font-sans text-[13.5px] font-medium transition-colors",
              connectedOnly
                ? "border-rose/60 bg-blush text-ink"
                : "border-line bg-surface text-muted hover:text-ink",
            )}
          >
            <GitFork size={14} className={connectedOnly ? "text-rose" : "text-muted"} />
            {connectedOnly
              ? `Connected (${layout.nodes.length}/${raw?.nodes.length ?? 0})`
              : `All files (${raw?.nodes.length ?? 0})`}
          </button>
        )}

        <div className="flex items-center gap-1 rounded-btn border border-line bg-surface p-0.5">
          <button
            type="button"
            onClick={() => zoom(0.82)}
            className="flex h-8 w-8 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Zoom in"
            title="Zoom in"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            onClick={() => zoom(1.22)}
            className="flex h-8 w-8 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Zoom out"
            title="Zoom out"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            onClick={fitAll}
            className="flex h-8 w-8 items-center justify-center rounded-chip text-muted hover:bg-canvas hover:text-ink"
            aria-label="Fit entire graph"
            title="Fit entire graph"
          >
            <Maximize size={14} />
          </button>
        </div>

        <span className="hidden font-sans text-[13px] text-muted sm:block">
          {layout.groups.length} modules · {layout.nodes.length} files · {edges.length} connections
        </span>
      </div>

      {/* quick folder jump strip when large */}
      {layout.groups.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="shrink-0 font-sans text-[12.5px] text-muted">Modules:</span>
          {layout.groups.slice(0, 12).map((g) => (
            <button
              key={g.name}
              type="button"
              onClick={() => {
                setView((prev) =>
                  prev
                    ? {
                        ...prev,
                        x: g.x - 32,
                        y: g.y - 24,
                      }
                    : prev,
                );
              }}
              className="shrink-0 rounded-chip border border-line bg-surface px-2.5 py-1 font-mono text-[12px] text-muted transition-colors hover:border-rose/50 hover:text-ink"
            >
              {g.name === "." ? "root" : g.name} ({g.count})
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_360px]">
        {/* canvas */}
        <div className="relative h-[620px] overflow-hidden rounded-card border border-line bg-[#fdfcfb]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(#e9e3e6 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          />
          <svg
            ref={svgRef}
            viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
            className="relative h-full w-full cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                vx: view.x,
                vy: view.y,
                moved: false,
              };
              (e.target as Element).setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current || !svgRef.current) return;
              const rawDx = e.clientX - drag.current.x;
              const rawDy = e.clientY - drag.current.y;
              if (Math.abs(rawDx) > 3 || Math.abs(rawDy) > 3) {
                drag.current.moved = true;
              }
              const rect = svgRef.current.getBoundingClientRect();
              const dx = (rawDx / rect.width) * view.w;
              const dy = (rawDy / rect.height) * view.h;
              setView({ ...view, x: drag.current.vx - dx, y: drag.current.vy - dy });
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerLeave={() => {
              drag.current = null;
            }}
          >
            <defs>
              <marker
                id="arrow-out"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#c78fa3" />
              </marker>
              <marker
                id="arrow-in"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#789b86" />
              </marker>
            </defs>

            {/* directory cluster containers */}
            {layout.groups.map((g) => (
              <g key={g.name}>
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx={12}
                  fill="#ffffff"
                  fillOpacity={0.9}
                  stroke="#eae5e7"
                  strokeWidth={1}
                />
                <path
                  d={`M ${g.x} ${g.y + 32} H ${g.x + g.w}`}
                  stroke="#f0ecef"
                  strokeWidth={1}
                />
                <text
                  x={g.x + 14}
                  y={g.y + 21}
                  fontSize={12.5}
                  fontWeight={600}
                  fill="#302735"
                  fontFamily="DM Sans, Inter, sans-serif"
                >
                  {g.name === "." ? "root" : g.name}
                </text>
                <text
                  x={g.x + g.w - 14}
                  y={g.y + 21}
                  fontSize={11.5}
                  textAnchor="end"
                  fill="#827985"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {g.count}
                </text>
              </g>
            ))}

            {/* dependency edges */}
            {edges.map((e, i) => {
              const isOutbound = selected !== null && e.from === selected;
              const isInbound = selected !== null && e.to === selected;
              const active = isOutbound || isInbound;
              const dimBySelect = selected !== null && !active;
              const dimBySearch =
                matches !== null && !matches.has(e.from) && !matches.has(e.to);

              return (
                <path
                  key={`${e.from}-${e.to}-${i}`}
                  d={edgePath(e.a, e.b)}
                  fill="none"
                  stroke={isOutbound ? "#c78fa3" : isInbound ? "#789b86" : "#d8cfd4"}
                  strokeWidth={active ? 2 : 1.1}
                  strokeDasharray={active ? undefined : "4 3"}
                  opacity={dimBySearch ? 0.08 : dimBySelect ? 0.14 : active ? 1 : 0.65}
                  markerEnd={
                    isOutbound
                      ? "url(#arrow-out)"
                      : isInbound
                        ? "url(#arrow-in)"
                        : undefined
                  }
                />
              );
            })}

            {/* file nodes */}
            {layout.nodes.map((n) => {
              const isSel = n.path === selected;
              const isNeighbor = neighborSet?.has(n.path) ?? false;
              const dimBySearch = matches !== null && !matches.has(n.path);
              const dimBySelect = selected !== null && !isNeighbor;

              return (
                <g
                  key={n.path}
                  transform={`translate(${n.x}, ${n.y - n.h / 2})`}
                  onClick={() => {
                    if (drag.current?.moved) return;
                    setSelected(n.path);
                    setTab("details");
                    setCode(null);
                  }}
                  className="cursor-pointer"
                  opacity={dimBySearch ? 0.18 : dimBySelect ? 0.35 : 1}
                >
                  <rect
                    width={n.w}
                    height={n.h}
                    rx={8}
                    fill={isSel ? "#f6edf1" : isNeighbor ? "#fcf8fa" : "#faf8f6"}
                    stroke={isSel ? "#c78fa3" : isNeighbor ? "#d9b9c6" : "#eae5e7"}
                    strokeWidth={isSel ? 1.8 : 1}
                  />
                  <circle cx={14} cy={n.h / 2} r={3.5} fill={dotColor(n.language)} />
                  <text
                    x={25}
                    y={n.h / 2 + 4.5}
                    fontSize={12.5}
                    fontWeight={isSel ? 600 : 500}
                    fill={isSel ? "#302735" : "#4b3f4e"}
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
              <p className="font-sans text-[15px] text-muted">
                No files found in this repository.
              </p>
            </div>
          )}

          {/* legend pill */}
          {selected && (
            <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-4 rounded-chip border border-line bg-surface/95 px-3 py-1.5 font-sans text-[12px] text-muted shadow-soft">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose" />
                Imports (outbound)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sage" />
                Depended on by (inbound)
              </span>
            </div>
          )}
        </div>

        {/* details */}
        <aside className="flex h-[620px] flex-col overflow-hidden rounded-card border border-line bg-surface">
          {!sel ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 px-6 text-center">
              <FileCode2 size={24} className="text-[#c3bbc6]" />
              <p className="font-display text-[17px] font-semibold text-ink">
                Pick a file
              </p>
              <p className="font-sans text-[14px] leading-[1.6] text-muted">
                Click any node to inspect its language, dependencies, dependents,
                and source code.
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-line p-4">
                <p className="break-all font-mono text-[13px] font-medium text-ink">
                  {sel.path}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {sel.language && (
                    <Chip tone="rose" className="!text-[12px]">
                      {sel.language}
                    </Chip>
                  )}
                  <Chip className="!text-[12px]">
                    {sel.group === "." ? "root" : sel.group}
                  </Chip>
                </div>
                <div className="mt-3 flex gap-1.5">
                  {(["details", "code"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTab(t);
                        if (t === "code") void loadCode(sel.path);
                      }}
                      className={clsx(
                        "rounded-chip px-3 py-1.5 font-sans text-[13px] capitalize transition-colors",
                        tab === t
                          ? "bg-blush font-medium text-ink"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4 mock-scroll">
                {tab === "details" ? (
                  <div className="flex flex-col gap-5">
                    <RelationList
                      title="Imports"
                      items={outbound.get(sel.path) ?? []}
                      onPick={(p) => {
                        setSelected(p);
                        panToNode(p);
                      }}
                      empty="This file has no resolved local imports."
                    />
                    <RelationList
                      title="Depended on by"
                      items={inbound.get(sel.path) ?? []}
                      onPick={(p) => {
                        setSelected(p);
                        panToNode(p);
                      }}
                      empty="Nothing imports this file."
                    />
                    <div className="flex flex-col gap-2 border-t border-line pt-3.5">
                      <Link
                        to={`../impact?file=${encodeURIComponent(sel.path)}`}
                        className="flex items-center gap-1.5 font-sans text-[13.5px] font-medium text-ink underline underline-offset-2"
                      >
                        Trace the impact of changing this file
                        <ArrowUpRight size={13} />
                      </Link>
                      <Link
                        to={`../assistant?q=${encodeURIComponent(`Explain what ${sel.path} does`)}`}
                        className="flex items-center gap-1.5 font-sans text-[13.5px] text-muted underline underline-offset-2 hover:text-ink"
                      >
                        Ask Archly about this file
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </div>
                ) : codeBusy ? (
                  <div className="flex items-center gap-2 text-muted">
                    <Loader2 size={14} className="animate-spin text-rose" />
                    <span className="font-sans text-[13.5px]">Loading file…</span>
                  </div>
                ) : code ? (
                  <pre className="whitespace-pre-wrap break-words font-mono text-[12.5px] leading-[1.7] text-[#4b3f4e]">
                    {code.content.split("\n").slice(0, 400).map((line, i) => (
                      <div key={i} className="flex gap-2.5">
                        <span className="w-7 shrink-0 select-none text-right text-[#c3bbc6]">
                          {i + 1}
                        </span>
                        <span className="whitespace-pre-wrap">{line || " "}</span>
                      </div>
                    ))}
                  </pre>
                ) : (
                  <p className="font-sans text-[14px] text-muted">No preview available.</p>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      <p className="font-sans text-[13px] text-muted">
        Connections are extracted statically from import statements. Drag to pan, scroll
        to zoom, or click any file node to highlight its dependencies.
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
    <div className="flex flex-col gap-2">
      <p className="font-sans text-[13.5px] font-semibold text-ink">
        {title}
        <span className="ml-2 font-mono text-[12px] font-normal text-muted">
          {items.length}
        </span>
      </p>
      {items.length === 0 ? (
        <p className="font-sans text-[13px] text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.slice(0, 40).map((p) => (
            <li key={p}>
              <button
                type="button"
                onClick={() => onPick(p)}
                className="flex w-full items-center gap-2 rounded-chip px-1.5 py-1.5 text-left transition-colors hover:bg-canvas"
              >
                <FileCode2 size={13} className="shrink-0 text-[#b3aab6]" />
                <span className="truncate font-mono text-[12.5px] text-[#5f5462]">{p}</span>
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
    case "C":
    case "C++":
      return "#789b86";
    case "CSS":
      return "#a98bae";
    default:
      return "#c3bbc6";
  }
}
