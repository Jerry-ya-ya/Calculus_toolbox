import { describe, expect, it } from 'vitest';

import {
  maximumOutputChange,
  safeUniformDelta,
  sqrtOutputBound,
  UniformContinuityVisualizerComponent,
} from './uniform-continuity-visualizer.component';

describe('uniform continuity bounds on [0, 2]', () => {
  it('uses one δ that works for the full domain when ε is fixed', () => {
    const visualizer = new UniformContinuityVisualizerComponent();
    for (const center of [0, 0.5, 1, 1.5, 1.99]) {
      visualizer.center = center;
      const left = Math.max(0, center - visualizer.delta);
      const right = Math.min(2, center + visualizer.delta);
      expect(Math.max(center * center - left * left, right * right - center * center))
        .toBeLessThan(visualizer.epsilon);
    }
    expect(maximumOutputChange(safeUniformDelta(visualizer.epsilon)))
      .toBeLessThan(visualizer.epsilon);
  });

  it('shows an ε above the full-domain bound when δ is fixed', () => {
    const visualizer = new UniformContinuityVisualizerComponent();
    visualizer.setFixed('delta');
    expect(visualizer.functionLabel).toBe('f(x) = √x');
    for (const center of [0, 0.5, 1, 1.5, 2]) {
      visualizer.center = center;
      const left = Math.max(0, center - visualizer.delta);
      const right = Math.min(2, center + visualizer.delta);
      expect(visualizer.epsilon).toBeGreaterThanOrEqual(
        Math.max(Math.sqrt(center) - Math.sqrt(left), Math.sqrt(right) - Math.sqrt(center)),
      );
    }
    expect(sqrtOutputBound(visualizer.delta)).toBeGreaterThan(0);
  });
});
