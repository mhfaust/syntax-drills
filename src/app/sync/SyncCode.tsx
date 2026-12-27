import { useState } from 'react';
import styles from '@/app/sync/sync.module.css';

/** A sync code, with ways to keep it. */
export function SyncCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <div className={styles.codeBox}>
      <code className={styles.code}>{code}</code>
      <div className={styles.buttons}>
        <button
          type="button"
          onClick={() => void copy()}
        >
          Copy
        </button>
        <button
          type="button"
          onClick={() => download(code)}
        >
          Download
        </button>
        <span
          className={styles.hint}
          role="status"
        >
          {copied === 'yes' && 'Copied'}
          {copied === 'failed' && "Couldn't copy. Select the code instead."}
        </span>
      </div>
    </div>
  );
}

function download(code: string) {
  const text = `Syntax Drills sync code\n\n${code}\n\nAnyone with this code can read and delete your synced history.\n`;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  link.download = 'syntax-drills-sync-code.txt';
  link.click();
  URL.revokeObjectURL(link.href);
}
