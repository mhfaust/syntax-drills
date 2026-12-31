import { useEffect, useState } from 'react';
import { joinLink } from '@/app/sync/joinLink';
import styles from '@/app/sync/sync.module.css';
import { SyncCode } from '@/app/sync/SyncCode';
import { useSync } from '@/app/sync/useSync';

/** The link and the code for syncing another browser with this one. */
export function AddBrowser() {
  const { sync } = useSync();
  /* Read ahead, because Safari only allows copying right after the click. */
  const [code, setCode] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  useEffect(() => void sync.currentCode().then(setCode), [sync]);

  async function copyLink(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <section className={styles.card}>
      <h2>Add another browser</h2>
      <p>
        Copy the link and open it in the other browser. It asks before it combines anything. You can
        also enter the code there instead.
      </p>
      <p>
        Anyone with the link or the code can read and delete your synced history, so only send it to
        yourself. The browser that opens the link may keep it in its browsing history.
      </p>
      {shown && code && <SyncCode code={code} />}
      <div className={styles.buttons}>
        <button
          className="primary"
          disabled={!code}
          onClick={() => code && void copyLink(joinLink(location.origin, code))}
        >
          Copy link
        </button>
        <button
          disabled={!code}
          onClick={() => setShown(!shown)}
        >
          {shown ? 'Hide my sync code' : 'Show my sync code'}
        </button>
        <span
          className={styles.hint}
          role="status"
        >
          {copied === 'yes' && 'Link copied'}
          {copied === 'failed' && "Couldn't copy. Use the code instead."}
        </span>
      </div>
    </section>
  );
}
