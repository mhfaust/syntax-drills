import { useState } from 'react';
import { shortDate } from '@/app/labels';
import {
  columnPath,
  countTicks,
  Legend,
  pickTicks,
  Tooltip,
  TooltipRow,
  useWidth,
} from '@/app/progress/chartParts';
import styles from '@/app/progress/progress.module.css';
import type { SessionPoint } from '@/core/engine/progress';

const HEIGHT = 200;
const PAD = { top: 8, right: 8, bottom: 28, left: 36 };
const MAX_BAR = 24;
const GAP = 2;

const FLUENT_COLOR = 'var(--accent)';
const OTHER_COLOR = 'var(--border-strong)';

/** One column per session: its scored exercises, the fluent ones at the bottom. */
export function SessionChart({ sessions }: { sessions: SessionPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const ticks = countTicks(Math.max(...sessions.map((s) => s.exercises), 1));
  const top = ticks.at(-1)!;
  const yAt = (n: number) => PAD.top + plotH - (n / top) * plotH;
  const band = sessions.length ? plotW / sessions.length : 0;
  const barW = Math.max(2, Math.min(MAX_BAR, band - 4));
  const xAt = (i: number) => PAD.left + band * i + (band - barW) / 2;
  const hovered = hover === null ? null : sessions[hover];

  return (
    <div className={styles.chartBlock}>
      <Legend
        items={[
          { label: 'Fluent', color: FLUENT_COLOR },
          { label: 'Slow or missed', color: OTHER_COLOR },
        ]}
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
            aria-label={describe(sessions)}
            onPointerLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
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
            {sessions.map((s, i) => {
              const x = xAt(i);
              const other = s.exercises - s.fluent;
              const fluentTop = yAt(s.fluent);
              const fluentH = yAt(0) - fluentTop;
              const otherTop = yAt(s.exercises);
              const otherH = Math.max(0, fluentTop - otherTop - (s.fluent ? GAP : 0));
              const active = hover === i;
              return (
                <g
                  key={s.sessionId}
                  className={active ? styles.columnActive : styles.column}
                  tabIndex={0}
                  aria-label={sessionLabel(s)}
                  onPointerEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                >
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.top}
                    width={band}
                    height={plotH}
                    fill="transparent"
                  />
                  {s.fluent > 0 && (
                    <path
                      d={columnPath(x, fluentTop, barW, fluentH, other === 0)}
                      fill={FLUENT_COLOR}
                    />
                  )}
                  {other > 0 && (
                    <path
                      d={columnPath(x, otherTop, barW, otherH, true)}
                      fill={OTHER_COLOR}
                    />
                  )}
                </g>
              );
            })}
            {pickTicks(sessions.length, Math.max(2, Math.floor(plotW / 70))).map((i) => (
              <text
                key={i}
                className={styles.axisText}
                x={xAt(i) + barW / 2}
                y={HEIGHT - 8}
                textAnchor="middle"
              >
                {shortDate(sessions[i]!.day)}
              </text>
            ))}
          </svg>
        )}
        {hovered && (
          <Tooltip
            x={xAt(hover!) + barW / 2}
            width={width}
          >
            <div className={styles.tooltipTitle}>
              {shortDate(hovered.day)}
              {hovered.placement && <span className={styles.tag}>Placement</span>}
            </div>
            <TooltipRow
              swatch={FLUENT_COLOR}
              value={hovered.fluent}
              label="Fluent"
            />
            <TooltipRow
              swatch={OTHER_COLOR}
              value={hovered.exercises - hovered.fluent}
              label="Slow or missed"
            />
            <div className={styles.tooltipFoot}>{Math.round(hovered.fluentRate * 100)}% fluent</div>
          </Tooltip>
        )}
      </div>
      <details className={styles.dataTable}>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th>Session</th>
              <th>Exercises</th>
              <th>Fluent</th>
              <th>Fluent rate</th>
            </tr>
          </thead>
          <tbody>
            {[...sessions].reverse().map((s) => (
              <tr key={s.sessionId}>
                <td>
                  {shortDate(s.day)}
                  {s.placement ? ' (placement)' : ''}
                </td>
                <td>{s.exercises}</td>
                <td>{s.fluent}</td>
                <td>{Math.round(s.fluentRate * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function sessionLabel(s: SessionPoint): string {
  return `${shortDate(s.day)}${s.placement ? ', placement' : ''}: ${s.fluent} of ${s.exercises} fluent`;
}

function describe(sessions: SessionPoint[]): string {
  if (sessions.length === 0) {
    return 'No sessions yet';
  }
  const avg = sessions.reduce((sum, s) => sum + s.fluentRate, 0) / sessions.length;
  return `Exercises per session for the last ${sessions.length} sessions, averaging ${Math.round(avg * 100)}% fluent.`;
}
