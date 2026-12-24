package drill;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.tools.Diagnostic;
import javax.tools.JavaFileObject;

/**
 * Turns Java errors into stable error classes like `java.missing-semicolon`, and into messages.
 * The classes feed session summaries; the learner sees javac's own wording.
 */
final class Problems {
  /** Checked in order against javac's error code; the first match wins. */
  private static final String[][] COMPILE_CLASSES = {
    {"cant.resolve", "java.unknown-name"},
    {"doesnt.exist", "java.unknown-name"},
    {"prob.found.req", "java.type-mismatch"},
    {"incompatible", "java.type-mismatch"},
    {"incomparable", "java.type-mismatch"},
    {"operator.cant.be.applied", "java.type-mismatch"},
    {"cant.apply", "java.wrong-arguments"},
    {"already.defined", "java.already-defined"},
    {"might.not.have.been.initialized", "java.uninitialized"},
    {"var.might.already.be.assigned", "java.final-reassigned"},
    {"cant.assign.val", "java.final-reassigned"},
    {"cant.ref.non.effectively.final", "java.not-effectively-final"},
    {"missing.ret.stmt", "java.missing-return"},
    {"unreachable", "java.unreachable"},
    {"does.not.override", "java.missing-method"},
    {"unclosed.str", "java.unclosed-string"},
    {"unclosed.char", "java.unclosed-string"},
    {"premature.eof", "java.mismatched-brace"},
    {"not.exhaustive", "java.not-exhaustive"},
    {"not.stmt", "java.not-a-statement"},
  };

  private static final Map<String, String> RUNTIME_CLASSES =
      Map.of(
          "NullPointerException", "java.null-pointer",
          "ArrayIndexOutOfBoundsException", "java.index-out-of-bounds",
          "StringIndexOutOfBoundsException", "java.index-out-of-bounds",
          "IndexOutOfBoundsException", "java.index-out-of-bounds",
          "ClassCastException", "java.class-cast",
          "NumberFormatException", "java.number-format",
          "ArithmeticException", "java.arithmetic",
          "UnsupportedOperationException", "java.unsupported-operation",
          "ConcurrentModificationException", "java.concurrent-modification",
          "NoSuchElementException", "java.no-such-element");

  /** For exceptions the JVM raises itself, which CheerpJ leaves without a message. */
  private static final Map<String, String> EXPLANATIONS =
      Map.of(
          "NullPointerException", "something used here is null",
          "ArrayIndexOutOfBoundsException", "that index is outside the array",
          "StringIndexOutOfBoundsException", "that index is outside the string",
          "IndexOutOfBoundsException", "that index is out of bounds",
          "ClassCastException", "that object isn't of the type it's cast to",
          "ArithmeticException", "division by zero",
          "NegativeArraySizeException", "an array can't have a negative size",
          "UnsupportedOperationException", "this collection can't be changed",
          "ConcurrentModificationException", "the collection changed while looping over it");

  /** A StackOverflowError has this many frames; CheerpJ reports it as something else. */
  private static final int DEEP = 900;

  private static final Pattern REDEFINED =
      Pattern.compile("[a-z ]+ (\\w+)(?:[<(].*)? is already defined");

  private Problems() {}

  static String compileClass(Diagnostic<?> error) {
    String code = error.getCode();
    if (code.startsWith("compiler.err.expected")) {
      return error.getMessage(Locale.ENGLISH).startsWith("';'")
          ? "java.missing-semicolon"
          : "java.syntax";
    }
    for (String[] rule : COMPILE_CLASSES) {
      if (code.contains(rule[0])) {
        return rule[1];
      }
    }
    return "java.compile-error";
  }

  /** javac's message on one line, without the parts that describe the wrapper class. */
  static String compileMessage(Diagnostic<? extends JavaFileObject> error) {
    List<String> parts = new ArrayList<>();
    for (String line : error.getMessage(Locale.ENGLISH).split("\n")) {
      String part = line.trim().replaceAll("\\s+", " ");
      if (part.startsWith("location:")) {
        break;
      }
      if (!part.isEmpty()) {
        parts.add(part.replaceFirst("^symbol: ", ""));
      }
    }
    return withoutWrapper(String.join(": ", parts).replaceAll("[:;]?: ", ": "));
  }

  /**
   * The name a message like `variable total is already defined` is about, or null. A clash inside
   * one of the learner's own classes or methods says where it is, so it doesn't match.
   */
  static String redefinedName(String message) {
    Matcher matcher = REDEFINED.matcher(message);
    return matcher.matches() ? matcher.group(1) : null;
  }

  /** Hides the class and method around the code, and shortens `java.lang.String`. */
  private static String withoutWrapper(String message) {
    String wrapper = Harness.LEARNER + "\\d+";
    return message
        .replaceAll("\\bjava\\.(?:[a-z]+\\.)+(?=[A-Z])", "")
        .replaceAll("\\b" + wrapper + "\\.(?=\\w)", "")
        .replaceAll(" in (method \\$run\\([^)]*\\)|class " + wrapper + "(?![\\w$]))", "");
  }

  static boolean isStackOverflow(Throwable error) {
    return error instanceof StackOverflowError
        || (error.getMessage() == null && error.getStackTrace().length > DEEP);
  }

  static String runtimeClass(Throwable error) {
    return isStackOverflow(error)
        ? "java.stack-overflow"
        : RUNTIME_CLASSES.getOrDefault(error.getClass().getSimpleName(), "java.runtime-error");
  }

  static String runtimeMessage(Throwable error) {
    if (isStackOverflow(error)) {
      return "StackOverflowError: a method keeps calling itself. Check when it should stop.";
    }
    String name = Values.name(error.getClass());
    String detail = error.getMessage() != null ? error.getMessage() : EXPLANATIONS.get(name);
    return detail == null ? name : name + ": " + detail;
  }

  /**
   * The line that threw. A real JVM's stack trace has it. CheerpJ's only names the methods, so
   * there it's the last line that method reached.
   */
  static Integer runtimeLine(Throwable error, Program program, List<String> slots) {
    for (StackTraceElement frame : error.getStackTrace()) {
      String type = frame.getClassName();
      if (!type.equals(program.className) && !type.startsWith(program.className + "$")) {
        continue;
      }
      if (frame.getLineNumber() > 0) {
        if (program.inCode(frame.getLineNumber())) {
          return program.codeLine(frame.getLineNumber());
        }
        continue;
      }
      int slot = slots.indexOf(slotOf(frame));
      if (slot >= 0 && Guard$.lines[slot] > 0) {
        return Guard$.lines[slot];
      }
    }
    return null;
  }

  /** `Drill$1Point.lambda$move$0` → `Point.move lambda`, as Instrument names it. */
  private static String slotOf(StackTraceElement frame) {
    String type = frame.getClassName();
    String className = type.substring(type.lastIndexOf('$') + 1).replaceFirst("^\\d+", "");
    String method = frame.getMethodName();
    if (method.startsWith("lambda$")) {
      method = method.substring("lambda$".length(), method.lastIndexOf('$'));
      method = (method.equals("new") ? "<init>" : method) + " lambda";
    }
    return Instrument.slotName(className, method);
  }
}
