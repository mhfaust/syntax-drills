import { useEffect } from 'react';
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router';
import { STATUS_LABEL } from '@/app/labels';
import { PracticeButton } from '@/app/home/PracticeButton';
import { LanguagePage } from '@/app/page/Page';
import { DeepDive } from '@/app/reference/DeepDive';
import { Markdown } from '@/app/reference/Markdown';
import styles from '@/app/reference/reference.module.css';
import { useServices } from '@/app/services';
import { GUIDE_SLUG, orderedSkills, skillName, skillSlug } from '@/app/skillRoutes';
import { Select } from '@/app/ui/Select';
import type { LearnerHandle } from '@/app/useLearner';
import { canFocusOn, missingPrerequisites } from '@/core/engine/focus';
import type { Skill } from '@/core/model/content';

type Props = {
  learner: LearnerHandle;
  /** Which page: a skill's slug, or GUIDE_SLUG for the language's guide. */
  slug: string;
};

/*
 * Every skill's overview, one at a time, after the language's guide if it has one. Nothing is locked: skills not started yet are
 * only shown muted, since this is a reference.
 *
 * Moving between skills replaces the history entry rather than pushing one, so each
 * overview has its own URL while Back (or Escape) still returns to wherever the reference
 * was opened from.
 */
export function ReferenceScreen({ learner, slug }: Props) {
  const { content } = useServices();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();
  const lang = content.languageId;
  const ordered = orderedSkills(content.skills);
  const groups = [...new Set(ordered.map((s) => s.group))];
  const { guide } = content;
  const pages = [
    ...(guide ? [{ slug: GUIDE_SLUG, name: guide.title }] : []),
    ...ordered.map((s) => ({ slug: skillSlug(s.id), name: s.name })),
  ];
  const index = pages.findIndex((p) => p.slug === slug);
  const prev = pages[index - 1];
  const next = pages[index + 1];
  /* None on the guide. */
  const skill = ordered.find((s) => skillSlug(s.id) === slug);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [slug]);

  useEffect(() => {
    const show = (page: string) =>
      void navigate({
        to: '/lang/$lang/reference/$skill',
        params: { lang, skill: page },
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
        show(prev.slug);
      } else if (event.key === 'ArrowRight' && next) {
        show(next.slug);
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

  const linkTo = (page: string) =>
    ({
      to: '/lang/$lang/reference/$skill',
      params: { lang, skill: page },
      replace: true,
    }) as const;

  const isNew = ({ id }: Skill) => (learner.state?.skills.get(id)?.status ?? 'new') === 'new';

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
              value={slug}
              onChange={(page) => void navigate(linkTo(page))}
            >
              {guide && <option value={GUIDE_SLUG}>{guide.title}</option>}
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
                        value={skillSlug(s.id)}
                      >
                        {s.name}
                        {isNew(s) ? ' (not started)' : ''}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>

            <div className={styles.list}>
              {guide && (
                <section>
                  <h2>{content.languageName}</h2>
                  <ul>
                    <li>
                      <Link
                        {...linkTo(GUIDE_SLUG)}
                        className={`button ${styles.item}`}
                      >
                        {guide.title}
                      </Link>
                    </li>
                  </ul>
                </section>
              )}
              {groups.map((group) => (
                <section key={group}>
                  <h2>{group}</h2>
                  <ul>
                    {ordered
                      .filter((s) => s.group === group)
                      .map((s) => (
                        <li key={s.id}>
                          <Link
                            {...linkTo(skillSlug(s.id))}
                            className={`button ${styles.item} ${isNew(s) ? styles.itemNew : ''}`}
                            title={isNew(s) ? 'Not started yet' : undefined}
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
            {skill ?
              <SkillPage
                key={skill.id}
                skill={skill}
                learner={learner}
              />
            : guide && (
                <div className={styles.long}>
                  <header className={styles.cardHeader}>
                    <span className={styles.group}>{content.languageName}</span>
                    <h1>{guide.title}</h1>
                  </header>
                  <Markdown
                    source={guide.text}
                    languageId={lang}
                  />
                </div>
              )
            }

            <footer className={styles.pager}>
              {prev ?
                <Link
                  {...linkTo(prev.slug)}
                  className="button"
                >
                  <kbd>←</kbd> {prev.name}
                </Link>
              : <span />}
              {next && (
                <Link
                  {...linkTo(next.slug)}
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

function SkillPage({ skill, learner }: { skill: Skill; learner: LearnerHandle }) {
  const { content } = useServices();
  const status = learner.state?.skills.get(skill.id)?.status ?? 'new';
  return (
    <>
      <header className={styles.cardHeader}>
        <span className={styles.group}>{skill.group}</span>
        <h1>{skill.name}</h1>
        <span className={`${styles.status} ${styles[status]}`}>
          {status === 'new' ? 'Not started yet' : STATUS_LABEL[status]}
        </span>
        {learner.state &&
          (canFocusOn(learner.state, skill) ?
            <PracticeButton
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
          source={skill.overview}
          languageId={content.languageId}
        />
      : <p className={styles.missing}>No overview yet.</p>}
      {skill.deepDive && <DeepDive source={skill.deepDive} />}
    </>
  );
}
