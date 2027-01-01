import { useId } from 'react';
import styles from '@/app/feedback/feedback.module.css';
import { whatIsSent } from '@/app/feedback/feedbackMessage';
import {
  FEEDBACK_LIMITS,
  type AnswerReport,
  type FeedbackError,
  type FeedbackMessage,
} from '@/core/ports/feedback';

/* What the feedback form and the report of an answer have in common. */

const ISSUES_URL = 'https://github.com/mhfaust/syntax-drills/issues';

type ContactProps = { value: string; onChange(value: string): void; busy: boolean };

export function ContactField({ value, onChange, busy }: ContactProps) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>Email or other contact (optional)</label>
      <input
        id={id}
        type="text"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={FEEDBACK_LIMITS.contact}
        aria-describedby={`${id}-hint`}
        readOnly={busy}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <p
        id={`${id}-hint`}
        className={styles.hint}
      >
        Only if you'd like a reply.
      </p>
    </div>
  );
}

/** Give it the very object that will be sent. */
export function WhatIsSent({ message }: { message: FeedbackMessage | AnswerReport }) {
  return (
    <details className={styles.sent}>
      <summary>What will be sent</summary>
      <dl>
        {whatIsSent(message).map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || <span className={styles.hint}>Nothing yet</span>}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.hint}>
        {message.kind === 'rejected-answer' ?
          'Nothing else from your practice history is included.'
        : "Your practice history isn't included."}{' '}
        We can read what you send, so leave out anything private.
      </p>
    </details>
  );
}

export function SendProblem({ reason }: { reason: FeedbackError['reason'] }) {
  return (
    <p
      className={styles.error}
      role="alert"
    >
      {reason === 'full' ?
        "We can't take more feedback right now. Try again tomorrow, or "
      : "Your feedback couldn't be sent. Check your connection and try again, or "}
      <a
        href={ISSUES_URL}
        target="_blank"
        rel="noreferrer"
      >
        open an issue on GitHub
      </a>
      , which is public.
    </p>
  );
}

export function Reference({ value }: { value: string }) {
  return (
    <p>
      Your reference is <code className={styles.reference}>{value}</code>. Keep it if you might want
      your message deleted: quote it in another message, and we'll erase the first one.
    </p>
  );
}
