import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from '@tanstack/react-router';
import { readSessionMinutes, saveSessionMinutes } from '@/app/home/sessionLengthChoice';
import styles from '@/app/home/sessionOptionsDialog.module.css';
import { useServices } from '@/app/services';
import { focusFrom, focusSlug, orderedSkills, skillName } from '@/app/skillRoutes';
import { Select } from '@/app/ui/Select';
import { canFocusOn, missingPrerequisites, type Focus } from '@/core/engine/focus';
import type { LearnerState } from '@/core/engine/learnerState';
import { sessionMinutesFor, type SessionMinutes } from '@/core/engine/sessionLength';

type Props = {
  state: LearnerState;
  /** Chosen at first; scheduled and new skills if left out. */
  focus?: Focus;
  onClose(): void;
};

/** Preselected for a single skill, whatever the usual length. */
const SINGLE_SKILL_MINUTES: SessionMinutes = 5;

/**
 * The options for a practice session, which it starts. The length is set to the one last used,
 * and saved on Start, so closing the dialog changes nothing. The focus isn't remembered:
 * sticking to one by accident would let every other review pile up.
 */
export function SessionOptionsDialog({ state, focus: initialFocus, onClose }: Props) {
  const { content } = useServices();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const [focus, setFocus] = useState(initialFocus);
  const [usualMinutes] = useState(readSessionMinutes);
  const [chosenMinutes, setChosenMinutes] = useState<SessionMinutes | null>(null);
  const singleSkill = focus?.kind === 'skill';
  const minutesOptions = sessionMinutesFor(state, focus);
  /* Changing the focus can take away the chosen length. */
  const minutes =
    chosenMinutes && minutesOptions.includes(chosenMinutes) ? chosenMinutes
    : singleSkill ? SINGLE_SKILL_MINUTES
    : usualMinutes;
  const skills = orderedSkills(content.skills);
  const areas = [...new Set(skills.map((s) => s.group))];

  /* No cleanup: closing here would fire `close` when StrictMode reruns the effect. */
  useEffect(() => {
    if (!dialog.current?.open) {
      dialog.current?.showModal();
      /* Not the first option, so Enter starts with the last-used options. */
      startButton.current?.focus();
    }
  }, []);

  /* In the body, so it doesn't pick up styles from around the button that opened it. */
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="session-options-title"
      onClose={onClose}
      onMouseDown={(event) => {
        /* The form fills the dialog, so a press on the dialog itself is on the backdrop. */
        if (event.target === event.currentTarget) {
          event.preventDefault();
          /* With a list open, it only closes the list. :is() allows for browsers without :open. */
          if (!event.currentTarget.querySelector(':is(select:open)')) {
            event.currentTarget.close();
          }
        }
      }}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          /* A single skill has its own default, so its length isn't the usual one. */
          if (!singleSkill) {
            saveSessionMinutes(minutes);
          }
          void navigate({
            to: '/lang/$lang/practice',
            params: { lang: content.languageId },
            search: { minutes, focus: focus && focusSlug(focus) },
          });
        }}
      >
        <h2 id="session-options-title">Practice session</h2>
        <label className={styles.option}>
          <span className={styles.label}>Focus</span>
          <Select
            value={focus ? focusSlug(focus) : ''}
            onChange={(slug) => setFocus(focusFrom(content, slug))}
          >
            <option value="">Scheduled and new skills</option>
            {areas.map((area) => {
              const inArea = skills.filter((s) => s.group === area);
              return (
                <optgroup
                  key={area}
                  label={area}
                >
                  <option
                    value={focusSlug({ kind: 'area', area })}
                    disabled={!inArea.some((s) => canFocusOn(state, s))}
                  >
                    All of {area}
                  </option>
                  {inArea.map((skill) => (
                    <option
                      key={skill.id}
                      value={focusSlug({ kind: 'skill', skillId: skill.id })}
                      disabled={!canFocusOn(state, skill)}
                    >
                      {skill.name}
                      {!canFocusOn(state, skill) &&
                        ` (needs ${missingPrerequisites(state, skill)
                          .map((id) => skillName(content, id))
                          .join(', ')})`}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </Select>
        </label>
        <fieldset className={styles.option}>
          <legend className={styles.label}>Session length</legend>
          <div className={styles.choices}>
            {minutesOptions.map((m) => (
              <label key={m}>
                <input
                  type="radio"
                  name="minutes"
                  checked={minutes === m}
                  onChange={() => setChosenMinutes(m)}
                />
                {m} min
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.actions}>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Cancel <kbd>Esc</kbd>
          </button>
          <button
            ref={startButton}
            type="submit"
            className="primary"
          >
            Start <kbd>↵</kbd>
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
