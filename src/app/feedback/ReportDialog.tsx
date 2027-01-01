import { useEffect, useRef, useState } from 'react';
import styles from '@/app/feedback/feedback.module.css';
import { answerReport } from '@/app/feedback/feedbackMessage';
import { ContactField, Reference, SendProblem, WhatIsSent } from '@/app/feedback/parts';
import { appFacts, useSendFeedback } from '@/app/feedback/useSendFeedback';
import { Prose } from '@/app/Prose';
import { useServices } from '@/app/services';
import type { RejectedAnswer } from '@/app/session/useDrillSession';
import type { Exercise } from '@/core/model/content';
import { FEEDBACK_LIMITS } from '@/core/ports/feedback';

type Props = {
  exercise: Exercise;
  rejected: RejectedAnswer;
  onSent(): void;
  onClose(): void;
};

/**
 * Reports an answer that was wrongly rejected, over the session. A modal <dialog>, like the skill
 * drawer, because leaving the page would lose the session.
 */
export function ReportDialog({ exercise, rejected, onSent, onClose }: Props) {
  const { content } = useServices();
  const dialog = useRef<HTMLDialogElement>(null);
  const [includeCode, setIncludeCode] = useState(true);
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const [reference, setReference] = useState<string | null>(null);
  const { busy, problem, send } = useSendFeedback((sent) => {
    setReference(sent);
    onSent();
  });

  /* No cleanup: closing here would fire `close` when StrictMode reruns the effect. */
  useEffect(() => {
    if (!dialog.current?.open) {
      dialog.current?.showModal();
    }
  }, []);

  /* The same object is shown and sent, so they can't differ. */
  const report = answerReport(
    { exercise, contentVersion: content.version, rejected, includeCode, message: text, contact },
    appFacts(),
  );
  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="report-title"
      onClose={onClose}
    >
      <h2 id="report-title">My answer should have passed</h2>
      {reference ?
        <div
          className={styles.form}
          role="status"
        >
          <p>
            <strong>Thank you.</strong> We'll look at how this exercise is checked.
          </p>
          <Reference value={reference} />
          <button
            className={`primary ${styles.send}`}
            autoFocus
            onClick={close}
          >
            Back to practice
          </button>
        </div>
      : <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            void send(report);
          }}
        >
          <div>
            <p>
              <Prose text={exercise.prompt} />
            </p>
            <pre className={`${styles.code} ${includeCode ? '' : styles.codeLeftOut}`}>
              {rejected.code}
            </pre>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={includeCode}
                disabled={busy}
                onChange={(event) => setIncludeCode(event.target.checked)}
              />
              Include my code
            </label>
          </div>
          <div className={styles.field}>
            <label htmlFor="report-message">Anything to add? (optional)</label>
            <textarea
              id="report-message"
              rows={3}
              maxLength={FEEDBACK_LIMITS.message}
              readOnly={busy}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <ContactField
            value={contact}
            onChange={setContact}
            busy={busy}
          />
          <WhatIsSent message={report} />
          <p className={styles.hint}>
            This won't change your result, but it helps us fix the exercise.
          </p>
          {problem && <SendProblem reason={problem} />}
          <div className={styles.buttons}>
            <button
              type="submit"
              className="primary"
              disabled={busy}
            >
              {busy ?
                'Sending…'
              : problem ?
                'Try again'
              : 'Send'}
            </button>
            <button
              type="button"
              onClick={close}
            >
              Cancel
            </button>
          </div>
        </form>
      }
    </dialog>
  );
}
