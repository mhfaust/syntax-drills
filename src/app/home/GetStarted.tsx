import styles from '@/app/home/home.module.css';
import { SampleCode } from '@/app/home/SampleCode';
import { useServices } from '@/app/services';
import type { Skill } from '@/core/model/content';

type Props = {
  firstSkill: Skill | undefined;
  onStartPlacement(): void;
  onStartSession(): void;
};

/** The two ways into a language nobody has practiced here yet. */
export function GetStarted({ firstSkill, onStartPlacement, onStartSession }: Props) {
  const { content } = useServices();
  return (
    <div className={styles.columns}>
      <section className={`${styles.card} ${styles.option}`}>
        <h2>I know some {content.languageName}</h2>
        <p>
          Up to 15 exercises, hardest first. Pass one and the skills it builds on are marked as
          known too.
        </p>
        <button
          className="primary"
          onClick={onStartPlacement}
        >
          Take the placement test
        </button>
      </section>
      <section className={`${styles.card} ${styles.option}`}>
        <h2>I'm starting fresh</h2>
        {firstSkill && (
          <>
            <p>Your first skill: {firstSkill.name}</p>
            <SampleCode skill={firstSkill} />
          </>
        )}
        <button onClick={onStartSession}>
          {firstSkill ? `Start with ${firstSkill.name}` : 'Start a session'}
        </button>
      </section>
    </div>
  );
}
