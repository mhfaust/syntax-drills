import { useEffect } from 'react';
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';
import { STATUS_LABEL } from '@/app/labels';
import { PracticeButton } from '@/app/home/PracticeButton';
import { LanguagePage } from '@/app/page/Page';
import { Markdown } from '@/app/reference/Markdown';
import styles from '@/app/reference/reference.module.css';
import { useServices } from '@/app/services';
import { orderedSkills, skillName, skillSlug } from '@/app/skillRoutes';
import { Select } from '@/app/ui/Select';
import type { LearnerHandle } from '@/app/useLearner';
import { canFocusOn, missingPrerequisites } from '@/core/engine/focus';
import type { SkillId } from '@/core/model/ids';

type Props = {
  learner: LearnerHandle;
  skillId: SkillId;
};

/*
 * Every skill's overview, one at a time. Nothing is locked: skills not started yet are
 * only shown muted, since this is a reference.
 *
 * Moving between skills replaces the history entry rather than pushing one, so each
 * overview has its own URL while Back (or Escape) still returns to wherever the reference
 * was opened from.
 */
export function ReferenceScreen({ learner, skillId }: Props) {
  const { content } = useServices();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();
  const lang = content.languageId;
  const ordered = orderedSkills(content.skills);
  const groups = [...new Set(ordered.map((s) => s.group))];
  const index = ordered.findIndex((s) => s.id === skillId);
  const skill = ordered[index]!;
  const prev = ordered[index - 1];
  const next = ordered[index + 1];
  const status = learner.state?.skills.get(skill.id)?.status ?? 'new';

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [skillId]);

  useEffect(() => {
    const show = (id: SkillId) =>
      void navigate({
        to: '/lang/$lang/reference/$skill',
        params: { lang, skill: skillSlug(id) },
        replace: true,
      });
    function onKey(event: KeyboardEvent) {
      /* While the practice options are open, these keys belong to the dialog. */
      if (document.querySelector('dialog[open]')) {
        return;
      }
      /* An open select's keys go to its options. */
      const inSelect = event.target instanceof Element && event.target.closest('select');
      if (inSelect || event.metaKey || event.ctrlKey) {
        return;
      }
      if (event.key === 'ArrowLeft' && prev) {
        show(prev.id);
      } else if (event.key === 'ArrowRight' && next) {
        show(next.id);
      } else if (event.key === 'Escape') {
        if (canGoBack) {
          router.history.back();
        } else {
          void navigate({ to: '/lang/$lang', params: { lang } });
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, lang, canGoBack, router, navigate]);

  const linkTo = (id: SkillId) =>
    ({
      to: '/lang/$lang/reference/$skill',
      params: { lang, skill: skillSlug(id) },
      replace: true,
    }) as const;

  const isNew = (id: SkillId) => (learner.state?.skills.get(id)?.status ?? 'new') === 'new';

  return (
    <LanguagePage>
      <div className={styles.screen}>
        <header className={styles.header}>
          <h1>Reference</h1>
          <p>One short cheat sheet per skill: the forms, a few examples, and the usual slips.</p>
        </header>

        <div className={styles.layout}>
          <nav
            className={styles.nav}
            aria-label="Skills"
          >
            <Select
              className={styles.picker}
              aria-label="Skill"
              value={skillId}
              onChange={(id) => void navigate(linkTo(id))}
            >
              {groups.map((group) => (
                <optgroup
                  key={group}
                  label={group}
                >
                  {ordered
                    .filter((s) => s.group === group)
                    .map((s) => (
                      <option
                        key={s.id}
                        value={s.id}
                      >
                        {s.name}
                        {isNew(s.id) ? ' (not started)' : ''}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>

            <div className={styles.list}>
              {groups.map((group) => (
                <section key={group}>
                  <h2>{group}</h2>
                  <ul>
                    {ordered
                      .filter((s) => s.group === group)
                      .map((s) => (
                        <li key={s.id}>
                          <Link
                            {...linkTo(s.id)}
                            className={`button ${styles.item} ${isNew(s.id) ? styles.itemNew : ''}`}
                            title={isNew(s.id) ? 'Not started yet' : undefined}
                          >
                            {s.name}
                          </Link>
                        </li>
                      ))}
                  </ul>
                </section>
              ))}
            </div>
          </nav>

          <article className={styles.card}>
            <header className={styles.cardHeader}>
              <span className={styles.group}>{skill.group}</span>
              <h1>{skill.name}</h1>
              <span className={`${styles.status} ${styles[status]}`}>
                {status === 'new' ? 'Not started yet' : STATUS_LABEL[status]}
              </span>
              {learner.state &&
                (canFocusOn(learner.state, skill) ?
                  <PracticeButton
                    key={skill.id}
                    state={learner.state}
                    focus={{ kind: 'skill', skillId: skill.id }}
                    className={styles.practice}
                  />
                : <span className={styles.needs}>
                    To practice this, first learn{' '}
                    {missingPrerequisites(learner.state, skill)
                      .map((id) => skillName(content, id))
                      .join(', ')}
                  </span>)}
            </header>
            {skill.overview ?
              <Markdown
                key={skill.id}
                source={skill.overview}
                languageId={content.languageId}
              />
            : <p className={styles.missing}>No overview yet.</p>}

            <footer className={styles.pager}>
              {prev ?
                <Link
                  {...linkTo(prev.id)}
                  className="button"
                >
                  <kbd>←</kbd> {prev.name}
                </Link>
              : <span />}
              {next && (
                <Link
                  {...linkTo(next.id)}
                  className="button"
                >
                  {next.name} <kbd>→</kbd>
                </Link>
              )}
            </footer>
          </article>
        </div>
      </div>
    </LanguagePage>
  );
}
