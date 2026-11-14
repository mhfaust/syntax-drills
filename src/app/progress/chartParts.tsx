import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import styles from '@/app/progress/progress.module.css';

/** Tracks an element's content width, so charts can draw at real pixel size. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setWidth(Math.floor(entry.contentRect.width));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round numbers for a count axis: about four steps from 0 to at least `max`. */
export function countTicks(max: number): number[] {
  if (max <= 0) {
    return [0];
  }
  const rough = max / 4;
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s >= rough) ?? Math.ceil(rough);
  const ticks: number[] = [];
  for (let t = 0; t < max + step; t += step) {
    ticks.push(t);
  }
  return ticks;
}

/** Evenly spaced indexes from 0 to count - 1, at most `max` of them, ends included. */
export function pickTicks(count: number, max: number): number[] {
  if (count === 0) {
    return [];
  }
  if (count === 1) {
    return [0];
  }
  const n = Math.min(count, max);
  return [...new Set(Array.from({ length: n }, (_, k) => Math.round((k * (count - 1)) / (n - 1))))];
}

/** Path for a column with 4px rounded top corners and a square base. */
export function columnPath(x: number, y: number, width: number, height: number, rounded: boolean) {
  const r = rounded ? Math.min(4, width / 2, height) : 0;
  return [
    `M${x},${y + height}`,
    `V${y + r}`,
    r ? `Q${x},${y} ${x + r},${y}` : '',
    `H${x + width - r}`,
    r ? `Q${x + width},${y} ${x + width},${y + r}` : '',
    `V${y + height}`,
    'Z',
  ].join(' ');
}

/** Hover readout, placed beside x and kept inside the chart. */
export function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const flip = x > width / 2;
  return (
    <div
      className={styles.tooltip}
      style={flip ? { right: width - x + 12 } : { left: x + 12 }}
      role="presentation"
    >
      {children}
    </div>
  );
}

export function TooltipRow({
  swatch,
  value,
  label,
}: {
  swatch: string;
  value: ReactNode;
  label: string;
}) {
  return (
    <div className={styles.tooltipRow}>
      <span
        className={styles.key}
        style={{ background: swatch }}
      />
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className={styles.legend}>
      {items.map((item) => (
        <li key={item.label}>
          <span
            className={styles.swatch}
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
