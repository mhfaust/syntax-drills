import ts from 'typescript-js';

/* Reads how TypeScript is written, apart from what it means. */

/** Every kind of syntax by name. Some numbers have several names, and the first is the real one. */
const KIND_NAMES = new Map<ts.SyntaxKind, string>();
for (const [name, kind] of Object.entries(ts.SyntaxKind)) {
  if (typeof kind === 'number' && !KIND_NAMES.has(kind)) {
    KIND_NAMES.set(kind, name);
  }
}

/** A node and everything inside it. */
export function* walk(node: ts.Node): Generator<ts.Node> {
  yield node;
  const children: ts.Node[] = [];
  ts.forEachChild(node, (child) => void children.push(child));
  for (const child of children) {
    yield* walk(child);
  }
}

/**
 * The kinds of syntax code uses, for a template's `require`. `ReturnType` isn't one of TypeScript's
 * own: it's a function that writes its return type, which the compiler would work out otherwise.
 */
export function constructs(file: ts.SourceFile): Set<string> {
  const found = new Set<string>();
  for (const node of walk(file)) {
    found.add(KIND_NAMES.get(node.kind)!);
    if (ts.isFunctionLike(node) && node.type) {
      found.add('ReturnType');
    }
  }
  return found;
}

const CONSTRUCT_NAMES: Record<string, string> = {
  ArrowFunction: 'an arrow function (`x => ...`)',
  AsExpression: '`as const`',
  AsyncKeyword: '`async`',
  BooleanKeyword: 'the type `boolean`',
  HeritageClause: '`extends` or `implements`',
  InKeyword: '`in`',
  IndexedAccessType: "a part of another type (`Order['address']`)",
  IndexSignature: 'an index signature (`[key: string]: ...`)',
  InstanceOfKeyword: '`instanceof`',
  InterfaceDeclaration: '`interface`',
  IntersectionType: '`&`',
  NeverKeyword: 'the type `never`',
  NumberKeyword: 'the type `number`',
  PrivateKeyword: '`private`',
  ReturnType: 'a return type (`function f(): Type`)',
  SatisfiesExpression: '`satisfies`',
  StringKeyword: 'the type `string`',
  SwitchStatement: '`switch`',
  TypeOperator: '`keyof`',
  TypePredicate: 'a type predicate (`value is Type`)',
  TypeQuery: '`typeof` in a type',
  TypeReference: 'a type by its name',
  UnknownKeyword: 'the type `unknown`',
};

export function describeConstruct(construct: string): string {
  const name = CONSTRUCT_NAMES[construct];
  if (name === undefined) {
    throw new Error(`Add a description of ${construct} to CONSTRUCT_NAMES`);
  }
  return name;
}

export const usesModules = (file: ts.SourceFile): boolean =>
  file.statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) ||
      ts.isExportDeclaration(statement) ||
      ts.isExportAssignment(statement) ||
      (ts.canHaveModifiers(statement) &&
        ts.getModifiers(statement)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)),
  );

/**
 * Patterns that work, but have a better way. Each flag has a message and the skill that teaches
 * the better way in the content pack's skills.yaml.
 */
export function findIdiomFlags(file: ts.SourceFile): string[] {
  const flags = new Set<string>();
  for (const node of walk(file)) {
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      flags.add('ts.any');
    }
    /* `as const` makes a type narrower, which is always safe. */
    if (ts.isNonNullExpression(node) || (ts.isAsExpression(node) && !isConst(node.type))) {
      flags.add('ts.assertion');
    }
  }
  return [...flags].sort();
}

const isConst = (type: ts.TypeNode) =>
  ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName) && type.typeName.text === 'const';

/** The same code with `any` for every type it writes, which checks should notice. */
export function withAny(code: string, file: ts.SourceFile): string {
  const types: ts.TypeNode[] = [];
  const visit = (node: ts.Node) => {
    /* `x is T` can only be a return type, so what's replaced is the T. */
    if (ts.isTypeNode(node) && !ts.isTypePredicateNode(node)) {
      types.push(node);
    } else {
      ts.forEachChild(node, visit);
    }
  };
  visit(file);
  return types.reduceRight(
    (text, type) => `${text.slice(0, type.getStart(file))}any${text.slice(type.end)}`,
    code,
  );
}
