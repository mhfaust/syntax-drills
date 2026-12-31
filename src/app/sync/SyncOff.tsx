import { useState } from 'react';
import styles from '@/app/sync/sync.module.css';
import { JoinSync } from '@/app/sync/JoinSync';
import { useOpenedLink } from '@/app/sync/openedLink';
import { TurnOnSync } from '@/app/sync/TurnOnSync';
import { useSync } from '@/app/sync/useSync';

/** Sync is off: start a synced history, or join one. */
export function SyncOff({ deleted }: { deleted: boolean }) {
  const { sync } = useSync();
  const [step, setStep] = useState<'choose' | 'turn-on' | 'join'>('choose');
  const [link, setLink] = useState<{ text: string; opening: number } | null>(null);
  const back = () => {
    setStep('choose');
    setLink(null);
  };
  useOpenedLink((text) => {
    setLink((last) => ({ text, opening: (last?.opening ?? 0) + 1 }));
    setStep('join');
  });

  if (step === 'turn-on') {
    return <TurnOnSync onCancel={back} />;
  }
  if (step === 'join') {
    return (
      <JoinSync
        /* So another link starts over. */
        key={link?.opening}
        linked={link?.text}
        onCancel={back}
      />
    );
  }
  return (
    <>
      {deleted && (
        <div className={styles.problem}>
          <strong>Sync was turned off</strong>
          <p>
            The synced history was deleted from another browser. The history in this browser is
            still here.
          </p>
          {/* Stopping again forgets that it was deleted. */}
          <button onClick={() => void sync.stop()}>Got it</button>
        </div>
      )}
      <p className={styles.lede}>
        Practice in several browsers with one history. Sync is off, so your history is saved in this
        browser only.
      </p>
      <div className={styles.choices}>
        <section className={styles.card}>
          <h2>Start here</h2>
          <p>Get a sync code for this history, then enter it in your other browsers.</p>
          <button
            className="primary"
            onClick={() => setStep('turn-on')}
          >
            Get a sync code
          </button>
        </section>
        <section className={styles.card}>
          <h2>Already syncing somewhere?</h2>
          <p>Enter the code from your other browser to share its history.</p>
          <button onClick={() => setStep('join')}>I have a sync code</button>
        </section>
      </div>
    </>
  );
}
