import cytoscape, { Core } from 'cytoscape';
import { describe, expect, it } from 'vitest';

import { MathGraphRendererService } from './math-graph-renderer.service';

describe('MathGraphRendererService focus', () => {
  it('restores the previous zoom and pan when the focused node is clicked again', () => {
    const graph = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'a' }, position: { x: 0, y: 0 } },
        { data: { id: 'b' }, position: { x: 0, y: -220 } },
        { data: { id: 'a-b', source: 'a', target: 'b' } },
      ],
      layout: { name: 'preset' },
      minZoom: 0.05,
    });
    const service = new MathGraphRendererService();
    (service as unknown as { graph: Core }).graph = graph;
    graph.zoom(0.7);
    graph.pan({ x: 14, y: 27 });
    const original = { zoom: graph.zoom(), pan: { ...graph.pan() } };

    service.focus('a', false);
    expect(graph.zoom()).not.toBe(original.zoom);
    service.focus('b', false);
    service.focus('b', false);

    expect(graph.zoom()).toBe(original.zoom);
    expect(graph.pan()).toEqual(original.pan);
    service.destroy();
  });
});
