import type { ContentFile, LanguageValidator } from './validator';
import type { Exercise } from '@/core/model/content';
import { findJdk, JAVA_VERSION } from '@/languages/java/harness/findJdk';
import { startLocalJava, type LocalJava } from '@/languages/java/harness/localJava';
import { loadJavaPack } from '@/languages/java/javaContent';
import {
  instantiateJava,
  type JavaPayload,
  type JavaTemplateSpec,
} from '@/languages/java/javaTemplate';

/*
 * Java's side of the content checks: the grader the browser uses, on a local JDK.
 *
 * Overviews: ```java blocks are compiled and run, and every line is real Java. A line ending in
 * `// → value` must be a whole statement, and the value is what println would show for:
 *   int n = xs.size();       // → 3      the variable
 *   xs.size();               // → 3      the expression
 *   System.out.println(n);   // → 3      what it prints
 * Text is shown in quotes, except when printed. Methods and types go in chunks of their own,
 * separated from other code by blank lines.
 * ```java form blocks show the shape of the syntax with placeholder names, so they are only
 * parsed.
 */

const MARK = /^(\s*)(.+;)\s*\/\/ → (.*)$/;
const PRINT = /^System\.out\.println\((.*)\);$/;
const ASSIGNMENT = /^(?:(?:final )?[A-Za-z][\w<>[\], .?]* )?(\w+) [-+*/%]?= .+;$/;
const TYPE_HEADER =
  /^(?:(?:public|private|static|final|abstract|sealed) )*(?:class|interface|enum|record) /;
const METHOD_HEADER =
  /^(?:@\w+\s+)*(?:<.+> )?[A-Za-z][\w<>[\], ]* \w+\([^()]*\)(?: throws [\w, ]+)? \{/;
const SHOW =
  'String show$(Object v) { return v instanceof String ? "\\"" + v + "\\"" : String.valueOf(v); }';

const payload = (fields: Partial<JavaPayload>): JavaPayload => ({
  place: 'members',
  setup: '',
  solution: '',
  vars: [],
  calls: [],
  stdout: false,
  require: [],
  ...fields,
});

export async function javaValidator(
  _root: string,
  files: ContentFile[],
): Promise<LanguageValidator> {
  const jdk = findJdk();
  if (jdk === null) {
    throw new Error(`Checking Java content needs JDK ${JAVA_VERSION}`);
  }
  const java = startLocalJava(jdk);
  return {
    content: loadJavaPack(files),
    runtime: {
      instantiate: async (template, seed, scaffold) => instantiateJava(template, seed, scaffold),
      grade: (exercise: Exercise, code) => java.grade(exercise.payload as JavaPayload, code),
    },
    /* Not a bare `{{` or `}}`, which nested arrays and blocks can have. */
    leftoverMarkup: /\{\{\s*[A-Za-z_]|[«»]/,
    /* A method's data can be only in the calls that test it, which the learner doesn't see. */
    isGenerated: (template) => {
      const { prompt, setup } = template.spec as JavaTemplateSpec;
      return `${prompt}${setup}`.includes('{{');
    },
    overviewFences: '```java or ```java form',
    async checkOverviewBlock(info, code) {
      const [language, mode = 'run'] = info.split(/\s+/);
      if (language !== 'java') {
        return null;
      }
      return mode === 'form' ? checkForm(java, code) : checkExample(java, code);
    },
    stop: () => java.stop(),
  };
}

/** Separates methods and types, which can't go inside a method, from the statements. */
function split(code: string): { members: string; statements: string } {
  const members: string[] = [];
  const statements: string[] = [];
  let target = statements;
  for (const chunk of code.split(/\n\s*\n/)) {
    /* An indented chunk continues the method or class before it. */
    if (!/^\s/.test(chunk)) {
      target = TYPE_HEADER.test(chunk) || METHOD_HEADER.test(chunk) ? members : statements;
    }
    target.push(chunk);
  }
  return { members: members.join('\n\n'), statements: statements.join('\n') };
}

async function checkForm(java: LocalJava, code: string): Promise<string[]> {
  const { members, statements } = split(code);
  const wrapped = `${members}\nvoid form$() {\n${statements}\n}`;
  const result = await java.grade(payload({ solution: 'int x;', calls: ['x'] }), wrapped);
  /* Unknown names are fine in a form; anything the parser rejects isn't. */
  return result.outcome === 'syntax-error' ? [`doesn't parse: ${result.message}`] : [];
}

async function checkExample(java: LocalJava, code: string): Promise<string[]> {
  const { members, statements } = split(code);
  const problems: string[] = [];
  if (members.includes('// →')) {
    problems.push("'// →' is only checked in statements, not inside a method or type");
  }
  const actual: string[] = [];
  const expected: string[] = [];
  for (const line of statements.split('\n')) {
    const [, indent, statement, value] = MARK.exec(line) ?? [];
    if (statement === undefined) {
      if (line.includes('// →')) {
        problems.push(`'// →' needs a whole statement before it: ${line.trim()}`);
      }
      actual.push(line);
      expected.push(line);
      continue;
    }
    const printed = PRINT.test(statement);
    const variable = ASSIGNMENT.exec(statement)?.[1];
    if (!printed && variable === undefined && !/(?:\)|\+\+|--);$/.test(statement)) {
      problems.push(`not a statement by itself: ${statement}`);
    }
    const shown = variable ?? statement.slice(0, -1);
    /* An expression is only evaluated once, since it may change something. */
    const run = printed || variable !== undefined ? statement : '';
    actual.push(`${indent}${run} ${printed ? '' : `System.out.println(show$(${shown}));`}`);
    const print = `System.out.println(${JSON.stringify(value)});`;
    /* The value must still be computed here, for the lines after it. */
    expected.push(
      `${indent}${
        printed ? print
        : variable !== undefined ? `${statement} ${print}`
        : `show$(${shown}); ${print}`
      }`,
    );
  }
  const program = (lines: string[]) =>
    `${SHOW}\n${members}\nboolean card$() throws Exception {\n${lines.join('\n')}\nreturn true;\n}`;
  const result = await java.grade(
    payload({ solution: program(expected), calls: ['card$()'], stdout: true }),
    program(actual),
  );
  if (result.outcome !== 'pass') {
    problems.push(result.message ?? result.outcome);
  }
  return problems;
}
