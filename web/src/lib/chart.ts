import { useEffect, useRef, useState } from "react";

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 600, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setSize({ width: Math.max(120, r.width), height: r.height });
    });
    ro.observe(el);
    setSize({ width: Math.max(120, el.clientWidth), height: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  return { ref, ...size };
}

export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [min];
  const span = max - min;
  const raw = span / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const start = Math.ceil(min / step) * step;
  const out: number[] = [];
  for (let v = start; v <= max + step * 0.001; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

export function linePath(points: { x: number; y: number }[]): string {
  return points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

export function areaPath(points: { x: number; y: number }[], baseY: number): string {
  if (!points.length) return "";
  const line = linePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L${last.x.toFixed(2)},${baseY.toFixed(2)} L${first.x.toFixed(2)},${baseY.toFixed(2)} Z`;
}

export function fmtAxis(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 100000) return `${(n / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${(n / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
  if (abs >= 100) return n.toFixed(0);
  if (abs >= 10) return n.toFixed(1);
  return n.toFixed(2);
}

export function ma(bars: { c: number }[], period: number, idx: number): number | null {
  if (idx + 1 < period) return null;
  let s = 0;
  for (let i = idx - period + 1; i <= idx; i++) s += bars[i].c;
  return s / period;
}


/** Aggregate daily bars into weekly/monthly candles for long ranges. */
export function aggregateBars<T extends { d: string; o: number; h: number; l: number; c: number; v: number }>(
  bars: T[],
  bucket: number,
): (T & { srcIdx: number })[] {
  if (bucket <= 1) return bars.map((b, i) => ({ ...b, srcIdx: i }));
  const out: (T & { srcIdx: number })[] = [];
  for (let i = 0; i < bars.length; i += bucket) {
    const slice = bars.slice(i, i + bucket);
    if (!slice.length) continue;
    const last = slice[slice.length - 1];
    out.push({
      ...last,
      d: last.d,
      o: slice[0].o,
      h: Math.max(...slice.map((b) => b.h)),
      l: Math.min(...slice.map((b) => b.l)),
      c: last.c,
      v: slice.reduce((a, b) => a + b.v, 0),
      srcIdx: i + slice.length - 1,
    });
  }
  return out;
}
