import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
  ViewContainerRef,
  ElementRef,
  Type,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { renderToString } from 'katex';
import { Subscription } from 'rxjs';

import { MathGraphDataService } from './math-graph-data.service';
import { MathGraphRendererService } from './math-graph-renderer.service';
import { MathGraphTraversalService } from './math-graph-traversal.service';
import { LocalMathGraph, MathKnowledgeDataset, MathKnowledgeNode, MathKnowledgeEdge } from './math-knowledge.models';

@Component({
  selector: 'app-math-knowledge',
  standalone: true,
  imports: [CommonModule, MatIconModule, TranslatePipe],
  templateUrl: './math-knowledge.component.html',
  styleUrl: './math-knowledge.component.css',
  providers: [
    MathGraphDataService,
    MathGraphTraversalService,
    MathGraphRendererService,
  ],
})
export class MathKnowledgeComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('graphHost') private graphHost?: ElementRef<HTMLElement>;
  @ViewChild('visualizationHost', { read: ViewContainerRef })
  private visualizationHost?: ViewContainerRef;

  readonly embedded = new URLSearchParams(window.location.search).get('embed') === '1';
  dataset?: MathKnowledgeDataset;
  localGraph?: LocalMathGraph;
  selectedNode?: MathKnowledgeNode;
  selectedRelation?: MathKnowledgeEdge;
  detailsExpanded = false;
  loading = true;
  errorMessage = '';
  visualizationLoading = false;

  private viewReady = false;
  private loadSubscription?: Subscription;
  private visualizationVersion = 0;
  private readonly formulaCache = new Map<string, SafeHtml>();

  constructor(
    private dataService: MathGraphDataService,
    private traversalService: MathGraphTraversalService,
    private rendererService: MathGraphRendererService,
    private sanitizer: DomSanitizer,
    private changeDetector: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadSubscription = this.dataService.load().subscribe({
      next: dataset => {
        this.dataset = dataset;
        this.loading = false;
        const requestedNode = new URLSearchParams(window.location.search).get('node');
        const centerId = requestedNode && dataset.nodes.some(node => node.id === requestedNode)
          ? requestedNode : dataset.defaultCenter;
        this.localGraph = this.traversalService.createCompleteGraph(dataset, centerId);
        this.focusNode(centerId);
        this.renderGraph();
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'mathKnowledge.state.error';
        this.changeDetector.detectChanges();
      },
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderGraph();
  }

  ngOnDestroy(): void {
    this.visualizationVersion += 1;
    this.loadSubscription?.unsubscribe();
    this.rendererService.destroy();
  }

  focusNode(nodeId: string): void {
    if (!this.dataset || !this.dataset.nodes.some(node => node.id === nodeId)) {
      return;
    }

    this.selectedNode = this.dataset.nodes.find(node => node.id === nodeId);
    this.selectedRelation = undefined;
    this.detailsExpanded = true;
    this.visualizationVersion += 1;
    this.visualizationHost?.clear();
    this.scheduleVisualization(this.visualizationVersion);
    this.rendererService.focus(nodeId);
  }

  fitGraph(): void {
    this.rendererService.fit();
  }

  toggleDetails(): void {
    this.detailsExpanded = !this.detailsExpanded;
    this.visualizationVersion += 1;
    const version = this.visualizationVersion;
    this.visualizationHost?.clear();
    this.scheduleVisualization(version);
  }

  private scheduleVisualization(version: number): void {
    this.visualizationLoading = !!(this.detailsExpanded && this.selectedNode?.visualization);
    if (!this.visualizationLoading) return;
    // Let Angular create the expanded details and its ViewChild before
    // inserting the lazy-loaded interactive visualization.
    queueMicrotask(() => {
      if (version === this.visualizationVersion && this.detailsExpanded) {
        void this.loadVisualization(version);
      }
    });
  }

  private async loadVisualization(version: number): Promise<void> {
    const visualization = this.selectedNode?.visualization;
    if (!visualization) return;
    try {
      const componentType: Type<{ caption: string }> = visualization.type === 'epsilon-delta-search'
        ? (await import('./visualizations/epsilon-delta-visualizer.component')).EpsilonDeltaVisualizerComponent
        : visualization.type === 'uniform-continuity'
          ? (await import('./visualizations/uniform-continuity-visualizer.component')).UniformContinuityVisualizerComponent
          : (await import('./visualizations/derivative-visualizer.component')).DerivativeVisualizerComponent;
      if (version !== this.visualizationVersion || !this.detailsExpanded) {
        return;
      }
      this.changeDetector.detectChanges();
      const component = this.visualizationHost?.createComponent(componentType);
      component?.setInput('caption', visualization.caption);
    } finally {
      if (version === this.visualizationVersion) {
        this.visualizationLoading = false;
        this.changeDetector.detectChanges();
      }
    }
  }

  renderFormula(latex: string, displayMode = true): SafeHtml {
    const cacheKey = `${displayMode ? 'display' : 'inline'}:${latex}`;
    const cached = this.formulaCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const rendered = renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    // KaTeX uses inline top/height styles to position fraction rows and
    // operator limits. Angular's HTML sanitizer removes those metrics and
    // collapses the numerator, denominator, and limit subscript together.
    // KaTeX still parses untrusted LaTeX with `trust: false`, so trust only
    // the HTML produced by KaTeX itself instead of sanitizing it a second time.
    const safeFormula = this.sanitizer.bypassSecurityTrustHtml(rendered);
    this.formulaCache.set(cacheKey, safeFormula);
    return safeFormula;
  }

  private renderGraph(): void {
    if (!this.viewReady || !this.graphHost || !this.localGraph) {
      return;
    }

    this.rendererService.mount(
      this.graphHost.nativeElement,
      this.localGraph,
      nodeId => {
        this.focusNode(nodeId);
        this.changeDetector.detectChanges();
      },
      edgeId => {
        this.selectedRelation = this.dataset?.edges.find(edge => edge.id === edgeId);
        this.changeDetector.detectChanges();
      },
    );
    if (this.selectedNode) this.rendererService.focus(this.selectedNode.id, false);
  }
}
