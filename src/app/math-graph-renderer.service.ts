import { Injectable } from '@angular/core';
import cytoscape, { Core, ElementDefinition } from 'cytoscape';

import { layoutMathGraph } from './math-graph-layout';
import { LocalMathGraph } from './math-knowledge.models';

@Injectable()
export class MathGraphRendererService {
  private graph?: Core;
  private removeContextMenuHandler?: () => void;
  private focusedNodeId?: string;
  private previousViewport?: { zoom: number; pan: { x: number; y: number } };

  mount(
    container: HTMLElement,
    localGraph: LocalMathGraph,
    onNodeSelected: (nodeId: string) => void,
    onEdgeSelected?: (edgeId: string) => void,
  ): void {
    this.destroy();
    const positions = layoutMathGraph(localGraph);
    const bends = new Map<string, number>();
    for (const target of localGraph.nodes) {
      const incoming = localGraph.edges.filter(edge => edge.target === target.id)
        .sort((a, b) => (positions.get(a.source)?.x ?? 0) - (positions.get(b.source)?.x ?? 0)
          || a.id.localeCompare(b.id));
      incoming.forEach((edge, index) => {
        const offset = (index - (incoming.length - 1) / 2) * 18;
        bends.set(edge.id, offset || 24);
      });
    }
    const measure = container.ownerDocument.createElement('canvas').getContext('2d');
    if (measure) measure.font = '700 12px Arial';
    const labelData = (title: string) => {
      const lines = title.replace(/\s*（/, '\n（').split('\n');
      const width = Math.max(...lines.map(line => {
        if (!measure) return line.length * 12;
        const metrics = measure.measureText(line);
        return Math.max(metrics.width,
          Math.abs(metrics.actualBoundingBoxLeft) + Math.abs(metrics.actualBoundingBoxRight));
      }), 1);
      // Use whole pixel sizes and leave extra room for glyph overhangs and
      // canvas text rasterisation when switching to the selected style.
      const fitFont = (maximum: number, availableWidth: number) =>
        Math.max(1, Math.floor(Math.min(maximum, availableWidth / width * 12)));
      return {
        label: lines.join('\n'),
        labelSize: fitFont(12, 74),
      };
    };
    const elements: ElementDefinition[] = [
      ...localGraph.nodes.map(node => ({
        data: {
          id: node.id,
          ...labelData(node.title),
          category: node.category,
          depth: node.graphDepth,
        },
        classes: `${node.graphDirection} category-${node.category}`,
        position: positions.get(node.id),
      })),
      ...localGraph.edges.map(edge => ({
        data: {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          relation: edge.relation,
          kind: edge.kind,
          curveBend: bends.get(edge.id) ?? 24,
          relationLabel: edge.kind === 'conditional' ? '空間完備' : '',
        },
        classes: `${edge.kind} ${positions.get(edge.source)?.y === positions.get(edge.target)?.y ? 'same-layer' : ''}`,
      })),
    ];

    const tokens = getComputedStyle(container);
    const text = tokens.getPropertyValue('--theme-text').trim() || '#e8f0ea';
    const muted = tokens.getPropertyValue('--theme-muted').trim() || '#9fb2a5';
    const accent = tokens.getPropertyValue('--theme-primary').trim() || '#7ee2a8';
    const surface = tokens.getPropertyValue('--theme-surface').trim() || '#14251d';
    const border = tokens.getPropertyValue('--theme-border').trim() || '#426454';

    const stylesheet: cytoscape.StylesheetJson = [
      {
        selector: 'node',
        style: {
          'width': 94,
          'height': 94,
          'background-color': surface,
          'border-width': 2,
          'border-color': border,
          'label': 'data(label)',
          'color': text,
          'font-size': 'data(labelSize)',
          'font-family': 'Arial',
          'font-weight': 700,
          'text-wrap': 'wrap',
          'text-max-width': '1000px',
          'text-valign': 'center',
          'text-halign': 'center',
          'overlay-opacity': 0,
        },
      },
      {
        selector: 'node.dependency',
        style: {
          'border-color': muted,
          'background-color': surface,
        },
      },
      {
        selector: 'node.application',
        style: {
          'border-color': accent,
          'border-style': 'dashed',
        },
      },
      {
        selector: 'node.center',
        style: {
          'width': 122,
          'height': 122,
          'border-width': 5,
          'border-color': accent,
          'background-color': accent,
          'color': surface,
          // Keep label metrics unchanged across selection. The camera zoom
          // enlarges the text without switching its cached canvas dimensions.
          'z-index': 20,
        },
      },
      {
        selector: 'node.hovered',
        style: {
          'border-width': 5,
          'border-color': accent,
        },
      },
      {
        selector: 'edge',
        style: {
          'width': 3,
          'z-index': 10,
          'line-color': border,
          'target-arrow-color': border,
          'target-arrow-shape': 'none',
          'curve-style': 'unbundled-bezier',
          'control-point-distances': 'data(curveBend)',
          'control-point-weights': 0.5,
          'arrow-scale': 0.9,
          'opacity': 1,
        },
      },
      {
        selector: 'edge.prerequisite, edge.implication, edge.conditional',
        style: {
          'target-arrow-shape': 'triangle',
        },
      },
      {
        selector: 'edge.same-layer',
        style: { 'curve-style': 'straight' },
      },
      {
        selector: 'edge:selected',
        style: {
          'width': 4,
          'line-color': accent,
          'target-arrow-color': accent,
        },
      },
    ];

    stylesheet.push({ selector: 'edge.foundation', style: {
      'line-style': 'dotted', 'line-color': '#7c9bd6', 'target-arrow-shape': 'none',
      'width': 2.5, 'z-index': 0,
    } }, { selector: 'edge.implication, edge.conditional', style: {
      // Equal offsets relative to opposite directions put these edges
      // on opposite sides of the line between the two nodes.
      'curve-style': 'unbundled-bezier',
      'control-point-distances': 110,
      'control-point-weights': 0.5,
    } }, { selector: 'edge.conditional', style: {
      'line-style': 'dashed', 'line-color': '#d97706', 'target-arrow-color': '#d97706',
      'label': 'data(relationLabel)', 'font-size': 11, 'color': text,
      'text-background-color': surface, 'text-background-opacity': 1, 'text-background-padding': '4px',
    } });
    this.graph = cytoscape({
      container,
      elements,
      style: stylesheet,
      layout: { name: 'preset', fit: true, padding: 72 },
      minZoom: 0.05,
      maxZoom: 2.4,
      boxSelectionEnabled: false,
      autoungrabify: true,
    });

    this.graph.on('tap', 'node', event => onNodeSelected(event.target.id()));
    this.graph.on('tap', 'edge.conditional', event => onEdgeSelected?.(event.target.id()));
    this.graph.on('mouseover', 'node', event => event.target.addClass('hovered'));
    this.graph.on('mouseout', 'node', event => event.target.removeClass('hovered'));
    const graph = this.graph;
    const zoomAt = (factor: number, position: { x: number; y: number }) => {
      graph.stop();
      graph.zoom({
        level: Math.max(graph.minZoom(), Math.min(graph.maxZoom(), graph.zoom() * factor)),
        renderedPosition: position,
      });
    };
    graph.on('tap', event => {
      if (event.target === graph && (event.originalEvent as MouseEvent)?.button !== 2) {
        zoomAt(1.25, event.renderedPosition);
      }
    });
    graph.on('cxttap', event => {
      if (event.target === graph) zoomAt(1 / 1.25, event.renderedPosition);
    });
    const preventMenu = (event: Event) => event.preventDefault();
    container.addEventListener('contextmenu', preventMenu);
    this.removeContextMenuHandler = () => container.removeEventListener('contextmenu', preventMenu);
  }

  fit(): void {
    const graph = this.graph;
    if (!graph) return;
    graph.stop();
    this.focusedNodeId = undefined;
    this.previousViewport = undefined;
    graph.resize();
    graph.fit(undefined, 72);
  }

  focus(nodeId: string, animate = true): void {
    const graph = this.graph;
    if (!graph) return;
    const node = graph.getElementById(nodeId);
    if (node.empty()) return;

    graph.stop();
    if (this.focusedNodeId === nodeId && this.previousViewport) {
      const viewport = this.previousViewport;
      this.focusedNodeId = undefined;
      this.previousViewport = undefined;
      if (animate) graph.animate(viewport, { duration: 350 });
      else { graph.zoom(viewport.zoom); graph.pan(viewport.pan); }
      return;
    }

    if (!this.previousViewport) {
      this.previousViewport = { zoom: graph.zoom(), pan: { ...graph.pan() } };
    }
    this.focusedNodeId = nodeId;

    graph.nodes().removeClass('center dependency application').addClass('other');
    node.incomers('edge.prerequisite').sources().removeClass('other').addClass('dependency');
    node.outgoers('edge.prerequisite').targets().removeClass('other').addClass('application');
    node.removeClass('other dependency application').addClass('center');
    graph.resize();

    // Fit the selected concept and its direct neighbors, then keep the
    // selected concept at the viewport center for predictable navigation.
    const bounds = node.closedNeighborhood().nodes().boundingBox({
      includeLabels: false,
      includeOverlays: false,
    });
    const padding = 64;
    const zoom = Math.min(
      1.25,
      graph.maxZoom(),
      (graph.width() - padding * 2) / Math.max(bounds.w, 1),
      (graph.height() - padding * 2) / Math.max(bounds.h, 1),
    );
    const safeZoom = Math.max(graph.minZoom(), zoom);
    const position = node.position();
    const camera = {
      zoom: safeZoom,
      pan: {
        x: graph.width() / 2 - position.x * safeZoom,
        y: graph.height() / 2 - position.y * safeZoom,
      },
    };
    if (animate) graph.animate(camera, { duration: 350 });
    else { graph.zoom(camera.zoom); graph.pan(camera.pan); }
  }

  destroy(): void {
    this.removeContextMenuHandler?.();
    this.removeContextMenuHandler = undefined;
    this.graph?.destroy();
    this.graph = undefined;
    this.focusedNodeId = undefined;
    this.previousViewport = undefined;
  }
}
