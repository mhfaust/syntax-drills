package drill;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * Runs the harness on a real JVM for tests and content checks. Each input line is an exercise:
 * the arguments of `Harness.compile` in base64, separated by commas. Each output line is a grade,
 * or `!` and what's wrong with the exercise.
 */
public final class Cli {
  private Cli() {}

  public static void main(String[] args) throws Exception {
    PrintStream out = new PrintStream(System.out, true, StandardCharsets.UTF_8);
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    for (String line = in.readLine(); line != null; line = in.readLine()) {
      String[] a = line.split(",", -1);
      for (int i = 0; i < a.length; i++) {
        a[i] = new String(Base64.getDecoder().decode(a[i]), StandardCharsets.UTF_8);
      }
      try {
        String failure = Harness.compile(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
        out.println(failure.isEmpty() ? Harness.run() : failure);
      } catch (Exception e) {
        String cause = e.getCause() == null ? "" : ": " + e.getCause();
        out.println("!" + (e.getMessage() + cause).replace('\n', ' '));
      }
    }
  }
}
