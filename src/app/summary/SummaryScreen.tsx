import { clockTime, errorLabel } from '@/app/labels';
import { SkillLink } from '@/app/reference/SkillLink';
import { useServices } from '@/app/services';
import { SkillRecapTable } from '@/app/summary/SkillRecapTable';
import styles from '@/app/summary/summary.module.css';
import type { SessionSummary } from '@/core/engine/summary';
import type { SkillId } from '@/core/model/ids';

const RING_RADIUS = 62;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function SummaryScreen({ summary, onDone }: { summary: SessionSummary; onDone(): void }) {
  const { clock } = useServices();
  const scored = summary.passed + summary.failed;
  const placement = summary.mode === 'placement';
  const fluentPct = Math.round(summary.fluentRate * 100);

  return (
    <main className={styles.screen}>
      <div className={styles.hero}>
        <svg
          className={styles.ring}
          role="img"
          aria-label={scored > 0 ? `${fluentPct}% fluent` : 'No scored exercises'}
          width="148"
          height="148"
          viewBox="0 0 148 148"
        >
          <circle
            className={styles.ringTrack}
            cx="74"
            cy="74"
            r={RING_RADIUS}
          />
          {scored > 0 && fluentPct > 0 && (
            <circle
              className={styles.ringFill}
              cx="74"
              cy="74"
              r={RING_RADIUS}
              strokeDasharray={`${summary.fluentRate * RING_LENGTH} ${RING_LENGTH}`}
              transform="rotate(-90 74 74)"
            />
          )}
          <text
            className={styles.ringValue}
            x="74"
            y="80"
          >
            {scored > 0 ? `${fluentPct}%` : '—'}
          </text>
          <text
            className={styles.ringLabel}
            x="74"
            y="102"
          >
            fluent
          </text>
        </svg>
        <div className={styles.heading}>
          <span className={styles.eyebrow}>
            {placement ? '// placement complete' : '// session complete'}
          </span>
          <h1>{placement ? 'Placement done' : 'Session done'}</h1>
          <p>
            {summary.exercises} {summary.exercises === 1 ? 'exercise' : 'exercises'} in{' '}
            {clockTime(summary.durationMs)}.
          </p>
          {placement && <p>{placementOutcome(summary)}</p>}
        </div>
      </div>

      <section
        className={styles.stats}
        aria-label="Results"
      >
        <div className={styles.stat}>
          <span>Exercises</span>
          <strong>{summary.exercises}</strong>
        </div>
        <div className={styles.stat}>
          <span>Correct</span>
          <strong>
            {summary.passed} <small>/ {scored}</small>
          </strong>
        </div>
        <div className={`${styles.stat} ${styles.statAccent}`}>
          <span>Fluent</span>
          <strong>
            {summary.fluent} <small>/ {scored}</small>
          </strong>
        </div>
      </section>

      {/* A placement test can settle dozens of skills at once, so it only lists their names. */}
      {!placement && summary.skills.length > 0 && (
        <SkillRecapTable
          skills={summary.skills}
          now={clock.now()}
        />
      )}

      <dl className={styles.list}>
        <div className={styles.row}>
          <dt>Slowest skill</dt>
          <dd className={styles.code}>
            {summary.slowestSkillId ?
              <SkillLink skillId={summary.slowestSkillId} />
            : '—'}
          </dd>
        </div>
        <div className={styles.row}>
          <dt>Most common error</dt>
          <dd>
            {summary.topErrorClass ?
              <span className={styles.errorChip}>{errorLabel(summary.topErrorClass)}</span>
            : 'none'}
          </dd>
        </div>
        {placement && (
          <>
            <SkillsRow
              label="Marked as known"
              skillIds={summary.newSkillIds}
              chip={styles.learningChip}
            />
            <SkillsRow
              label="Not known yet"
              skillIds={summary.missedPlacementSkillIds}
              chip={styles.missedChip}
            />
            <SkillsRow
              label="Mastered"
              skillIds={summary.masteredSkillIds}
              chip={styles.masteredChip}
            />
          </>
        )}
      </dl>

      <div>
        <button
          className="primary large"
          autoFocus
          onClick={onDone}
        >
          Done <kbd>↵</kbd>
        </button>
      </div>
    </main>
  );
}

/** What the test decided, in a sentence. The skills themselves are listed below it. */
function placementOutcome(summary: SessionSummary): string {
  if (summary.exercises === 0) {
    return 'No skills were tested, so nothing changed.';
  }
  if (summary.newSkillIds.length === 0) {
    return "You'll learn each new skill from the start.";
  }
  return "You'll review the skills you know, and learn any others from the start.";
}

type SkillsRowProps = { label: string; skillIds: SkillId[]; chip: string | undefined };

function SkillsRow({ label, skillIds, chip }: SkillsRowProps) {
  if (skillIds.length === 0) {
    return null;
  }
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd className={styles.chips}>
        {skillIds.map((id) => (
          <SkillLink
            key={id}
            skillId={id}
            className={chip}
          />
        ))}
      </dd>
    </div>
  );
}
