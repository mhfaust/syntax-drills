import { parse, type Node, type Program } from 'acorn';

/* Reads JavaScript as a syntax tree, to see how code is written before (or besides) running it. */

/** Any node, with its fields open for inspection. */
export type AnyNode = Node & Record<string, unknown>;

/** Throws a SyntaxError with `pos` and `loc` when the code can't be parsed. */
export const parseJs = (code: string): Program =>
  parse(code, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    allowAwaitOutsideFunction: true,
    locations: true,
  });

const isNode = (value: unknown): value is AnyNode =>
  typeof value === 'object' && value !== null && typeof (value as AnyNode).type === 'string';

/** The nodes directly inside a node. */
const children = (node: AnyNode): AnyNode[] => Object.values(node).flat().filter(isNode);

/** A node and everything inside it. */
export function* walk(root: Node): Generator<AnyNode> {
  yield root as AnyNode;
  for (const child of children(root as AnyNode)) {
    yield* walk(child);
  }
}

/** The names a pattern declares: `a` for `a = 1`, and both for `{ a, ...b }`. */
function* patternNames(pattern: AnyNode): Generator<string> {
  switch (pattern.type) {
    case 'Identifier':
      yield pattern.name as string;
      break;
    case 'AssignmentPattern':
      yield* patternNames(pattern.left as AnyNode);
      break;
    case 'Property':
      yield* patternNames(pattern.value as AnyNode);
      break;
    default:
      for (const child of children(pattern)) {
        yield* patternNames(child);
      }
  }
}

/** The names declared at the top level, which code that comes after can use. */
export function declaredNames(program: Program): Set<string> {
  const names = new Set<string>();
  for (const statement of program.body as unknown as AnyNode[]) {
    if (statement.type === 'VariableDeclaration') {
      for (const { id } of statement.declarations as { id: AnyNode }[]) {
        for (const name of patternNames(id)) {
          names.add(name);
        }
      }
    } else if (/^(?:Function|Class)Declaration$/.test(statement.type)) {
      names.add((statement.id as AnyNode).name as string);
    }
  }
  return names;
}

const isType = (node: unknown, type: string): node is AnyNode => isNode(node) && node.type === type;

/**
 * The constructs code uses, for a template's `require`: 'node:SpreadElement', 'method:map',
 * 'call:fetchUser', 'new:Map', 'operator:??', 'const', 'let', 'static',
 * 'get', 'set' or 'for-await'.
 */
export function constructs(program: Program): Set<string> {
  const found = new Set<string>();
  for (const node of walk(program)) {
    found.add(`node:${node.type}`);
    if (typeof node.operator === 'string') {
      found.add(`operator:${node.operator}`);
    }
    if (node.type === 'VariableDeclaration') {
      found.add(node.kind as string);
    }
    const callee = node.callee;
    if (node.type === 'NewExpression' && isType(callee, 'Identifier')) {
      found.add(`new:${callee.name as string}`);
    } else if (node.type === 'CallExpression' && isType(callee, 'Identifier')) {
      found.add(`call:${callee.name as string}`);
    } else if (node.type === 'CallExpression' && isType(callee, 'MemberExpression')) {
      found.add(`method:${(callee.property as AnyNode).name as string}`);
    } else if (node.type === 'MethodDefinition') {
      found.add(node.kind as string);
    }
    if (node.type === 'ForOfStatement' && node.await === true) {
      found.add('for-await');
    }
    if (node.static === true) {
      found.add('static');
    }
  }
  return found;
}

const CONSTRUCT_NAMES: Record<string, string> = {
  'node:ArrowFunctionExpression': 'an arrow function (x => ...)',
  'node:ArrayPattern': 'destructuring (const [a, b] = ...)',
  'node:AssignmentPattern': 'a default value (name = value)',
  'node:AwaitExpression': '`await`',
  'node:CatchClause': '`catch`',
  'node:ChainExpression': 'optional chaining (`?.`)',
  'node:ConditionalExpression': 'a conditional expression (test ? a : b)',
  'node:ForOfStatement': 'a `for...of` loop',
  'node:ForStatement': 'a `for` loop with a counter',
  'node:ObjectPattern': 'destructuring (const { a, b } = ...)',
  'node:PrivateIdentifier': 'a private field (#name)',
  'node:RestElement': 'a rest parameter or pattern (`...rest`)',
  'node:SpreadElement': 'spread (`...`)',
  'node:Super': '`super`',
  'node:SwitchStatement': '`switch`',
  'node:TemplateLiteral': 'a template literal (`text ${value}`)',
  'node:WhileStatement': 'a `while` loop',
  'for-await': 'a `for await` loop',
  static: '`static`',
  get: 'a getter (`get name()`)',
};

export function describeConstruct(construct: string): string {
  const named = CONSTRUCT_NAMES[construct];
  if (named !== undefined) {
    return named;
  }
  const [kind, name] = construct.split(/:(.*)/);
  switch (kind) {
    case 'method':
      return `\`.${name}()\``;
    case 'call':
      return `\`${name}()\``;
    case 'new':
      return `\`new ${name}()\``;
    default:
      return `\`${name ?? kind}\``;
  }
}

/**
 * Patterns that work, but have a better way. Each flag has a message and the skill that teaches
 * the better way in the content pack's skills.yaml.
 */
export function findIdiomFlags(program: Program): string[] {
  const flags = new Set<string>();
  for (const node of walk(program)) {
    if (node.type === 'VariableDeclaration' && node.kind === 'var') {
      flags.add('js.var');
    }
    /* `x == null` is a common way to test for null and undefined at once. */
    const isNull = (side: unknown) => isType(side, 'Literal') && side.raw === 'null';
    if (/^[!=]=$/.test(String(node.operator)) && !isNull(node.left) && !isNull(node.right)) {
      flags.add('js.loose-equality');
    }
    if (node.type === 'ForStatement' && onlyIndexes(node)) {
      flags.add('js.index-loop');
    }
  }
  return [...flags].sort();
}

/** Whether a loop is `for (let i = 0; i < xs.length; i++)`, and only uses `i` to read `xs[i]`. */
function onlyIndexes({ init, test, update, body }: AnyNode): boolean {
  if (!isType(init, 'VariableDeclaration') || !isType(test, 'BinaryExpression')) {
    return false;
  }
  const [declared] = init.declarations as { id: AnyNode; init: AnyNode | null }[];
  const limit = test.right;
  if (
    declared?.init?.raw !== '0' ||
    test.operator !== '<' ||
    !isType(limit, 'MemberExpression') ||
    (limit.property as AnyNode).name !== 'length' ||
    !isType(limit.object, 'Identifier') ||
    !isType(update, 'UpdateExpression') ||
    update.operator !== '++'
  ) {
    return false;
  }
  const [index, items] = [declared.id.name, limit.object.name];
  let uses = 0;
  let reads = 0;
  for (const node of walk(body as Node)) {
    uses += Number(node.type === 'Identifier' && node.name === index);
    reads += Number(isRead(node, items, index));
    if (node.type === 'AssignmentExpression' && isRead(node.left as AnyNode, items, index)) {
      return false;
    }
  }
  return uses > 0 && uses === reads;
}

const isRead = (node: AnyNode, items: unknown, index: unknown) =>
  node.type === 'MemberExpression' &&
  node.computed === true &&
  (node.object as AnyNode).name === items &&
  (node.property as AnyNode).name === index;
