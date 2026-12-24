package drill;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * An exercise's code wrapped in a class. The code gets lines of its own, so a line in the class
 * maps back to a line the learner sees:
 *
 * <pre>
 * line 1      imports, the class, and (for a `body`) the method
 * ...         setup
 * ...         the learner's code or the reference solution
 * ...         one line per check, storing the value in $out
 * </pre>
 *
 * A `body` is statements inside a method. `members` are methods, fields and types.
 */
final class Program {
  private static final String IMPORTS =
      "import java.util.*; import java.util.function.*; import java.util.stream.*; "
          + "import drill.Guard$; ";
  private static final Pattern IMPORT_LINE =
      Pattern.compile("^[ \\t]*import\\s+(?:static\\s+)?[\\w.]+(?:\\.\\*)?\\s*;[ \\t]*$", Pattern.MULTILINE);

  final String className;
  final String source;
  /** 1-based lines of the wrapped class: the code is from codeStart up to checksStart. */
  final int codeStart;
  final int checksStart;

  Program(String className, boolean members, String setup, String code, List<String> checks) {
    this.className = className;
    /* An import is only legal at the top. The usual ones are there, but typing one is fine. */
    StringBuilder imports = new StringBuilder(IMPORTS);
    Matcher matcher = IMPORT_LINE.matcher(code);
    StringBuffer body = new StringBuffer();
    while (matcher.find()) {
      imports.append(matcher.group().trim()).append(' ');
      matcher.appendReplacement(body, "");
    }
    matcher.appendTail(body);

    String run = "public void $run(drill.Harness.Out $out) throws Exception {";
    String head = imports + "public class " + className + " { " + (members ? "" : run) + "\n";
    String before = head + setup + "\n";
    StringBuilder all = new StringBuilder(before).append(body).append('\n');
    codeStart = lineCount(before);
    if (members) {
      all.append(run).append('\n');
    }
    checksStart = lineCount(all.toString());
    for (String check : checks) {
      all.append("$out.put(").append(Json.string(check)).append(", ").append(check).append(");\n");
    }
    source = all.append("} ").append("}").toString();
  }

  private static int lineCount(String text) {
    return (int) text.chars().filter((c) -> c == '\n').count() + 1;
  }

  int codeLine(long line) {
    return (int) line - codeStart + 1;
  }

  boolean inCode(long line) {
    return line >= codeStart && line < checksStart;
  }
}
