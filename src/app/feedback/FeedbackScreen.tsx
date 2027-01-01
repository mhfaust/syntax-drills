import { useState } from 'react';
import styles from '@/app/feedback/feedback.module.css';
import { feedbackMessage, KIND_LABEL } from '@/app/feedback/feedbackMessage';
import { ContactField, Reference, SendProblem, WhatIsSent } from '@/app/feedback/parts';
import { appFacts, useSendFeedback } from '@/app/feedback/useSendFeedback';
import { Page } from '@/app/page/Page';
import { FEEDBACK_LIMITS, type FeedbackKind } from '@/core/ports/feedback';

const KINDS = Object.keys(KIND_LABEL) as FeedbackKind[];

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
  const [kind, setKind] = useState<FeedbackKind>('problem');
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const { busy, problem, send } = useSendFeedback(onSent);

  /* The same object is shown and sent, so they can't differ. */
  const message = feedbackMessage({ kind, message: text, contact }, appFacts());

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void send(message);
      }}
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

      <ContactField
        value={contact}
        onChange={setContact}
        busy={busy}
      />
      <WhatIsSent message={message} />
      {problem && <SendProblem reason={problem} />}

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
      <Reference value={reference} />
      <button
        className={styles.send}
        onClick={onAgain}
      >
        Send more feedback
      </button>
    </div>
  );
}
