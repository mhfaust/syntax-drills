import type { ImportDeclaration, ImportSpecifier, Program } from 'acorn';
import { walk, type AnyNode } from '@/languages/javascript/syntax';
import type { Problem } from '@/languages/javascript/problems';
import type { Modules } from '@/languages/node/system';

/*
 * Makes `import` work in code that runs with eval, which can't have it. Each import becomes a
 * `const` that reads from `$modules`.
 */

export const MODULES = '$modules';

const isImport = (node: unknown): node is ImportDeclaration =>
  (node as AnyNode).type === 'ImportDeclaration';

/** What an import names: `default`, or the name before any `as`. */
const importedName = ({ imported }: ImportSpecifier): string =>
  imported.type === 'Identifier' ? imported.name : String(imported.value);

/**
 * Takes the imports out of code, leaving its lines where they are. `declarations` does the same
 * on one line, and goes before everything else, since code can use an import above it.
 */
export function hoistImports(code: string, program: Program) {
  let rest = code;
  let declarations = '';
  for (const node of program.body.filter(isImport)) {
    rest =
      rest.slice(0, node.start) +
      rest.slice(node.start, node.end).replace(/[^\n]/g, ' ') +
      rest.slice(node.end);
    const from = `${MODULES}[${JSON.stringify(node.source.value)}]`;
    for (const specifier of node.specifiers) {
      const { name } = specifier.local;
      const field =
        specifier.type === 'ImportNamespaceSpecifier' ? ''
        : specifier.type === 'ImportDefaultSpecifier' ? '.default'
        : `[${JSON.stringify(importedName(specifier))}]`;
      declarations += `const ${name} = ${from}${field}; `;
    }
  }
  return { declarations, rest };
}

/** An import that would fail in Node too, or that these exercises have no stand-in for. */
export function findImportProblem(program: Program, modules: Modules): Problem | null {
  const problem = (node: AnyNode, errorClass: string, message: string): Problem => ({
    errorClass: `node.${errorClass}`,
    message,
    line: node.loc!.start.line,
  });
  for (const node of walk(program)) {
    if (node.type.startsWith('Export')) {
      return problem(node, 'export', '`export` is not needed here, and does not work.');
    }
    if (node.type === 'ImportExpression') {
      return problem(node, 'import-call', '`import()` does not work here. Use `import ... from`.');
    }
    if (node.type === 'MetaProperty' && (node.meta as AnyNode).name === 'import') {
      return problem(node, 'import-meta', '`import.meta` does not work here.');
    }
    if (!isImport(node)) {
      continue;
    }
    const source = String(node.source.value);
    if (!Object.hasOwn(modules, source)) {
      const known = Object.keys(modules).filter((name) => name.startsWith('node:'));
      return problem(
        node,
        'unknown-module',
        `There is no module \`${source}\` here. There is ${known.map((name) => `\`${name}\``).join(', ')}.`,
      );
    }
    for (const specifier of node.specifiers) {
      const name = specifier.type === 'ImportSpecifier' ? importedName(specifier) : 'default';
      if (!Object.hasOwn(modules[source]!, name)) {
        const owner = Object.keys(modules).find((other) => Object.hasOwn(modules[other]!, name));
        const hint = owner === undefined ? 'Check the spelling.' : `It is in \`${owner}\`.`;
        return problem(
          node,
          'unknown-import',
          `There is no \`${name}\` in \`${source}\` here. ${hint}`,
        );
      }
    }
  }
  return null;
}
