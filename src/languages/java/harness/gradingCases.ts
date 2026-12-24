import type { GradeResult } from '@/core/ports/language';
import type { JavaPayload } from '@/languages/java/javaTemplate';

/*
 * What the grader should say about good and bad answers. In a file of its own so the same cases
 * can run on a real JDK (harness.test.ts) and in the browser's CheerpJ.
 */

export type GradingCase = {
  name: string;
  payload: JavaPayload;
  code: string;
  /** `message` only has to be contained in the real one. */
  expected: Partial<GradeResult>;
};

const payload = (fields: Partial<JavaPayload> & { solution: string }): JavaPayload => ({
  place: 'body',
  setup: '',
  vars: [],
  calls: [],
  stdout: false,
  require: [],
  ...fields,
});

const total = payload({
  setup: 'int[] nums = {3, 5, 8};',
  solution: 'int total = 0;\nfor (int n : nums) {\n  total += n;\n}',
  vars: ['total'],
});
const names = payload({
  setup: 'List<String> names = List.of("Ana", "Bo", "Cy", "Ana");',
  solution:
    'List<String> result = names.stream().filter(n -> n.length() > 2).collect(Collectors.toList());',
  vars: ['result'],
  require: ['method:stream'],
});
const average = payload({
  setup: 'int a = 4;\nint b = 2;',
  solution: 'double avg = (a + b) / 2.0;',
  vars: ['avg'],
});
const twice = payload({
  place: 'members',
  solution: 'int twice(int n) {\n  return n * 2;\n}',
  calls: ['twice(4)', 'twice(-1)'],
});
const point = payload({
  place: 'members',
  solution:
    'class Point {\n  private final int x;\n  Point(int x) { this.x = x; }\n  int getX() { return x; }\n}',
  calls: ['new Point(3).getX()', 'new Point(4)'],
});
const print = payload({
  setup: 'int n = 3;',
  solution: 'for (int i = n; i > 0; i--) {\n  System.out.println(i);\n}',
  stdout: true,
});
const free = payload({ solution: 'int n = 0;', vars: ['n'] });

const record = payload({
  place: 'members',
  solution: 'record Point(int x, int y) {\n  int sum() { return x + y; }\n}',
  calls: ['new Point(1, 2)', 'new Point(1, 2).sum()'],
  require: ['node:RECORD'],
});
const size = payload({
  setup: 'int n = 3;',
  solution:
    'String size = switch (n) {\n  case 1 -> "small";\n  case 3 -> "medium";\n  default -> "large";\n};',
  vars: ['size'],
  require: ['node:SWITCH_EXPRESSION'],
});
const text = payload({
  solution: 'String text = """\n    a\n      b\n    """;',
  vars: ['text'],
  require: ['text-block'],
});
const shapes = payload({
  place: 'members',
  setup:
    'sealed interface Shape permits Circle, Box { }\nrecord Circle(int r) implements Shape { }\nrecord Box(int w, int h) implements Shape { }',
  solution:
    'int area(Shape shape) {\n  return switch (shape) {\n    case Circle c when c.r() > 10 -> -1;\n    case Circle c -> 3 * c.r() * c.r();\n    case Box(int w, var h) -> w * h;\n  };\n}',
  calls: ['area(new Circle(2))', 'area(new Circle(11))', 'area(new Box(2, 5))'],
  require: ['node:DECONSTRUCTION_PATTERN'],
});

const pass = (name: string, p: JavaPayload, code = p.solution): GradingCase => ({
  name,
  payload: p,
  code,
  expected: { outcome: 'pass' },
});
const miss = (
  name: string,
  p: JavaPayload,
  code: string,
  outcome: GradeResult['outcome'],
  errorClass: string,
  message?: string,
  line?: number,
): GradingCase => ({
  name,
  payload: p,
  code,
  expected: {
    outcome,
    errorClass,
    ...(message !== undefined && { message }),
    ...(line !== undefined && { line }),
  },
});

export const GRADING_CASES: GradingCase[] = [
  /* Right answers, including ones that differ from the reference. */
  pass('reference', total),
  pass(
    'var and long',
    total,
    'var total = 0L;\nfor (int i = 0; i < nums.length; i++) total += nums[i];',
  ),
  pass('stream', names),
  pass(
    'another kind of list',
    { ...names, require: [] },
    'List<String> result = new ArrayList<>();\nfor (String n : names) if (n.length() > 2) result.add(n);',
  ),
  pass(
    'typed imports',
    names,
    `import java.util.List;\nimport java.util.stream.*;\n${names.solution}`,
  ),
  pass('method', twice, 'static int twice(int number) { return number + number; }'),
  pass('class, compared by its fields', point),
  pass('printing', print, 'while (n > 0) System.out.println(n--);'),
  pass(
    'nested ifs without braces keep their else',
    free,
    'int n;\nif (true) if (false) n = 1; else n = 0; else n = 2;',
  ),
  pass(
    'this() and super() stay first',
    payload({
      place: 'members',
      solution: 'class A { int v; A() { this(7); } A(int v) { super(); this.v = v; } }',
      calls: ['new A().v'],
    }),
  ),
  pass(
    'switch, labels, enum and interface',
    payload({
      place: 'members',
      solution:
        'enum Size { S, L }\ninterface Named { default String name2() { return "x"; } }\nString pick(Size s) {\n  outer:\n  for (;;) {\n    switch (s) {\n      case S: break outer;\n      default: return "large";\n    }\n  }\n  return "small";\n}',
      calls: ['pick(Size.S)', 'pick(Size.L)', 'Size.L', 'new Named() {}.name2()'],
    }),
  ),
  pass(
    'arrays and maps',
    payload({
      solution:
        'int[][] g = {{1, 2}, {3}};\nMap<Character, Integer> m = new TreeMap<>(Map.of(\'a\', 1));\nOptional<String> o = Optional.of("x");',
      vars: ['g', 'm', 'o'],
    }),
  ),

  /* Newer Java. */
  pass('record', record),
  pass(
    'record, compact constructor and method',
    record,
    'record Point(int x, int y) {\n  Point {\n    if (x < 0) throw new IllegalArgumentException("x");\n  }\n  int sum() { return x + y; }\n}',
  ),
  pass('switch expression', size),
  pass(
    'switch expression with yield and several labels',
    size,
    'String size = switch (n) {\n  case 1, 2 -> "small";\n  case 3 -> {\n    String s = "me";\n    yield s + "dium";\n  }\n  default -> throw new IllegalStateException();\n};',
  ),
  pass(
    'arrow switch statement',
    { ...size, require: [] },
    'String size;\nswitch (n) {\n  case 1 -> size = "small";\n  case 3 -> size = "medium"; // three\n  default -> size = "large" /* ; */;\n}',
  ),
  pass(
    'comment before a semicolon in a switch',
    size,
    'String size = switch (n) { case 3 -> "medium" /* ; */; default -> "x"; };',
  ),
  pass('text block', text),
  pass(
    'generic class',
    payload({
      place: 'members',
      solution:
        'class Box<T> {\n  T value;\n  Box(T value) { this.value = value; }\n  T get() { return value; }\n}',
      calls: ['new Box<>(3).get() + 1', 'new Box<>("a").get()'],
    }),
  ),
  pass('pattern matching', shapes),
  pass(
    'instanceof pattern used after an early return',
    payload({
      place: 'members',
      solution:
        'int size(Object o) {\n  if (!(o instanceof String s)) return -1;\n  return s.length();\n}',
      calls: ['size("abc")', 'size(4)'],
      require: ['node:BINDING_PATTERN'],
    }),
  ),
  pass(
    'toList, var and local records',
    payload({
      setup: 'List<String> names = List.of("Ana", "Bo");',
      solution:
        'record Row(String name, int size) { }\nvar rows = names.stream().map(n -> new Row(n, n.length())).toList();',
      vars: ['rows'],
      require: ['var', 'method:toList'],
    }),
  ),
  pass(
    'sequenced collections, unnamed variables and code before super()',
    payload({
      place: 'members',
      solution:
        'class Base { final int v; Base(int v) { this.v = v; } }\nclass Sub extends Base {\n  Sub(int v) {\n    if (v < 0) throw new IllegalArgumentException();\n    super(v + 1);\n  }\n}\nint count(List<String> items) {\n  int n = 0;\n  for (var _ : items) n++;\n  return n;\n}',
      calls: ['new Sub(1).v', 'count(List.of("a", "b"))', 'List.of(1, 2).getLast()'],
    }),
  ),
  miss(
    'record with another value',
    record,
    'record Point(int x, int y) {\n  int sum() { return x; }\n}',
    'fail',
    'java.wrong-result',
    '`new Point(1, 2).sum()` should give 3, but gave 1.',
  ),
  miss(
    'old switch where a switch expression is asked for',
    size,
    'String size;\nswitch (n) {\n  case 3: size = "medium"; break;\n  default: size = "x";\n}',
    'fail',
    'java.missing-construct',
    'a switch expression',
  ),
  miss(
    'no text block',
    text,
    'String text = "a\\n  b\\n";',
    'fail',
    'java.missing-construct',
    'a text block',
  ),
  miss(
    'switch not exhaustive',
    size,
    'String size = switch (n) {\n  case 3 -> "medium";\n};',
    'compile-error',
    'java.not-exhaustive',
    'does not cover all possible input values',
    1,
  ),
  miss(
    'error in a switch result',
    size,
    'int[] a = {};\nString size = switch (n) {\n  case 1 -> "small";\n  case 3 ->\n    "medium" + a[n];\n  default -> "large";\n};',
    'runtime-error',
    'java.index-out-of-bounds',
    undefined,
    5,
  ),
  miss(
    'error in an arrow case',
    { ...size, require: [] },
    'int[] a = {};\nString size = "";\nswitch (n) {\n  case 1 -> size = "small";\n  case 3 -> size = "" + a[n];\n  default -> size = "large";\n}',
    'runtime-error',
    'java.index-out-of-bounds',
    undefined,
    5,
  ),
  miss(
    'error in a record',
    record,
    'record Point(int x, int y) {\n  int sum() {\n    int zero = 0;\n    return x / zero;\n  }\n}',
    'runtime-error',
    'java.arithmetic',
    undefined,
    4,
  ),

  miss(
    'variable declared twice',
    payload({ setup: 'int a = 1;', solution: 'int b = a;', vars: ['b'] }),
    'int a = 2;',
    'compile-error',
    'java.already-defined',
    '`a` is already declared in the Given code',
    1,
  ),
  miss(
    'given method written again',
    payload({
      place: 'members',
      setup: 'int one() { return 1; }',
      solution: 'int two() { return one() + 1; }',
      calls: ['two()'],
    }),
    'int one() { return 1; }',
    'compile-error',
    'java.already-defined',
    '`one` is already declared in the Given code',
    1,
  ),
  miss(
    'given class written again',
    payload({
      setup: 'class Box { }',
      solution: 'Box box = new Box();\nboolean made = box != null;',
      vars: ['made'],
    }),
    'class Box { }',
    'compile-error',
    'java.already-defined',
    '`Box` is already declared in the Given code',
    1,
  ),
  miss(
    'given record written again among members',
    payload({
      place: 'members',
      setup: 'record Point(int x) { }',
      solution: 'int two() { return new Point(2).x(); }',
      calls: ['two()'],
    }),
    'record Point(int x) { }',
    'compile-error',
    'java.already-defined',
    '`Point` is already declared in the Given code',
    1,
  ),
  miss(
    'own variable declared twice',
    payload({ setup: 'int a = 1;', solution: 'int b = a;', vars: ['b'] }),
    'int b = a;\nint b = 2;',
    'compile-error',
    'java.already-defined',
    'variable b is already defined',
    2,
  ),
  miss(
    'own field declared twice, named like a given variable',
    payload({ setup: 'int a = 1;', solution: 'int b = a;', vars: ['b'] }),
    'class Own {\n  int a;\n  int a;\n}\nint b = a;',
    'compile-error',
    'java.already-defined',
    'variable a is already defined in class Own',
    3,
  ),
  miss(
    'closed by hand instead of try-with-resources',
    payload({
      setup:
        'int[] closed = {0};\nclass Log implements AutoCloseable {\n  public void close() { closed[0]++; }\n}',
      solution: 'try (Log log = new Log()) { }',
      calls: ['closed[0]'],
      require: ['try-with-resources'],
    }),
    'Log log = new Log();\ntry { } finally { log.close(); }',
    'fail',
    'java.missing-construct',
    '`try-with-resources`',
  ),
  miss(
    'no finally',
    payload({
      solution: 'int a = 0;\ntry { a++; } finally { a++; }',
      vars: ['a'],
      require: ['finally'],
    }),
    'int a = 2;',
    'fail',
    'java.missing-construct',
    '`finally`',
  ),
  miss(
    'stream not collected',
    payload({
      solution: 'List<Integer> a = Stream.of(1).collect(Collectors.toList());',
      vars: ['a'],
    }),
    'Stream<Integer> s = Stream.of(1);\nList<Integer> a = s;',
    'compile-error',
    'java.type-mismatch',
    'types: Stream<Integer> cannot',
    2,
  ),
  miss(
    'field not private',
    payload({
      place: 'members',
      solution: 'class User {\n  private int age = 3;\n}',
      calls: ['new User().age'],
      require: ['modifier:private'],
    }),
    'class User {\n  int age = 3;\n}',
    'fail',
    'java.missing-construct',
    '`private`',
  ),

  /* Wrong answers. */
  miss(
    'wrong value',
    total,
    'int total = nums[0];',
    'fail',
    'java.wrong-result',
    '`total` should be 16, but it is 3.',
  ),
  miss(
    'integer division',
    average,
    'int avg = (a + b) / 2;',
    'fail',
    'java.wrong-result',
    '3.0 (double), but it is 3 (int)',
  ),
  miss(
    'string, not char',
    payload({ solution: "char c = 'a';", vars: ['c'] }),
    'String c = "a";',
    'fail',
    'java.wrong-result',
    "'a' (char)",
  ),
  miss(
    'wrong return',
    twice,
    'int twice(int n) { return n + 2; }',
    'fail',
    'java.wrong-result',
    '`twice(4)` should give 8, but gave 6.',
  ),
  miss(
    'wrong output',
    print,
    'System.out.println(n);',
    'fail',
    'java.wrong-output',
    'Expected this output:\n3\n2\n1',
  ),
  miss('empty', total, '', 'fail', 'java.missing-variable', 'Store your answer in `total`.'),
  miss(
    'missing method',
    twice,
    'int doubled(int n) { return n * 2; }',
    'fail',
    'java.missing-member',
    'method twice(int)',
  ),
  miss(
    'missing construct',
    { ...total, require: ['node:ENHANCED_FOR_LOOP'] },
    'int total = nums[0] + nums[1] + nums[2];',
    'fail',
    'java.missing-construct',
    'a for-each loop',
  ),
  miss(
    'setup does not count as a construct',
    {
      ...total,
      setup: 'int[] nums = {3, 5, 8};\nfor (int q : nums) { }',
      require: ['node:ENHANCED_FOR_LOOP'],
    },
    'int total = 16;',
    'fail',
    'java.missing-construct',
  ),

  /* Code that doesn't compile. */
  miss(
    'semicolon',
    total,
    'int x = 1;\nint total = 16',
    'syntax-error',
    'java.missing-semicolon',
    "';' expected",
    2,
  ),
  miss(
    'unclosed brace',
    total,
    'int total = 0;\nfor (int n : nums) {\n  total += n;',
    'syntax-error',
    'java.mismatched-brace',
    'closed',
  ),
  miss(
    'unclosed string',
    free,
    'int n = 0;\nString s = "a;',
    'syntax-error',
    'java.unclosed-string',
    undefined,
    2,
  ),
  miss(
    'type mismatch',
    free,
    'int n = "a";',
    'compile-error',
    'java.type-mismatch',
    'String cannot be converted to int',
    1,
  ),
  miss(
    'unknown name',
    total,
    'int total = 0;\nfor (int n : numz) {\n  total += n;\n}',
    'compile-error',
    'java.unknown-name',
    'cannot find symbol: variable numz',
    2,
  ),
  miss(
    'redeclared',
    total,
    'int nums = 1;\nint total = 16;',
    'compile-error',
    'java.already-defined',
    '`nums` is already declared in the Given code',
    1,
  ),
  miss(
    'missing return',
    twice,
    'int twice(int n) {\n  n *= 2;\n}',
    'compile-error',
    'java.missing-return',
    undefined,
    3,
  ),
  miss(
    'maybe unset',
    free,
    'int n;\nif (Math.random() > 2) { n = 1; }',
    'compile-error',
    'java.uninitialized',
    'always gets a value',
  ),

  /* Code that fails while running. */
  miss(
    'array index',
    total,
    'int k = 3;\nint total = 0;\ntotal = nums[k];',
    'runtime-error',
    'java.index-out-of-bounds',
    'ArrayIndexOutOfBoundsException: ',
    3,
  ),
  miss(
    'null',
    free,
    'String s = null;\nint n =\n  s.length();',
    'runtime-error',
    'java.null-pointer',
    'NullPointerException: ',
  ),
  miss(
    'division',
    free,
    'int zero = 0;\nint n = 1 / zero;',
    'runtime-error',
    'java.arithmetic',
    'ArithmeticException: ',
    2,
  ),
  miss(
    'list index',
    names,
    'List<String> result = new ArrayList<>();\nresult.get(2);',
    'runtime-error',
    'java.index-out-of-bounds',
    'Index 2 out of bounds',
    2,
  ),
  miss(
    'unchangeable list',
    names,
    'names.stream();\nList<String> result = names;\nresult.add("x");',
    'runtime-error',
    'java.unsupported-operation',
    'UnsupportedOperationException: ',
    3,
  ),
  miss(
    'inside a lambda',
    names,
    'List<String> result = names.stream().map(n -> {\n  int k = 5;\n  return n.substring(k);\n}).collect(Collectors.toList());',
    'runtime-error',
    'java.index-out-of-bounds',
    undefined,
    3,
  ),
  miss(
    'after a helper returned',
    twice,
    'int one() {\n  return 1;\n}\nint twice(int n) {\n  int zero = one() - 1;\n  return n / zero;\n}',
    'runtime-error',
    'java.arithmetic',
    undefined,
    6,
  ),
  miss(
    'in a class method',
    point,
    'class Point {\n  int x;\n  Point(int x) { this.x = x; }\n  int getX() {\n    int[] a = {};\n    return a[x];\n  }\n}',
    'runtime-error',
    'java.index-out-of-bounds',
    undefined,
    6,
  ),
  miss(
    'in an if without braces',
    free,
    'int[] a = {1};\nint n = 1;\nif (n > 0)\n  n = a[n];',
    'runtime-error',
    'java.index-out-of-bounds',
    undefined,
    4,
  ),
  miss(
    'own exception',
    free,
    'int n = 0;\nif (n == 0) throw new IllegalStateException("no stock");',
    'runtime-error',
    'java.runtime-error',
    'IllegalStateException: no stock',
    2,
  ),
  miss(
    'recursion',
    twice,
    'int twice(int n) {\n  return twice(n) + 1;\n}',
    'runtime-error',
    'java.stack-overflow',
    'keeps calling itself',
    2,
  ),

  /* Code that never ends. */
  miss(
    'while',
    free,
    'int n = 0;\nwhile (n >= 0) { n = 1; }',
    'timeout',
    'java.timeout',
    '2 seconds',
  ),
  miss('empty body', free, 'int n = 1;\nwhile (n > 0);', 'timeout', 'java.timeout'),
  miss(
    'caught Throwable',
    free,
    'int n = 0;\ntry {\n  while (n == 0) { }\n} catch (Throwable t) { }',
    'timeout',
    'java.timeout',
  ),
  miss(
    'while (true)',
    free,
    'int n = 0;\nwhile (true) { n++; }',
    'compile-error',
    'java.unreachable',
    'never gets to the end',
  ),

  /* The next exercise is unaffected by all of the above. */
  pass('still works', total),
];
