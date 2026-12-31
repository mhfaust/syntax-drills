import { useState } from 'react';
import { GetStarted } from '@/app/home/GetStarted';
import styles from '@/app/home/home.module.css';
import { SessionOptionsDialog } from '@/app/home/SessionOptionsDialog';
import { SessionPlan } from '@/app/home/SessionPlan';
import { SkillMap } from '@/app/home/SkillMap';
import { TodayPanel } from '@/app/home/TodayPanel';
import { LANGUAGE_INTROS } from '@/app/landing/languageIntros';
import { LanguagePage } from '@/app/page/Page';
import { useServices } from '@/app/services';
import { Tag } from '@/app/ui/Tag';
import type { LearnerHandle } from '@/app/useLearner';
import { scheduledSkills, summarizeLanguage } from '@/core/engine/languageSummary';
import { nextNewSkill } from '@/core/engine/selection';

type Props = {
  learner: LearnerHandle;
  onStartPlacement(): void;
};

export function HomeScreen({ learner, onStartPlacement }: Props) {
  const { clock, content } = useServices();
  const [choosingOptions, setChoosingOptions] = useState(false);
  const state = learner.state;
  if (!state) {
    return null;
  }

  const now = clock.now();
  const summary = summarizeLanguage(state, content, now);
  const firstRun = state.attemptCount === 0;
  const intro = LANGUAGE_INTROS[content.languageId];
  const newSkillId = nextNewSkill(state, content, now)?.skillId;
  const newSkill = content.skills.find((s) => s.id === newSkillId);
  const counts = [
    summary.learning > 0 && `${summary.learning} learning`,
    summary.mastered > 0 && `${summary.mastered} mastered`,
    summary.notStarted > 0 && `${summary.notStarted} not started`,
  ].filter((c) => c !== false);

  return (
    <LanguagePage>
      <main className={styles.main}>
        <div className={styles.title}>
          <h1>{content.languageName}</h1>
          <p>
            {firstRun ?
              `${summary.total} skills${intro ? `, ${intro.range}` : ''}`
            : <>
                <span className={summary.due > 0 ? styles.due : undefined}>
                  {summary.due > 0 ? `${summary.due} due` : 'Nothing due'}
                </span>
                {counts.map((c) => ` · ${c}`)}
              </>
            }
          </p>
          {intro?.beta && (
            <p className={styles.beta}>
              <Tag>Beta</Tag> More skills are coming. Your history will be kept.
            </p>
          )}
        </div>

        {firstRun ?
          <GetStarted
            firstSkill={newSkill}
            onStartPlacement={onStartPlacement}
            onStartSession={() => setChoosingOptions(true)}
          />
        : <TodayPanel
            scheduled={scheduledSkills(state, content)}
            newSkill={newSkill}
            now={now}
            onStartSession={() => setChoosingOptions(true)}
          />
        }

        <SessionPlan />

        <SkillMap state={state} />

        {/* Placement only tests skills not started yet, so it's offered while there are any. */}
        {!firstRun && summary.notStarted > 0 && (
          <p className={styles.note}>
            Know more than this shows?{' '}
            <button
              className={`link ${styles.placementLink}`}
              onClick={onStartPlacement}
            >
              {state.placementTaken ? 'Retake the placement test' : 'Take the placement test'}
            </button>
          </p>
        )}
      </main>

      {choosingOptions && (
        <SessionOptionsDialog
          state={state}
          onClose={() => setChoosingOptions(false)}
        />
      )}
    </LanguagePage>
  );
}
