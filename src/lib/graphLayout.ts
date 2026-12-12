import type { RepoGraph } from "./api";

export type PlacedNode = {
  path: string;
  label: string;
  language: string | null;
  group: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PlacedGraph = {
  nodes: PlacedNode[];
  byPath: Map<string, PlacedNode>;
  groups: { name: string; x: number; y: number }[];
  width: number;
  height: number;
};

const NODE_H = 22;
const CHAR_W = 5.6;
const PAD_X = 10;

/**
 * Cluster layout: files are grouped by their directory, groups are packed on a
 * grid, and files inside a group sit on a short arc. Deterministic, fast for
 * a few hundred nodes, and far more readable than a hairball force graph.
 */
export function layoutGraph(graph: RepoGraph): PlacedGraph {
  const byGroup = new Map<string, RepoGraph["nodes"]>();
  for (const node of graph.nodes) {
    const dir = node.path.includes("/")
      ? node.path.slice(0, node.path.lastIndexOf("/"))
      : ".";
    if (!byGroup.has(dir)) byGroup.set(dir, []);
    byGroup.get(dir)!.push(node);
  }

  const groups = [...byGroup.entries()].sort((a, b) => {
    if (a[0] === ".") return -1;
    if (b[0] === ".") return 1;
    return b[1].length - a[1].length;
  });

  const cols = Math.max(1, Math.ceil(Math.sqrt(groups.length)));
  const placed: PlacedNode[] = [];
  const groupCenters: { name: string; x: number; y: number }[] = [];

  // cell size derived from the widest label so nothing overlaps
  const widest = graph.nodes.reduce(
    (max, n) => Math.max(max, labelOf(n.path).length * CHAR_W + PAD_X * 2),
    90,
  );

  const cellW = Math.max(widest + 28, 150);
  const rowsPerCell = 6;
  const cellH = rowsPerCell * (NODE_H + 6) + 26;

  groups.forEach(([name, nodes], gi) => {
    const cx = (gi % cols) * cellW + cellW / 2;
    const cy = Math.floor(gi / cols) * cellH + cellH / 2;
    groupCenters.push({ name, x: cx, y: cy });

    const visible = nodes.slice(0, 14);
    const stackH = visible.length * (NODE_H + 6);
    visible.forEach((node, i) => {
      const w = Math.min(widest, labelOf(node.path).length * CHAR_W + PAD_X * 2);
      placed.push({
        path: node.path,
        label: labelOf(node.path),
        language: node.language,
        group: name,
        x: cx,
        y: cy - stackH / 2 + i * (NODE_H + 6) + NODE_H / 2,
        w,
        h: NODE_H,
      });
    });
  });

  const rows = Math.ceil(groups.length / cols);
  return {
    nodes: placed,
    byPath: new Map(placed.map((n) => [n.path, n])),
    groups: groupCenters,
    width: Math.max(cols * cellW, 320),
    height: Math.max(rows * cellH, 240),
  };
}

function labelOf(path: string) {
  const parts = path.split("/");
  const base = parts[parts.length - 1];
  if (parts.length > 2) {
    const dir = parts[parts.length - 2];
    return `${dir}/${base}`;
  }
  return base;
}
