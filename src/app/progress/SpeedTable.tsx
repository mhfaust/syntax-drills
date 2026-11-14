import styles from '@/app/progress/progress.module.css';
import { SkillLink } from '@/app/reference/SkillLink';
import type { SkillSpeed } from '@/core/engine/progress';

const SPARK_W = 160;
const SPARK_H = 36;
const SPARK_PAD = 5;
/** Most recent attempts drawn in each trend line. */
const SPARK_POINTS = 12;
/** Ratios above this are drawn at the top edge, so one bad attempt doesn't flatten the rest. */
const RATIO_CAP = 3;

/** Per skill: time on passed compose attempts as a multiple of the target, over time. */
export function SpeedTable({ speeds }: { speeds: SkillSpeed[] }) {
  return (
    <div className={styles.card}>
      <table className={styles.speedTable}>
        <thead>
          <tr>
            <th>Skill</th>
            <th>Recent attempts</th>
            <th>Latest</th>
            <th>Best</th>
            <th>Attempts</th>
          </tr>
        </thead>
        <tbody>
          {speeds.map((speed) => {
            const latest = speed.points.at(-1)?.ratio;
            const best =
              speed.points.length ? Math.min(...speed.points.map((p) => p.ratio)) : undefined;
            const attempts = speed.points.length + speed.failed;
            return (
              <tr key={speed.skillId}>
                <td className={styles.skillName}>
                  <SkillLink skillId={speed.skillId} />
                </td>
                <td>
                  <Sparkline ratios={speed.points.slice(-SPARK_POINTS).map((p) => p.ratio)} />
                </td>
                <td
                  className={latest !== undefined && latest <= 1 ? styles.underTarget : undefined}
                >
                  {formatRatio(latest)}
                </td>
                <td>{formatRatio(best)}</td>
                <td>
                  {attempts}
                  {speed.failed > 0 && (
                    <span className={styles.missed}> · {speed.failed} missed</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Sparkline({ ratios }: { ratios: number[] }) {
  if (ratios.length === 0) {
    return <span className={styles.missed}>No passes yet</span>;
  }
  const top = Math.min(RATIO_CAP, Math.max(2, ...ratios));
  const xAt = (i: number) =>
    SPARK_PAD +
    (ratios.length > 1 ?
      (i / (ratios.length - 1)) * (SPARK_W - 2 * SPARK_PAD)
    : (SPARK_W - 2 * SPARK_PAD) / 2);
  const yAt = (r: number) => SPARK_PAD + (1 - Math.min(r, top) / top) * (SPARK_H - 2 * SPARK_PAD);
  const line = ratios.map((r, i) => `${i ? 'L' : 'M'}${xAt(i)},${yAt(r)}`).join(' ');
  const last = ratios.length - 1;

  return (
    <svg
      className={styles.sparkline}
      width={SPARK_W}
      height={SPARK_H}
      role="img"
      aria-label={`Last ${ratios.length}: ${ratios.map((r) => formatRatio(r)).join(', ')}`}
    >
      <line
        className={styles.targetLine}
        x1={0}
        x2={SPARK_W}
        y1={yAt(1)}
        y2={yAt(1)}
      />
      {ratios.length > 1 && (
        <path
          className={styles.sparkPath}
          d={line}
        />
      )}
      <circle
        className={styles.sparkDot}
        cx={xAt(last)}
        cy={yAt(ratios[last]!)}
        r={4}
      />
    </svg>
  );
}

function formatRatio(ratio: number | undefined): string {
  return ratio === undefined ? '—' : `${ratio.toFixed(1)}×`;
}
