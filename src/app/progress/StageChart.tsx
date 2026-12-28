import { useState } from 'react';
import { shortDate, STAGE_LABEL } from '@/app/labels';
import {
  countTicks,
  Legend,
  pickTicks,
  Tooltip,
  TooltipRow,
  useWidth,
} from '@/app/progress/chartParts';
import styles from '@/app/progress/progress.module.css';
import type { Stage } from '@/core/engine/learnerState';
import type { DayStages } from '@/core/engine/progress';

/** Bottom of the stack first, so progress reads as the colored bands rising. */
const STACK: Stage[] = ['mastered', 'compose', 'fill', 'copy', 'new'];

export const STAGE_COLOR: Record<Stage, string> = {
  mastered: 'var(--mastered)',
  compose: 'var(--learning)',
  fill: 'color-mix(in oklab, var(--learning) 72%, var(--surface))',
  copy: 'color-mix(in oklab, var(--learning) 46%, var(--surface))',
  new: 'var(--track)',
};

const HEIGHT = 260;
const PAD = { top: 8, right: 8, bottom: 28, left: 36 };

/** Stacked area: how many skills were at each stage at the end of each day. */
export function StageChart({ days, total }: { days: DayStages[]; total: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  /* A single day still gets a band across the whole width. */
  const series = days.length === 1 ? [days[0]!, days[0]!] : days;
  const xAt = (i: number) => PAD.left + (series.length > 1 ? (i / (series.length - 1)) * plotW : 0);
  const yAt = (count: number) => PAD.top + plotH - (total ? (count / total) * plotH : 0);
  const dayIndexAt = (i: number) => (days.length === 1 ? 0 : i);

  /* Cumulative boundaries: bounds[k][i] is the top of band k at point i. */
  const bounds: number[][] = [];
  let running = series.map(() => 0);
  for (const stage of STACK) {
    running = running.map((r, i) => r + series[i]!.counts[stage]);
    bounds.push(running);
  }
  const bandPath = (k: number) => {
    const top = bounds[k]!;
    const bottom = k > 0 ? bounds[k - 1]! : series.map(() => 0);
    const upper = top.map((c, i) => `${i ? 'L' : 'M'}${xAt(i)},${yAt(c)}`).join(' ');
    const lower = bottom
      .map((c, i) => [i, c] as const)
      .reverse()
      .map(([i, c]) => `L${xAt(i)},${yAt(c)}`)
      .join(' ');
    return `${upper} ${lower} Z`;
  };

  const xTicks = pickTicks(days.length, Math.max(2, Math.floor(plotW / 90)));
  const hovered = hover === null ? null : days[hover];
  const hoverX =
    hover === null ? 0
    : days.length === 1 ? PAD.left + plotW / 2
    : xAt(hover);

  function onPointer(clientX: number, rect: DOMRect) {
    if (days.length === 0 || plotW <= 0) {
      return;
    }
    const ratio = (clientX - rect.left - PAD.left) / plotW;
    setHover(Math.min(days.length - 1, Math.max(0, Math.round(ratio * (days.length - 1)))));
  }

  return (
    <div className={styles.chartBlock}>
      <Legend
        items={[...STACK].reverse().map((s) => ({ label: STAGE_LABEL[s], color: STAGE_COLOR[s] }))}
      />
      <div
        ref={ref}
        className={styles.plot}
      >
        {width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={describe(days, total)}
            tabIndex={0}
            onPointerMove={(e) => onPointer(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') {
                return;
              }
              e.preventDefault();
              const step = e.key === 'ArrowLeft' ? -1 : 1;
              setHover((h) =>
                Math.min(days.length - 1, Math.max(0, (h ?? days.length - 1) + step)),
              );
            }}
          >
            {countTicks(total)
              .filter((t) => t <= total)
              .map((t) => (
                <g key={t}>
                  <line
                    className={styles.grid}
                    x1={PAD.left}
                    x2={PAD.left + plotW}
                    y1={yAt(t)}
                    y2={yAt(t)}
                  />
                  <text
                    className={styles.axisText}
                    x={PAD.left - 8}
                    y={yAt(t) + 4}
                    textAnchor="end"
                  >
                    {t}
                  </text>
                </g>
              ))}
            {STACK.map((stage, k) => (
              <path
                key={stage}
                d={bandPath(k)}
                fill={STAGE_COLOR[stage]}
                className={styles.band}
              />
            ))}
            {xTicks.map((i) => (
              <text
                key={i}
                className={styles.axisText}
                x={days.length === 1 ? PAD.left + plotW / 2 : xAt(i)}
                y={HEIGHT - 8}
                textAnchor={
                  days.length === 1 ? 'middle'
                  : i === 0 ?
                    'start'
                  : i === days.length - 1 ?
                    'end'
                  : 'middle'
                }
              >
                {shortDate(days[dayIndexAt(i)]!.day)}
              </text>
            ))}
            {hovered && (
              <line
                className={styles.crosshair}
                x1={hoverX}
                x2={hoverX}
                y1={PAD.top}
                y2={PAD.top + plotH}
              />
            )}
          </svg>
        )}
        {hovered && (
          <Tooltip
            x={hoverX}
            width={width}
          >
            <div className={styles.tooltipTitle}>{shortDate(hovered.day)}</div>
            {[...STACK].reverse().map((s) => (
              <TooltipRow
                key={s}
                swatch={STAGE_COLOR[s]}
                value={hovered.counts[s]}
                label={STAGE_LABEL[s]}
              />
            ))}
          </Tooltip>
        )}
      </div>
      <details className={styles.dataTable}>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th>Day</th>
              {[...STACK].reverse().map((s) => (
                <th key={s}>{STAGE_LABEL[s]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day}>
                <td>{shortDate(d.day)}</td>
                {[...STACK].reverse().map((s) => (
                  <td key={s}>{d.counts[s]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function describe(days: DayStages[], total: number): string {
  const last = days.at(-1);
  if (!last) {
    return 'No history yet';
  }
  const learning = last.counts.copy + last.counts.fill + last.counts.compose;
  return `Skills by stage from ${shortDate(days[0]!.day)} to ${shortDate(last.day)}. Now ${last.counts.mastered} of ${total} mastered, ${learning} learning, ${last.counts.new} not started. Use arrow keys for each day.`;
}
