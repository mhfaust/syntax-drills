import { dueLabel, RESULT_LABEL, SCAFFOLD_LABEL, STAGE_LABEL } from '@/app/labels';
import { SkillLink } from '@/app/reference/SkillLink';
import styles from '@/app/summary/skillRecapTable.module.css';
import type { Performance } from '@/core/engine/fluency';
import type { NextStep, SkillOutcome, SkillRecap } from '@/core/engine/skillRecap';

/** A slow pass looks like any other: it's correct, only not fluent. */
const DOT: Record<Performance, string | undefined> = {
  fluent: styles.fluent,
  pass: styles.correct,
  slow: styles.correct,
  fail: styles.missed,
};

const OUTCOME: Record<SkillOutcome, string | undefined> = {
  mastered: styles.mastered,
  up: styles.up,
  steady: styles.steady,
  down: styles.down,
};

/** What the session did for each skill practiced. */
export function SkillRecapTable({ skills, now }: { skills: SkillRecap[]; now: Date }) {
  return (
    <section
      className={styles.card}
      aria-labelledby="skills-practiced"
    >
      <header className={styles.header}>
        <h2 id="skills-practiced">Skills practiced</h2>
        <span>
          {skills.length} {skills.length === 1 ? 'skill' : 'skills'}
        </span>
      </header>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col">Results</th>
            <th scope="col">Stage</th>
            <th scope="col">Next review</th>
          </tr>
        </thead>
        <tbody>
          {skills.map((s) => (
            <tr key={s.skillId}>
              <th scope="row">
                <SkillLink
                  skillId={s.skillId}
                  className={styles.name}
                />
                {s.next && <span className={styles.hint}>{nextStepText(s.next)}</span>}
              </th>
              <td className={styles.results}>
                <span
                  className={styles.dots}
                  role="img"
                  aria-label={s.results.map((r) => RESULT_LABEL[r]).join(', ')}
                >
                  {s.results.map((r, i) => (
                    <i
                      key={i}
                      className={DOT[r]}
                    />
                  ))}
                </span>
              </td>
              <td className={`${styles.stage} ${OUTCOME[s.outcome]}`}>
                {s.from !== s.to && (
                  <>
                    {STAGE_LABEL[s.from]} <span aria-hidden="true">→</span>
                    <span className="visually-hidden">to</span>{' '}
                  </>
                )}
                {STAGE_LABEL[s.to]}
              </td>
              <td className={styles.due}>
                {dueLabel(s.dueAt ? new Date(s.dueAt) : undefined, now)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p
        className={styles.legend}
        aria-hidden="true"
      >
        {(['fluent', 'pass', 'fail'] as const).map((r) => (
          <span key={r}>
            <i className={DOT[r]} /> {RESULT_LABEL[r]}
          </span>
        ))}
      </p>
    </section>
  );
}

function nextStepText(next: NextStep): string {
  switch (next.kind) {
    case 'promotion': {
      const level = SCAFFOLD_LABEL[next.to];
      return next.passes === 1 ?
          `1 more right first time to reach ${level}`
        : `${next.passes} in a row right first time to reach ${level}`;
    }
    case 'days':
      return `Fluent on ${next.done} of ${next.needed} days for mastery`;
    case 'variety':
      return 'Fluent on a different exercise for mastery';
    case 'recovery':
      return 'Get the next Write right to regain mastery';
  }
}
