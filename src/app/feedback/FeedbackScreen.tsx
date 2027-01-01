import { useState, type FormEvent } from 'react';
import { useRouteContext } from '@tanstack/react-router';
import { browserName } from '@/app/feedback/browserName';
import styles from '@/app/feedback/feedback.module.css';
import { feedbackMessage, KIND_LABEL, whatIsSent } from '@/app/feedback/feedbackMessage';
import { Page } from '@/app/page/Page';
import { FEEDBACK_LIMITS, FeedbackError, type FeedbackKind } from '@/core/ports/feedback';

const KINDS = Object.keys(KIND_LABEL) as FeedbackKind[];
const ISSUES_URL = 'https://github.com/mhfaust/syntax-drills/issues';

/** Writes to the people who make the app. */
export function FeedbackScreen() {
  const [reference, setReference] = useState<string | null>(null);
  return (
    <Page>
      <main className={styles.main}>
        <h1>Send feedback</h1>
        {reference ?
          <Sent
            reference={reference}
            onAgain={() => setReference(null)}
          />
        : <FeedbackForm onSent={setReference} />}
      </main>
    </Page>
  );
}

function FeedbackForm({ onSent }: { onSent(reference: string): void }) {
  const { feedback } = useRouteContext({ from: '__root__' }).services;
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<FeedbackError['reason'] | null>(null);

  /* The same object is shown and sent, so they can't differ. */
  const message = feedbackMessage(
    { kind, message: text, contact },
    { commit: import.meta.env.VITE_COMMIT, browser: browserName(navigator.userAgent) },
  );

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      onSent(await feedback.send(message));
    } catch (error) {
      setProblem(error instanceof FeedbackError ? error.reason : 'unreachable');
      setBusy(false);
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => void send(event)}
    >
      <fieldset
        className={styles.kinds}
        disabled={busy}
      >
        <legend>What is it about?</legend>
        {KINDS.map((k) => (
          <label key={k}>
            <input
              type="radio"
              name="kind"
              checked={kind === k}
              onChange={() => setKind(k)}
            />
            {KIND_LABEL[k]}
          </label>
        ))}
      </fieldset>

      <div className={styles.field}>
        <label htmlFor="feedback-message">Your message</label>
        <textarea
          id="feedback-message"
          rows={7}
          required
          maxLength={FEEDBACK_LIMITS.message}
          readOnly={busy}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="feedback-contact">Email or other contact (optional)</label>
        <input
          id="feedback-contact"
          type="text"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={FEEDBACK_LIMITS.contact}
          aria-describedby="feedback-contact-hint"
          readOnly={busy}
          value={contact}
          onChange={(event) => setContact(event.target.value)}
        />
        <p
          id="feedback-contact-hint"
          className={styles.hint}
        >
          Only if you'd like a reply.
        </p>
      </div>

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
          Your practice history isn't included. We can read what you send, so leave out anything
          private.
        </p>
      </details>

      {problem && (
        <p
          className={styles.error}
          role="alert"
        >
          {problem === 'full' ?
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
      )}

      <button
        type="submit"
        className={`primary ${styles.send}`}
        disabled={busy || message.message === ''}
      >
        {busy ?
          'Sending…'
        : problem ?
          'Try again'
        : 'Send'}
      </button>
    </form>
  );
}

function Sent({ reference, onAgain }: { reference: string; onAgain(): void }) {
  return (
    <div
      className={styles.form}
      role="status"
    >
      <p>
        <strong>Thank you.</strong> Your feedback was sent.
      </p>
      <p>
        Your reference is <code className={styles.reference}>{reference}</code>. Keep it if you
        might want your message deleted: quote it in another message, and we'll erase the first one.
      </p>
      <button
        className={styles.send}
        onClick={onAgain}
      >
        Send more feedback
      </button>
    </div>
  );
}
