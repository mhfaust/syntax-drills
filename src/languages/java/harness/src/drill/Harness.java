package drill;

import com.sun.source.tree.CompilationUnitTree;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.io.UncheckedIOException;
import java.lang.reflect.InvocationTargetException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.tools.Diagnostic;
import javax.tools.JavaFileObject;

/**
 * Grades Java exercises, by running the learner's code and the reference solution and comparing
 * what they produce. JavaScript calls `compile` and then `run`, so each can have its own time
 * limit: a slow first `javac` isn't taken for an infinite loop.
 *
 * <p>Both return a GradeResult as JSON. A mistake in the exercise itself is thrown instead.
 */
public final class Harness {
  /** Holds the values an exercise checks, in order. Public because compiled code calls it. */
  public static final class Out {
    final Map<String, Object> values = new LinkedHashMap<>();

    public void put(String name, Object value) {
      values.put(name, value);
    }
  }

  private static final class Run {
    final Out out = new Out();
    String printed;
    Throwable error;
  }

  private static final long LOOP_LIMIT_MS = 2000;
  /**
   * Prefixes of the wrapper classes' names. Each exercise adds a new number, because the reused
   * compiler can remember classes nested in an earlier wrapper. With the same full name, a
   * generic `Box<T>` compiled every other time.
   */
  static final String LEARNER = "Drill";
  private static final String REFERENCE = "Reference";
  private static int exercises = 0;

  private static Compiler compiler;

  /* What `compile` leaves for `run`. */
  private static Compiler.Loader loader;
  private static Program learner;
  private static Program reference;
  private static Instrument instrumented;
  private static List<String> variables;
  private static List<String> checks;
  private static List<String> required;
  private static boolean comparePrinted;

  private Harness() {}

  /** Compiles and runs a small exercise, so the learner's first one isn't the slow one. */
  public static String load() throws Exception {
    String code =
        "List<Integer> squares = new ArrayList<>();\nfor (int n : numbers) squares.add(n * n);";
    String setup = "List<Integer> numbers = List.of(1, 2, 3);";
    String failure = compile("body", setup, code, code, "squares", "", "", "false");
    return failure.isEmpty() ? run() : failure;
  }

  /**
   * Returns "" if the code compiles, otherwise the grade. Lists are one item per line.
   *
   * @param place `body` or `members`; see Program
   */
  public static String compile(
      String place,
      String setup,
      String code,
      String solution,
      String vars,
      String calls,
      String require,
      String stdout)
      throws Exception {
    if (compiler == null) {
      compiler = new Compiler();
    }
    loader = null;
    variables = lines(vars);
    checks = new ArrayList<>(variables);
    checks.addAll(lines(calls));
    required = lines(require);
    comparePrinted = stdout.equals("true");
    boolean members = place.equals("members");
    exercises++;
    learner = new Program(LEARNER + exercises, members, setup, code, checks);

    List<Diagnostic<? extends JavaFileObject>> errors = new ArrayList<>();
    Program program = learner;
    instrumented =
        compiler.with(
            List.of(new Compiler.Source(learner.className, learner.source)),
            errors,
            (task) -> {
              try {
                CompilationUnitTree unit = task.parse().iterator().next();
                /* After a syntax error the tree is only a guess. */
                return errors.isEmpty() ? new Instrument(program, task, unit) : null;
              } catch (IOException e) {
                throw new UncheckedIOException(e);
              }
            });
    if (!errors.isEmpty()) {
      return syntaxError(errors.get(0));
    }

    reference = new Program(REFERENCE + exercises, members, setup, solution, checks);
    loader =
        compiler.compile(
            List.of(
                new Compiler.Source(learner.className, instrumented.source),
                new Compiler.Source(reference.className, reference.source)),
            errors);
    if (loader != null) {
      return "";
    }
    for (Diagnostic<? extends JavaFileObject> error : errors) {
      if (((Compiler.Source) error.getSource()).className.equals(learner.className)) {
        return compileError(error);
      }
    }
    throw new IllegalStateException(
        "The reference solution doesn't compile: " + errors.get(0).getMessage(null));
  }

  /** Runs what `compile` compiled. */
  public static String run() throws Exception {
    Run expected = execute(reference.className);
    if (expected.error != null) {
      throw new IllegalStateException("The reference solution failed", expected.error);
    }
    Guard$.start(LOOP_LIMIT_MS, instrumented.slots.size());
    Run actual = execute(learner.className);
    if (Guard$.tripped) {
      return grade(
          "timeout",
          "java.timeout",
          "Your code ran for more than "
              + LOOP_LIMIT_MS / 1000
              + " seconds. Look for a loop that never ends.",
          null);
    }
    if (actual.error != null) {
      return grade(
          "runtime-error",
          Problems.runtimeClass(actual.error),
          Problems.runtimeMessage(actual.error),
          Problems.runtimeLine(actual.error, learner, instrumented.slots));
    }

    for (String check : checks) {
      Object want = expected.out.values.get(check);
      Object got = actual.out.values.get(check);
      if (!Values.same(want, got)) {
        String verb = variables.contains(check) ? "be" : "give";
        String wanted = Values.show(want);
        String given = Values.show(got);
        if (wanted.equals(given) || differentKind(want, got)) {
          wanted = Values.showWithType(want);
          given = Values.showWithType(got);
        }
        return grade(
            "fail",
            "java.wrong-result",
            "`" + check + "` should " + verb + " " + wanted + ", but "
                + (verb.equals("be") ? "it is " : "gave ") + given + ".",
            null);
      }
    }
    if (comparePrinted && !expected.printed.equals(actual.printed)) {
      return grade(
          "fail",
          "java.wrong-output",
          "Expected this output:\n" + orNothing(expected.printed)
              + "\nYour code printed:\n" + orNothing(actual.printed),
          null);
    }
    for (String construct : required) {
      if (!instrumented.constructs.contains(construct)) {
        return grade(
            "fail",
            "java.missing-construct",
            "This one asks you to use " + describe(construct) + ".",
            null);
      }
    }
    return grade("pass", null, null, null);
  }

  private static Run execute(String className) throws Exception {
    Run run = new Run();
    ByteArrayOutputStream printed = new ByteArrayOutputStream();
    PrintStream console = System.out;
    System.setOut(new PrintStream(printed, true, StandardCharsets.UTF_8));
    try {
      Class<?> type = loader.loadClass(className);
      Object instance = type.getConstructor().newInstance();
      type.getMethod("$run", Out.class).invoke(instance, run.out);
    } catch (InvocationTargetException e) {
      run.error = e.getCause();
      if (run.error instanceof ExceptionInInitializerError && run.error.getCause() != null) {
        run.error = run.error.getCause();
      }
    } finally {
      System.out.flush();
      System.setOut(console);
    }
    run.printed = printed.toString(StandardCharsets.UTF_8).replace("\r\n", "\n");
    return run;
  }

  /* ------------------------------------------------------------- failures */

  private static String syntaxError(Diagnostic<? extends JavaFileObject> error) {
    /* A missing or extra brace is only noticed after the code, in the part we added. */
    if (error.getLineNumber() >= learner.checksStart) {
      return grade(
          "syntax-error",
          "java.mismatched-brace",
          "Check that every bracket, brace and comment you open is closed, and that there are no extra ones.",
          null);
    }
    return grade(
        "syntax-error", Problems.compileClass(error), Problems.compileMessage(error), line(error));
  }

  private static String compileError(Diagnostic<? extends JavaFileObject> error) {
    long check = error.getLineNumber() - learner.checksStart;
    if (check >= 0 && check < checks.size()) {
      return checkError(error, checks.get((int) check));
    }
    if (check >= 0 && error.getCode().contains("unreachable")) {
      return neverEnds();
    }
    String message = Problems.compileMessage(error);
    String redefined = Problems.redefinedName(message);
    /* The learner can't see the first definition in their own code. */
    if (redefined != null && instrumented.given.contains(redefined)) {
      message =
          "`" + redefined + "` is already declared in the Given code, which is included for you. "
              + "Don't declare it again.";
    }
    return grade("compile-error", Problems.compileClass(error), message, line(error));
  }

  /** The learner's code is fine by itself, but doesn't provide what a check needs. */
  private static String checkError(Diagnostic<? extends JavaFileObject> error, String check) {
    if (error.getCode().contains("unreachable")) {
      return neverEnds();
    }
    boolean variable = variables.contains(check);
    if (error.getCode().contains("might.not.have.been.initialized")) {
      return grade(
          "compile-error",
          "java.uninitialized",
          "Make sure `" + check + "` always gets a value.",
          null);
    }
    if (variable) {
      return grade("fail", "java.missing-variable", "Store your answer in `" + check + "`.", null);
    }
    return grade(
        "fail",
        "java.missing-member",
        "`" + check + "` should work, but: " + Problems.compileMessage(error),
        null);
  }

  private static String neverEnds() {
    return grade(
        "compile-error",
        "java.unreachable",
        "Your code never gets to the end. Look for a loop that never ends, or a `return`.",
        null);
  }

  private static Integer line(Diagnostic<?> error) {
    long line = error.getLineNumber();
    return learner.inCode(line) ? learner.codeLine(line) : null;
  }

  private static boolean differentKind(Object a, Object b) {
    return a != null
        && b != null
        && (Values.isWhole(a) != Values.isWhole(b)
            || Values.isDecimal(a) != Values.isDecimal(b)
            || a.getClass().isArray() != b.getClass().isArray()
            || a instanceof Character != b instanceof Character);
  }

  private static String describe(String construct) {
    switch (construct) {
      case "node:ENUM":
        return "an enum";
      case "node:INTERFACE":
        return "an interface";
      case "node:THROW":
        return "`throw`";
      case "node:IF":
        return "an if statement";
      case "node:CONDITIONAL_AND":
        return "`&&`";
      case "node:ENHANCED_FOR_LOOP":
        return "a for-each loop";
      case "node:FOR_LOOP":
        return "a for loop with a counter";
      case "node:WHILE_LOOP":
        return "a while loop";
      case "node:DO_WHILE_LOOP":
        return "a do-while loop";
      case "node:LAMBDA_EXPRESSION":
        return "a lambda";
      case "node:MEMBER_REFERENCE":
        return "a method reference (Type::method)";
      case "node:CONDITIONAL_EXPRESSION":
        return "a conditional expression (cond ? x : y)";
      case "node:SWITCH":
        return "a switch";
      case "node:SWITCH_EXPRESSION":
        return "a switch expression (a switch that gives a value)";
      case "node:RECORD":
        return "a record";
      case "node:BINDING_PATTERN":
        return "a type pattern (x instanceof Type name)";
      case "node:DECONSTRUCTION_PATTERN":
        return "a record pattern (Type(var a, var b))";
      case "text-block":
        return "a text block (\"\"\")";
      case "node:TRY":
        return "try/catch";
      case "node:INSTANCE_OF":
        return "`instanceof`";
      default:
        String name = construct.substring(construct.indexOf(':') + 1);
        return construct.startsWith("method:")
            ? "`" + name + "()`"
            : construct.startsWith("new:")
                ? "`new " + name + "`"
                : construct.startsWith("annotation:") ? "`@" + name + "`" : "`" + name + "`";
    }
  }

  private static String grade(String outcome, String errorClass, String message, Integer line) {
    Map<String, Object> fields = new LinkedHashMap<>();
    fields.put("outcome", outcome);
    if (errorClass != null) {
      fields.put("errorClass", errorClass);
    }
    if (message != null) {
      fields.put("message", message);
    }
    if (line != null) {
      fields.put("line", line);
    }
    /* Java has no idiom checks yet. They come with the skills that teach the idioms. */
    fields.put("idiomFlags", new ArrayList<>());
    return Json.object(fields);
  }

  private static String orNothing(String text) {
    return text.isEmpty() ? "(nothing)" : text;
  }

  private static List<String> lines(String text) {
    return text.isEmpty() ? List.of() : List.of(text.split("\n"));
  }
}
