import { AfterViewInit, Component, ElementRef, Input, OnDestroy, ViewChild } from '@angular/core';

interface SearchBox {
  x: number;
  y: number;
  delta: number;
  epsilon: number;
}

@Component({
  selector: 'app-epsilon-delta-visualizer',
  standalone: true,
  templateUrl: './epsilon-delta-visualizer.component.html',
  styleUrl: './epsilon-delta-visualizer.component.css',
})
export class EpsilonDeltaVisualizerComponent implements AfterViewInit, OnDestroy {
  @Input() caption = '';
  @ViewChild('canvas') private canvas?: ElementRef<HTMLCanvasElement>;

  private box: SearchBox = { x: 0.48, y: 0.5, delta: 0.16, epsilon: 0.14 };
  private from: SearchBox = { ...this.box };
  private to: SearchBox = this.randomBox();
  private progress = 0;
  private previousTime = 0;
  private frameId?: number;
  private resizeObserver?: ResizeObserver;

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

  private randomBox(): SearchBox {
    return {
      x: 0.28 + Math.random() * 0.44,
      y: 0.28 + Math.random() * 0.44,
      delta: 0.07 + Math.random() * 0.2,
      epsilon: 0.07 + Math.random() * 0.2,
    };
  }

  private animate(time: number): void {
    const elapsed = this.previousTime ? Math.min(time - this.previousTime, 50) : 0;
    this.previousTime = time;
    this.progress = Math.min(1, this.progress + elapsed / 1700);
    const t = this.progress * this.progress * (3 - 2 * this.progress);
    const between = (a: number, b: number) => a + (b - a) * t;
    this.box = {
      x: between(this.from.x, this.to.x),
      y: between(this.from.y, this.to.y),
      delta: between(this.from.delta, this.to.delta),
      epsilon: between(this.from.epsilon, this.to.epsilon),
    };
    this.draw();
    if (this.progress === 1) {
      this.from = { ...this.to };
      this.to = this.randomBox();
      this.progress = 0;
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
    const left = 48;
    const right = rect.width - 20;
    const top = 22;
    const bottom = rect.height - 38;
    const x = (value: number) => left + value * (right - left);
    const y = (value: number) => bottom - value * (bottom - top);
    const cx = x(this.box.x);
    const cy = y(this.box.y);
    const x0 = x(this.box.x - this.box.delta);
    const x1 = x(this.box.x + this.box.delta);
    const y0 = y(this.box.y + this.box.epsilon);
    const y1 = y(this.box.y - this.box.epsilon);

    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = 'rgba(101, 155, 228, 0.11)';
    ctx.fillRect(left, y0, right - left, y1 - y0);
    ctx.fillStyle = 'rgba(126, 226, 168, 0.11)';
    ctx.fillRect(x0, top, x1 - x0, bottom - top);
    ctx.fillStyle = 'rgba(126, 226, 168, 0.25)';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

    ctx.strokeStyle = muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.fillStyle = muted;
    ctx.beginPath();
    ctx.moveTo(left, top - 6); ctx.lineTo(left - 4, top + 3); ctx.lineTo(left + 4, top + 3);
    ctx.moveTo(right + 6, bottom); ctx.lineTo(right - 3, bottom - 4); ctx.lineTo(right - 3, bottom + 4);
    ctx.fill();

    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = '#659be4';
    for (const edge of [y0, y1]) {
      ctx.beginPath(); ctx.moveTo(left, edge); ctx.lineTo(right, edge); ctx.stroke();
    }
    ctx.strokeStyle = accent;
    for (const edge of [x0, x1]) {
      ctx.beginPath(); ctx.moveTo(edge, top); ctx.lineTo(edge, bottom); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = text;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = text;
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

    ctx.font = 'bold 13px Arial';
    ctx.fillStyle = accent;
    ctx.fillText('δ', Math.min(x1 + 7, right - 16), cy + 4);
    ctx.fillStyle = '#659be4';
    ctx.fillText('ε', cx + 6, Math.max(y0 - 7, top + 14));
    ctx.fillStyle = text;
    ctx.fillText('δ  ·  X 軸搜尋範圍', Math.max(left, (left + right) / 2 - 62), rect.height - 9);
    ctx.save();
    ctx.translate(17, (top + bottom) / 2 + 57);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('ε  ·  Y 軸搜尋範圍', 0, 0);
    ctx.restore();
  }
}
