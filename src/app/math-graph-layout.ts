import { Position } from 'cytoscape';

import { LocalMathGraph } from './math-knowledge.models';

/** Lay out prerequisites below their descendants, including shared prerequisites. */
export function layoutMathGraph(graph: LocalMathGraph): Map<string, Position> {
  const sequenceIds = new Set(['sequence', 'cauchy-sequence', 'sequence-convergence']);
  if (graph.nodes.some(node => sequenceIds.has(node.id))) {
    const base = layoutMathGraph({ ...graph, nodes: graph.nodes.filter(node => !sequenceIds.has(node.id)),
      edges: graph.edges.filter(edge => !sequenceIds.has(edge.source) && !sequenceIds.has(edge.target)) });
    const anchor = base.get('real-function') ?? { x: 0, y: 0 };
    const x = anchor.x - 440;
    for (const node of graph.nodes.filter(node => sequenceIds.has(node.id))) {
      base.set(node.id, { x: x + (node.id === 'sequence-convergence' ? 220 : 0),
        y: anchor.y - (node.id === 'sequence' ? 0 : 220) });
    }
    return base;
  }
  const fieldAxioms = new Set(graph.edges
    .filter(edge => edge.source === 'field-axiom' && edge.kind === 'expansion')
    .map(edge => edge.target));
  const parents = new Map(graph.nodes.map(node => [node.id, [] as string[]]));
  const children = new Map(graph.nodes.map(node => [node.id, [] as string[]]));
  for (const edge of graph.edges) {
    // Relations within this group remain visible without splitting its row.
    if (fieldAxioms.has(edge.source) && fieldAxioms.has(edge.target)) continue;
    if (parents.has(edge.target) && children.has(edge.source)) {
      parents.get(edge.target)!.push(edge.source);
      children.get(edge.source)!.push(edge.target);
    }
  }

  const remaining = new Map([...parents].map(([id, ids]) => [id, ids.length]));
  const ranks = new Map(graph.nodes.map(node => [node.id, 0]));
  const queue = graph.nodes.filter(node => remaining.get(node.id) === 0).map(node => node.id);
  // Longest paths matter here: a shortcut edge must not put a prerequisite
  // on the same row as its descendant, as shortest traversal depths can do.
  for (let index = 0; index < queue.length; index += 1) {
    const id = queue[index];
    for (const child of children.get(id)!) {
      ranks.set(child, Math.max(ranks.get(child)!, ranks.get(id)! + 1));
      remaining.set(child, remaining.get(child)! - 1);
      if (remaining.get(child) === 0) {
        queue.push(child);
      }
    }
  }

  const layers = new Map<number, string[]>();
  for (const node of graph.nodes) {
    const rank = ranks.get(node.id)!;
    const layer = layers.get(rank) ?? [];
    layer.push(node.id);
    layers.set(rank, layer);
  }

  const positions = new Map<string, Position>();
  const average = (values: number[]): number =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const orderedLayers = [...layers].sort(([a], [b]) => a - b);
  for (const [rank, layer] of orderedLayers) {
    // Keep siblings grouped under their parents instead of using dataset order.
    const parentX = (id: string): number => {
      const values = parents.get(id)!.flatMap(parent =>
        positions.has(parent) ? [positions.get(parent)!.x] : []);
      return values.length ? average(values) : 0;
    };
    const orderKey = (id: string) => id === 'field-closure' ? 'field-associativity'
      : id === 'field-associativity' ? 'field-closure' : id;
    layer.sort((a, b) => parentX(a) - parentX(b) || orderKey(a).localeCompare(orderKey(b)));
    layer.forEach((id, index) => positions.set(id, {
      x: (index - (layer.length - 1) / 2) * 180,
      y: rank === 0 ? 0 : -rank * 220,
    }));
  }

  // Center ancestors beneath their children while keeping every row separated.
  for (const [, layer] of [...orderedLayers].reverse()) {
    const desired = layer.map(id => {
      const descendants = children.get(id)!;
      return descendants.length
        ? average(descendants.map(child => positions.get(child)!.x))
        : positions.get(id)!.x;
    });
    const placed: number[] = [];
    desired.forEach((x, index) => placed.push(index ? Math.max(x, placed[index - 1] + 180) : x));
    const offset = average(desired) - average(placed);
    layer.forEach((id, index) => positions.get(id)!.x = placed[index] + offset);
  }

  // These related concepts share a visual row even though their edges express
  // different roles: a definition and a later conceptual extension.
  const continuity = positions.get('continuity');
  if (continuity) {
    const peers = ['epsilon-delta', 'uniform-continuity'].filter(id => positions.has(id));
    if (peers.length) {
      const row = [...positions].filter(([id, position]) =>
        position.y === continuity.y && !peers.includes(id))
        .sort((a, b) => a[1].x - b[1].x)
        .map(([id]) => id);
      const index = row.indexOf('continuity');
      if (index >= 0) {
        if (peers.includes('epsilon-delta')) row.splice(index, 0, 'epsilon-delta');
        row.splice(row.indexOf('continuity') + 1, 0,
          ...peers.filter(id => id === 'uniform-continuity'));
        const center = (row.length - 1) / 2;
        row.forEach((id, position) => positions.set(id, {
          x: (position - center) * 180,
          y: continuity.y,
        }));
      }
    }
  }

  return positions;
}
