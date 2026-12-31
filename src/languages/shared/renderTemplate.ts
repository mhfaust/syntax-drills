import type { Exercise, Scaffold } from '@/core/model/content';
import type { Data, Value } from '@/languages/shared/values';

/*
 * Turns a template and its data into an exercise, for any language:
 *   {{name}}    the value as plain text, for prose and names
 *   {{name!r}}  the value as code, written by the language's `literal`
 *   <<...>>     a blank at the fill level; each language picks its markers
 * A name may have one field ({{label.many}}). Anything else belongs in the generator.
 */

const PLACEHOLDER = /\{\{\s*([A-Za-z_]\w*)(?:\.(\w+))?(!r)?\s*\}\}/g;
const BLANK_TEXT = '___';

/** What a language decides about its templates. */
export type TemplateSyntax = {
  /** Writes a value as code. */
  literal: (value: Value) => string;
  /** Matches a marked blank, with its contents as the only group. Must be global. */
  blank: RegExp;
};

export type TemplateText = {
  prompt: string;
  setup: string;
  /** Code only the checks use, for languages that have it. */
  testCode?: string;
  solution: string;
};

export type RenderedTemplate = Omit<
  Exercise,
  'templateId' | 'seed' | 'tables' | 'files' | 'payload'
> & {
  /** Fills in placeholders in other parts of the template, such as its checks. */
  render: (text: string) => string;
};

export function renderTemplate(
  template: TemplateText,
  data: Data,
  scaffold: Scaffold,
  { literal, blank }: TemplateSyntax,
): RenderedTemplate {
  const render = (text: string) => renderText(text, data, literal);
  const marked = trimNewlines(render(template.solution));
  const blanks = [...marked.matchAll(blank)].map((m) => m[1]!);
  const fill = scaffold === 'fill' && blanks.length > 0;
  const referenceCode = marked.replace(blank, (_, contents: string) => contents);
  return {
    /* Without blanks there is nothing to fill in, so the whole answer is written. */
    scaffold: scaffold === 'fill' && !fill ? 'compose' : scaffold,
    prompt: render(template.prompt).trim(),
    setup: trimNewlines(render(template.setup)),
    ...(template.testCode ? { testCode: trimNewlines(render(template.testCode)) } : {}),
    starterCode: fill ? marked.replace(blank, () => BLANK_TEXT) : '',
    referenceCode,
    targetChars: fill ? length(blanks.join('')) : typedChars(referenceCode),
    render,
  };
}

/** Everything that runs before the learner's code: what they're given, then the test code. */
export const codeBefore = ({ setup, testCode }: Pick<Exercise, 'setup' | 'testCode'>) =>
  [setup, testCode].filter(Boolean).join('\n');

function renderText(text: string, data: Data, literal: TemplateSyntax['literal']): string {
  return text.replace(
    PLACEHOLDER,
    (placeholder, name: string, field: string | undefined, asCode: string | undefined) => {
      const value = lookUp(data, name, field);
      if (value === undefined) {
        throw new Error(`${placeholder} is not in this template's data`);
      }
      if (asCode) {
        return literal(value);
      }
      if (typeof value !== 'string' && typeof value !== 'number') {
        throw new Error(`${placeholder} is not text or an integer, so it needs !r`);
      }
      return String(value);
    },
  );
}

function lookUp(data: Data, name: string, field: string | undefined): Value | undefined {
  const entry = Object.hasOwn(data, name) ? data[name] : undefined;
  if (entry === undefined || isValue(entry)) {
    return field === undefined ? entry : undefined;
  }
  return field !== undefined && Object.hasOwn(entry, field) ? entry[field] : undefined;
}

function isValue(entry: Data[string]): entry is Value {
  return (
    typeof entry !== 'object' ||
    entry === null ||
    Array.isArray(entry) ||
    ['decimal', 'tuple', 'map'].includes((entry as { kind?: string }).kind ?? '')
  );
}

const trimNewlines = (text: string) => text.replace(/^\n+|\n+$/g, '');

const length = (text: string) => [...text].length;

/** Characters typed with auto-indent on: leading whitespace is free. */
function typedChars(code: string): number {
  const lines = code.split('\n');
  return lines.reduce((sum, line) => sum + length(line.trimStart()), lines.length - 1);
}
