import styles from '@/app/home/home.module.css';
import { SampleCode } from '@/app/home/SampleCode';
import { dueLabel, SCAFFOLD_LABEL } from '@/app/labels';
import { SkillLink } from '@/app/reference/SkillLink';
import type { ScheduledSkill } from '@/core/engine/languageSummary';
import type { Skill } from '@/core/model/content';

type Props = {
  /** Soonest review first. */
  scheduled: ScheduledSkill[];
  /** Left out when no new skill can start today. */
  newSkill: Skill | undefined;
  now: Date;
  onStartSession(): void;
};

const REVIEWS_SHOWN = 5;

/** What a session started now would cover: the reviews due, or the next ones, and a new skill. */
export function TodayPanel({ scheduled, newSkill, now, onStartSession }: Props) {
  const due = scheduled.filter(({ skill }) => skill.card.dueAt <= now);
  const reviews = due.length > 0 ? due : scheduled;
  const moreDue = due.length - REVIEWS_SHOWN;

  return (
    <section
      className={`${styles.card} ${styles.today}`}
      aria-label="Today"
    >
      <div className={styles.columns}>
        {reviews.length > 0 && (
          <div>
            <h2>{due.length > 0 ? 'Due today' : 'Next reviews'}</h2>
            <ul className={styles.reviews}>
              {reviews.slice(0, REVIEWS_SHOWN).map(({ def, skill }) => (
                <li key={def.id}>
                  <SkillLink
                    skillId={def.id}
                    className={styles.reviewName}
                  />
                  <span>{SCAFFOLD_LABEL[skill.scaffold]}</span>
                  {due.length === 0 && <span>{dueLabel(skill.card.dueAt, now)}</span>}
                </li>
              ))}
            </ul>
            {moreDue > 0 && <p>And {moreDue} more</p>}
          </div>
        )}
        {newSkill && (
          <div>
            <h2>
              Next new skill:{' '}
              <SkillLink
                skillId={newSkill.id}
                className={styles.newSkillName}
              />
            </h2>
            <SampleCode skill={newSkill} />
            {due.length > 0 && <p>Starts when your reviews are done.</p>}
          </div>
        )}
      </div>
      <button
        className="primary large"
        autoFocus
        onClick={onStartSession}
      >
        Start a session <kbd>↵</kbd>
      </button>
    </section>
  );
}
