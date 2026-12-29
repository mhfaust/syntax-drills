import ts from 'typescript-js';

/*
 * The TypeScript compiler, on files in memory. `typescript-js` is TypeScript 6, the last version
 * written in JavaScript. The app itself is built with a later one, which is a native program.
 */

const FILE = '/answer.ts';
const GLOBALS_FILE = '/globals.d.ts';
const LIB_FOLDER = '/lib';

/** What the runner gives code besides the language's own library. */
const GLOBALS = `
interface Console {
  log(...values: unknown[]): void;
  info(...values: unknown[]): void;
  warn(...values: unknown[]): void;
  error(...values: unknown[]): void;
  debug(...values: unknown[]): void;
}
declare const console: Console;
declare function setTimeout(callback: (...args: any[]) => void, ms?: number, ...args: any[]): number;
declare function clearTimeout(timer: number | undefined): void;
`;

const OPTIONS: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2023,
  module: ts.ModuleKind.ESNext,
  lib: ['lib.es2023.d.ts'],
  types: [],
};

export type TypeProblem = {
  /** Where it starts in the code that was checked. */
  start: number;
  code: number;
  /** The general message, then the most specific reason if there is one. */
  message: string;
};

export type Checked = {
  syntax: TypeProblem[];
  /** Asked for separately, since it takes longer. */
  types(): TypeProblem[];
};

/** Checks one program at a time. */
export type TypeChecker = (code: string) => Checked;

/** `libs` holds the compiler's lib.*.d.ts files, by file name. */
export function createTypeChecker(libs: ReadonlyMap<string, string>): TypeChecker {
  const files = new Map<string, ts.SourceFile>();
  const fileText = (path: string) =>
    path === GLOBALS_FILE ? GLOBALS : libs.get(path.replace(`${LIB_FOLDER}/`, ''));
  let answer = parseTs('');
  let previous: ts.Program | undefined;

  const host: ts.CompilerHost = {
    getSourceFile(path) {
      if (path === FILE) {
        return answer;
      }
      const text = fileText(path);
      if (text !== undefined && !files.has(path)) {
        files.set(path, ts.createSourceFile(path, text, ts.ScriptTarget.ES2023));
      }
      return files.get(path);
    },
    fileExists: (path) => path === FILE || fileText(path) !== undefined,
    readFile: fileText,
    getDefaultLibFileName: () => `${LIB_FOLDER}/lib.es2023.d.ts`,
    getDefaultLibLocation: () => LIB_FOLDER,
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (path) => path,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    writeFile() {},
  };

  return (code) => {
    /* A module, so its names are its own and `await` works at the top level. */
    const file = parseTs(`${code}\nexport {};`);
    answer = file;
    const program = ts.createProgram([GLOBALS_FILE, FILE], OPTIONS, host, previous);
    if (previous === undefined) {
      const broken = [...program.getOptionsDiagnostics(), ...program.getGlobalDiagnostics()];
      if (broken.length > 0) {
        throw new Error(`TypeScript can't start: ${broken.map(toProblem)[0]!.message}`);
      }
    }
    previous = program;
    return {
      syntax: program.getSyntacticDiagnostics(file).map(toProblem),
      types: () => program.getSemanticDiagnostics(file).map(toProblem),
    };
  };
}

function toProblem({ start = 0, code, messageText }: ts.Diagnostic): TypeProblem {
  const lines = ts.flattenDiagnosticMessageText(messageText, '\n').split('\n');
  const [first, last] = [lines[0]!, lines.at(-1)!.trim()];
  return { start, code, message: lines.length === 1 ? first : `${first}\n${last}` };
}

export const parseTs = (code: string): ts.SourceFile =>
  ts.createSourceFile(FILE, code, ts.ScriptTarget.ES2023, true);

export type Compiled = {
  js: string;
  /** The line in the TypeScript that a line of the JavaScript came from. Both start at 1. */
  sourceLine(line: number): number | undefined;
};

/** Removes the types, without checking them. */
export function toJs(code: string): Compiled {
  const { outputText, sourceMapText } = ts.transpileModule(code, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2023,
      module: ts.ModuleKind.ESNext,
      sourceMap: true,
    },
  });
  const { mappings } = JSON.parse(sourceMapText!) as { mappings: string };
  const lines = sourceLines(mappings);
  return {
    js: outputText.replace(/\/\/# sourceMappingURL=.*\s*$/, ''),
    sourceLine: (line) => lines[line - 1],
  };
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The numbers in one part of a source map: base64 digits, five bits each, the sign at the end. */
function decodeNumbers(text: string): number[] {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of text) {
    const digit = BASE64.indexOf(char);
    value += (digit & 31) << shift;
    shift += 5;
    if ((digit & 32) === 0) {
      numbers.push(value & 1 ? -(value >> 1) : value >> 1);
      value = 0;
      shift = 0;
    }
  }
  return numbers;
}

/** The line each generated line starts from. A source map stores each as a change from the last. */
function sourceLines(mappings: string): (number | undefined)[] {
  let line = 1;
  return mappings.split(';').map((generated) => {
    let first: number | undefined;
    for (const segment of generated.split(',').filter(Boolean)) {
      line += decodeNumbers(segment)[2] ?? 0;
      first ??= line;
    }
    return first;
  });
}
