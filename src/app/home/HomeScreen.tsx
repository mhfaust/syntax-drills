import { useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { AppHeader } from '@/app/header/AppHeader';
import { GetStarted } from '@/app/home/GetStarted';
import styles from '@/app/home/home.module.css';
import { SessionOptionsDialog } from '@/app/home/SessionOptionsDialog';
import { SkillMap } from '@/app/home/SkillMap';
import { TodayPanel } from '@/app/home/TodayPanel';
import { LANGUAGE_INTROS } from '@/app/landing/languageIntros';
import { useServices } from '@/app/services';
import type { LearnerHandle } from '@/app/useLearner';
import { scheduledSkills, summarizeLanguage } from '@/core/engine/languageSummary';
import { nextNewSkill } from '@/core/engine/selection';
import type { Attempt } from '@/core/model/attempt';

type Props = {
  learner: LearnerHandle;
  onStartPlacement(): void;
};

const EXPORT_FORMAT = 'syntax-drills/attempts';

export function HomeScreen({ learner, onStartPlacement }: Props) {
  const { attempts, learner: who, clock, content } = useServices();
  const fileInput = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  async function exportLog() {
    const log = await attempts.listAll(who.id);
    const blob = new Blob(
      [JSON.stringify({ format: EXPORT_FORMAT, version: 1, attempts: log }, null, 2)],
      {
        type: 'application/json',
      },
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `syntax-drills-${now.toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importLog(file: File) {
    try {
      const data = JSON.parse(await file.text()) as { format?: string; attempts?: Attempt[] };
      if (data.format !== EXPORT_FORMAT || !Array.isArray(data.attempts)) {
        throw new Error('not an export file');
      }
      /* Imported attempts belong to whoever is practicing here now. */
      await attempts.putMany(data.attempts.map((a) => ({ ...a, learnerId: who.id })));
      await learner.reload();
      setNotice(`Imported ${data.attempts.length} attempts.`);
    } catch (error) {
      setNotice(`Import failed: ${String(error)}`);
    }
  }

  return (
    <div className={styles.page}>
      <AppHeader>
        <button
          className={styles.menuButton}
          popoverTarget="history-menu"
        >
          History
          <svg
            aria-hidden="true"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <div
          ref={menu}
          id="history-menu"
          className={styles.menu}
          popover="auto"
        >
          <button
            onClick={() => {
              menu.current?.hidePopover();
              void exportLog();
            }}
          >
            Export history
          </button>
          <button
            onClick={() => {
              menu.current?.hidePopover();
              fileInput.current?.click();
            }}
          >
            Import history
          </button>
          <Link
            to="/privacy"
            className="button"
          >
            Privacy and security
          </Link>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void importLog(file);
            }
            e.target.value = '';
          }}
        />
      </AppHeader>

      <main className={styles.main}>
        {notice && (
          <p
            className={styles.notice}
            role="status"
          >
            {notice}
          </p>
        )}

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
    </div>
  );
}
