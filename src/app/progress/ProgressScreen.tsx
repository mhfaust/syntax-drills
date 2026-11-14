import { useEffect, useState } from 'react';
import { AppHeader } from '@/app/header/AppHeader';
import styles from '@/app/progress/progress.module.css';
import { SessionChart } from '@/app/progress/SessionChart';
import { SpeedTable } from '@/app/progress/SpeedTable';
import { StageChart } from '@/app/progress/StageChart';
import { useServices } from '@/app/services';
import type { LearnerHandle } from '@/app/useLearner';
import { buildProgress, localDay, type Progress } from '@/core/engine/progress';

type Props = {
  learner: LearnerHandle;
};

/** Sessions shown in the per-session chart, most recent. */
const RECENT_SESSIONS = 30;

export function ProgressScreen({ learner }: Props) {
  const { attempts, engine, learner: who, content, clock } = useServices();
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    let current = true;
    void attempts.list(who.id, content.languageId).then((log) => {
      if (!current) {
        return;
      }
      setProgress(
        buildProgress(engine, log, {
          dayOf: localDay,
          today: localDay(clock.now().toISOString()),
        }),
      );
    });
    return () => {
      current = false;
    };
  }, [attempts, engine, who.id, content.languageId, clock, learner.version]);

  const total = content.skills.length;
  const sessions = progress?.sessions.slice(-RECENT_SESSIONS) ?? [];
  const latest = progress?.days.at(-1)?.counts;

  return (
    <div className={styles.page}>
      <AppHeader />

      <main className={styles.main}>
        <div className={styles.title}>
          <h1>Progress</h1>
          <p>
            {!progress ?
              ' '
            : latest ?
              `${latest.mastered} of ${total} skills mastered over ${progress!.days.length} ${progress!.days.length === 1 ? 'day' : 'days'} and ${progress!.sessions.length} ${progress!.sessions.length === 1 ? 'session' : 'sessions'}.`
            : 'Your progress shows up here once you have practiced.'}
          </p>
        </div>

        {progress && progress.days.length > 0 && (
          <>
            <section className={styles.section}>
              <div className={styles.sectionHead}>
                <h2>Skills by stage</h2>
                <span>At the end of each day</span>
              </div>
              <div className={styles.card}>
                <StageChart
                  days={progress.days}
                  total={total}
                />
              </div>
            </section>

            {sessions.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHead}>
                  <h2>Sessions</h2>
                  <span>
                    {progress.sessions.length > RECENT_SESSIONS ? `Last ${RECENT_SESSIONS}, ` : ''}
                    exercises per session, warm-ups excluded
                  </span>
                </div>
                <div className={styles.card}>
                  <SessionChart sessions={sessions} />
                </div>
              </section>
            )}

            {progress.speeds.length > 0 && (
              <section className={styles.section}>
                <div className={styles.sectionHead}>
                  <h2>Speed</h2>
                  <span>
                    Time on passed write exercises as a multiple of the target time; 1.0× or less is
                    on target
                  </span>
                </div>
                <SpeedTable speeds={progress.speeds} />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
