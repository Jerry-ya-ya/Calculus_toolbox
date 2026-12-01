import { AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild } from '@angular/core';

// On [0, 2], the largest change in x² over pairs less than δ apart
// approaches 4δ - δ² for 0 < δ < 2.
export function maximumOutputChange(delta: number): number {
  return 4 * delta - delta * delta;
}

export function safeUniformDelta(epsilon: number): number {
  return 0.9 * (2 - Math.sqrt(4 - epsilon));
}

export function sqrtOutputBound(delta: number): number {
  return Math.sqrt(delta);
}

@Component({
  selector: 'app-uniform-continuity-visualizer',
  standalone: true,
  templateUrl: './uniform-continuity-visualizer.component.html',
  styleUrl: './epsilon-delta-visualizer.component.css',
})
export class UniformContinuityVisualizerComponent implements AfterViewInit, OnDestroy {
  @Input() caption = '';
  @ViewChild('canvas') private canvas?: ElementRef<HTMLCanvasElement>;

  fixed: 'epsilon' | 'delta' = 'epsilon';
  readonly fixedEpsilon = 0.6;
  readonly fixedDelta = 0.24;
  center = 0;
  running = true;
  private frameId?: number;
  private previousTime = 0;
  private resizeObserver?: ResizeObserver;

  get functionLabel(): string {
    return this.fixed === 'epsilon' ? 'f(x) = x²' : 'f(x) = √x';
  }

  get globalDelta(): number { return safeUniformDelta(this.fixedEpsilon); }
  get globalEpsilon(): number { return sqrtOutputBound(this.fixedDelta); }

  get epsilon(): number {
    if (this.fixed === 'epsilon') return this.fixedEpsilon;
    const left = Math.max(0, this.center - this.fixedDelta);
    const right = Math.min(2, this.center + this.fixedDelta);
    const value = Math.sqrt(this.center);
    return Math.max(value - Math.sqrt(left), Math.sqrt(right) - value) * 1.05;
  }

  get delta(): number {
    if (this.fixed === 'delta') return this.fixedDelta;
    const a = this.center;
    const right = a * a + this.fixedEpsilon >= 4 ? 2 : Math.sqrt(a * a + this.fixedEpsilon) - a;
    const left = a * a <= this.fixedEpsilon ? 2 : a - Math.sqrt(a * a - this.fixedEpsilon);
    return 0.9 * Math.min(right, left);
  }

  ngAfterViewInit(): void {
    const canvas = this.canvas?.nativeElement;
    if (!canvas) return;
    this.resizeObserver = new ResizeObserver(() => this.draw());
    this.resizeObserver.observe(canvas);
    this.frameId = requestAnimationFrame(time => this.animate(time));
  }

  ngOnDestroy(): void {
    if (this.frameId !== undefined) cancelAnimationFrame(this.frameId);
    this.resizeObserver?.disconnect();
  }

  setFixed(mode: 'epsilon' | 'delta'): void {
    this.fixed = mode;
    this.draw();
  }

  toggleAnimation(): void {
    this.running = !this.running;
    this.previousTime = 0;
  }

  private animate(time: number): void {
    const elapsed = this.previousTime ? Math.min(time - this.previousTime, 50) : 0;
    this.previousTime = time;
    if (this.running) {
      this.center = (this.center + elapsed * 0.00018) % 2;
      this.draw();
    }
    this.frameId = requestAnimationFrame(nextTime => this.animate(nextTime));
  }

  private draw(): void {
    const canvas = this.canvas?.nativeElement;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const styles = getComputedStyle(canvas);
    const text = styles.getPropertyValue('--theme-text').trim() || '#e8f0ea';
    const muted = styles.getPropertyValue('--theme-muted').trim() || '#9fb2a5';
    const accent = styles.getPropertyValue('--theme-primary').trim() || '#7ee2a8';
    const left = 56;
    const right = rect.width - 26;
    const top = 18;
    const bottom = rect.height - 42;
    const px = (x: number) => left + (x / 2) * (right - left);
    const py = (y: number) => bottom - (y / 4.4) * (bottom - top);
    const f = (x: number) => this.fixed === 'epsilon' ? x * x : Math.sqrt(x);
    const limit = f(this.center);
    const lowerX = Math.max(0, this.center - this.delta);
    const upperX = Math.min(2, this.center + this.delta);

    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = 'rgba(101, 155, 228, 0.12)';
    ctx.fillRect(left, py(limit + this.epsilon), right - left,
      py(limit - this.epsilon) - py(limit + this.epsilon));
    ctx.fillStyle = 'rgba(126, 226, 168, 0.17)';
    ctx.fillRect(px(lowerX), top, px(upperX) - px(lowerX), bottom - top);

    ctx.strokeStyle = muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, bottom); ctx.lineTo(right, bottom);
    ctx.moveTo(left, top); ctx.lineTo(left, bottom);
    ctx.stroke();

    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#659be4';
    for (const y of [limit - this.epsilon, limit + this.epsilon]) {
      ctx.beginPath(); ctx.moveTo(left, py(y)); ctx.lineTo(right, py(y)); ctx.stroke();
    }
    ctx.strokeStyle = accent;
    for (const x of [lowerX, upperX]) {
      ctx.beginPath(); ctx.moveTo(px(x), top); ctx.lineTo(px(x), bottom); ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.strokeStyle = text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 200; i++) {
      const x = (i / 200) * 2;
      if (i === 0) ctx.moveTo(px(x), py(f(x)));
      else ctx.lineTo(px(x), py(f(x)));
    }
    ctx.stroke();

    ctx.font = '12px Arial';
    ctx.fillStyle = muted;
    ctx.fillText('x ∈ [0, 2]', right - 66, bottom + 20);
    ctx.fillText(this.functionLabel, left + 3, top + 12);
    ctx.fillText(`a = ${this.center.toFixed(2)}`, px(this.center) - 22, bottom + 20);
    ctx.fillStyle = '#659be4';
    ctx.fillText('ε · Y 軸', left + 5, Math.max(top + 30, py(limit + this.epsilon) - 7));
    ctx.fillStyle = accent;
    ctx.fillText('δ · X 軸', Math.max(left + 5, px(lowerX)), bottom - 8);
  }
}
