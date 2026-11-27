export function observeEmbedSize(): () => void {
  const params = new URLSearchParams(window.location.search);
  if (window.parent === window || params.get('embed') !== '1') return () => undefined;

  let parentOrigin: string;
  try {
    const url = new URL(params.get('parentOrigin') || '');
    if (!['http:', 'https:'].includes(url.protocol)) return () => undefined;
    parentOrigin = url.origin;
  } catch {
    return () => undefined;
  }

  let previousHeight = 0;
  let pendingFrame = 0;
  const report = () => {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = requestAnimationFrame(() => {
      const height = Math.ceil(document.body.getBoundingClientRect().height);
      if (height === previousHeight || height < 1) return;
      previousHeight = height;
      window.parent.postMessage({ type: 'eden:subject:resize', version: 1, height }, parentOrigin);
    });
  };
  const observer = new ResizeObserver(report);
  observer.observe(document.body);
  report();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(pendingFrame);
  };
}
