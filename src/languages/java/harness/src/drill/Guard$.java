package drill;

/**
 * What instrumented learner code calls while it runs. `tick` in every loop body stops a loop
 * that runs too long, without replacing the JVM. `at` before every statement records its line,
 * because CheerpJ's stack traces have method names but no line numbers. The `$` keeps the name
 * clear of learner code.
 */
public final class Guard$ {
  /** Not an Exception, so that `catch (Exception e)` in a loop doesn't swallow it. */
  static final class LoopLimit extends Error {
    private static final long serialVersionUID = 1;

    LoopLimit() {
      super(null, null, false, false);
    }
  }

  private static long deadline;
  private static int ticks;
  /** Stays set even if learner code catches the LoopLimit. */
  static boolean tripped;
  /** The last line reached in each method; see Instrument for the slots. */
  static int[] lines = {};

  private Guard$() {}

  static void start(long limitMs, int slots) {
    deadline = System.nanoTime() + limitMs * 1_000_000L;
    ticks = 0;
    tripped = false;
    lines = new int[slots];
  }

  public static void tick() {
    if (tripped || ((++ticks & 255) == 0 && System.nanoTime() > deadline)) {
      tripped = true;
      throw new LoopLimit();
    }
  }

  public static void at(int slot, int line) {
    lines[slot] = line;
  }
}
