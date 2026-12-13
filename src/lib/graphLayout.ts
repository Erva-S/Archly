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

export type PlacedGroup = {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  count: number;
};

export type PlacedGraph = {
  nodes: PlacedNode[];
  byPath: Map<string, PlacedNode>;
  groups: PlacedGroup[];
  width: number;
  height: number;
};

const NODE_H = 34;
const NODE_GAP = 8;
const CHAR_W = 7.4;
const PAD_X = 14;
const GROUP_PAD_X = 14;
const GROUP_HEADER_H = 36;
const GROUP_PAD_BOTTOM = 14;
const COL_GAP = 56;
const ROW_GAP = 32;

/**
 * Clean masonry-column cluster layout:
 * - Groups files by directory into non-overlapping cluster cards with headers.
 * - Computes exact dynamic height per cluster so nodes never collide or overflow.
 * - Places clusters across balanced columns to minimize crossing clutter.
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

  // Sort directories logically: root & src/pages/components/server first, then by size.
  const groups = [...byGroup.entries()].sort((a, b) => {
    if (a[0] === ".") return -1;
    if (b[0] === ".") return 1;
    return b[1].length - a[1].length || a[0].localeCompare(b[0]);
  });

  if (groups.length === 0) {
    return {
      nodes: [],
      byPath: new Map(),
      groups: [],
      width: 640,
      height: 360,
    };
  }

  const cols =
    groups.length === 1
      ? 1
      : groups.length <= 4
        ? 2
        : groups.length <= 12
          ? 3
          : 4;

  const colHeights = new Array<number>(cols).fill(24);
  const colWidths = new Array<number>(cols).fill(260);

  // First compute each cluster's intrinsic dimensions and assign to shortest column.
  type GroupPlan = {
    name: string;
    nodes: RepoGraph["nodes"];
    col: number;
    w: number;
    h: number;
    nodeW: number;
  };

  const plans: GroupPlan[] = [];
  for (const [name, nodes] of groups) {
    const sortedNodes = [...nodes].sort((a, b) => a.path.localeCompare(b.path));
    const maxLabelLen = Math.max(
      name.length + 6,
      ...sortedNodes.map((n) => labelOf(n.path).length),
    );
    const nodeW = Math.min(Math.max(maxLabelLen * CHAR_W + PAD_X * 2 + 16, 190), 340);
    const groupW = nodeW + GROUP_PAD_X * 2;
    const groupH =
      GROUP_HEADER_H +
      sortedNodes.length * NODE_H +
      Math.max(0, sortedNodes.length - 1) * NODE_GAP +
      GROUP_PAD_BOTTOM;

    // Pick shortest column so columns balance cleanly.
    let bestCol = 0;
    for (let c = 1; c < cols; c++) {
      if (colHeights[c] < colHeights[bestCol]) bestCol = c;
    }

    plans.push({ name, nodes: sortedNodes, col: bestCol, w: groupW, h: groupH, nodeW });
    colHeights[bestCol] += groupH + ROW_GAP;
    if (groupW > colWidths[bestCol]) colWidths[bestCol] = groupW;
  }

  // Compute X offset for each column based on its max cluster width.
  const colX: number[] = [];
  let cursorX = 24;
  for (let c = 0; c < cols; c++) {
    colX.push(cursorX);
    cursorX += colWidths[c] + COL_GAP;
  }

  const colCursorY = new Array<number>(cols).fill(24);
  const placed: PlacedNode[] = [];
  const placedGroups: PlacedGroup[] = [];

  for (const plan of plans) {
    const gx = colX[plan.col];
    const gy = colCursorY[plan.col];
    const gw = colWidths[plan.col];
    const gh = plan.h;

    placedGroups.push({
      name: plan.name,
      x: gx,
      y: gy,
      w: gw,
      h: gh,
      count: plan.nodes.length,
    });

    const nodeW = gw - GROUP_PAD_X * 2;
    plan.nodes.forEach((node, idx) => {
      const ny =
        gy + GROUP_HEADER_H + idx * (NODE_H + NODE_GAP) + NODE_H / 2;
      placed.push({
        path: node.path,
        label: truncateLabel(labelOf(node.path), Math.floor((nodeW - 32) / CHAR_W)),
        language: node.language,
        group: plan.name,
        x: gx + GROUP_PAD_X,
        y: ny,
        w: nodeW,
        h: NODE_H,
      });
    });

    colCursorY[plan.col] += gh + ROW_GAP;
  }

  const totalW = Math.max(cursorX - COL_GAP + 24, 640);
  const totalH = Math.max(...colCursorY, 360);

  return {
    nodes: placed,
    byPath: new Map(placed.map((n) => [n.path, n])),
    groups: placedGroups,
    width: totalW,
    height: totalH,
  };
}

function labelOf(path: string) {
  return path.split("/").pop() ?? path;
}

function truncateLabel(label: string, maxChars: number) {
  if (label.length <= maxChars || maxChars < 8) return label;
  return `${label.slice(0, maxChars - 1)}…`;
}
