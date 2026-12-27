import { Link } from '@tanstack/react-router';
import styles from '@/app/home/home.module.css';
import { STAGE_LABEL, STATUS_LABEL } from '@/app/labels';
import { SkillLink } from '@/app/reference/SkillLink';
import { useServices } from '@/app/services';
import type { LearnerState, SkillStatus } from '@/core/engine/learnerState';

const LEGEND: { status: SkillStatus; label: string }[] = [
  { status: 'mastered', label: STATUS_LABEL.mastered },
  { status: 'learning', label: STATUS_LABEL.learning },
  { status: 'new', label: STAGE_LABEL.new },
];

/** Every skill in the language by area, colored by status. Details are on the Skills screen. */
export function SkillMap({ state }: { state: LearnerState }) {
  const { content } = useServices();
  const areas = [...new Set(content.skills.map((s) => s.group))];
  const firstRun = state.attemptCount === 0;

  return (
    <section
      className={styles.map}
      aria-labelledby="map-title"
    >
      <div className={styles.mapHead}>
        <h2 id="map-title">{firstRun ? "What you'll cover" : 'Skill map'}</h2>
        <Link
          to="/lang/$lang/skills"
          params={{ lang: content.languageId }}
          className="button link"
        >
          All skills →
        </Link>
      </div>
      <dl className={styles.areas}>
        {areas.map((area) => (
          <Area
            key={area}
            area={area}
            state={state}
          />
        ))}
      </dl>
      {!firstRun && (
        <ul
          className={styles.legend}
          aria-label="Colors"
        >
          {LEGEND.map(({ status, label }) => (
            <li
              key={status}
              className={`${styles.chip} ${styles[status]}`}
            >
              {label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Area({ area, state }: { area: string; state: LearnerState }) {
  const { content } = useServices();
  return (
    <>
      <dt>{area}</dt>
      <dd>
        <ul className={styles.skills}>
          {content.skills
            .filter((s) => s.group === area)
            .map((skill) => {
              const { status } = state.skills.get(skill.id)!;
              return (
                <li key={skill.id}>
                  <SkillLink
                    skillId={skill.id}
                    className={`${styles.chip} ${styles[status]}`}
                  />
                  {status !== 'new' && (
                    <span className="visually-hidden">{STATUS_LABEL[status]}</span>
                  )}
                </li>
              );
            })}
        </ul>
      </dd>
    </>
  );
}
