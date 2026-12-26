import { useState } from 'react';
import { SessionOptionsDialog } from '@/app/home/SessionOptionsDialog';
import { useServices } from '@/app/services';
import { focusName } from '@/app/skillRoutes';
import type { Focus } from '@/core/engine/focus';
import type { LearnerState } from '@/core/engine/learnerState';

type Props = { state: LearnerState; focus: Focus; className?: string };

/** Opens the session options with `focus` already chosen. */
export function PracticeButton({ state, focus, className }: Props) {
  const { content } = useServices();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className={className}
        aria-label={`Practice ${focusName(content, focus)}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Practice
      </button>
      {open && (
        <SessionOptionsDialog
          state={state}
          focus={focus}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
