import type { Feedback } from '../../server/feedbackStore.ts';

/*
 * Messages are written by strangers. Control characters could move the cursor or hide text in a
 * terminal, and some invisible ones reorder it, so each is shown as � instead.
 */
export function clean(text: string): string {
  return text.replaceAll('\r\n', '\n').replaceAll(/[^\P{C}\n\t]/gu, '�');
}

/** One line per message: what it is and how it starts. */
export function listLine({ reference, createdOn, kind, message, contact, details }: Feedback) {
  const start = clean(message).replaceAll(/\s+/g, ' ');
  const text = start.length > 60 ? `${start.slice(0, 59)}…` : start;
  const about = exerciseOf(details)?.['templateId'];
  return [
    reference,
    createdOn,
    clean(kind).padEnd(15),
    [about && clean(String(about)), text].filter(Boolean).join(': ') + (contact ? ' (reply)' : ''),
  ].join('  ');
}

/** Everything in a message. */
export function full({ reference, createdOn, kind, message, contact, details, done }: Feedback) {
  const exercise = exerciseOf(details);
  const app = field(details, 'app');
  const { code, graderMessage, ...facts } = exercise ?? {};
  return [
    `${reference}  ${createdOn}  ${clean(kind)}${done ? '  (closed)' : ''}`,
    contact && `Contact: ${clean(contact)}`,
    app && factLines(app),
    exercise && factLines(facts),
    exercise && openLink(exercise),
    message && `\n${clean(message)}`,
    code !== undefined && `\nTheir code (don't run it outside the app):\n${indent(code)}`,
    graderMessage !== undefined && `\nThe grader said:\n${indent(graderMessage)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Where the app shows the exact exercise. It's only right for the version in the report. */
function openLink({ templateId, seed, scaffold }: Record<string, unknown>): string | undefined {
  const [, language, template] = /^([a-z]+)\/([\w-]+)$/.exec(String(templateId)) ?? [];
  if (!template) {
    return undefined;
  }
  const search = new URLSearchParams({ template, seed: String(seed), level: String(scaffold) });
  return `Open: http://localhost:5199/lang/${language}/exercise?${search}`;
}

const indent = (text: unknown) => clean(String(text)).replaceAll(/^/gm, '  ');

function factLines(facts: Record<string, unknown>): string {
  return Object.entries(facts)
    .map(([name, value]) => `${name}: ${clean(String(value))}`)
    .join('\n');
}

const exerciseOf = (details: string) => field(details, 'exercise');

function field(details: string, name: string): Record<string, unknown> | undefined {
  return (JSON.parse(details) as Record<string, Record<string, unknown> | undefined>)[name];
}
