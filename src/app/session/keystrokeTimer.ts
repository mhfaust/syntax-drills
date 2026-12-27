/** Collects per-exercise typing telemetry. Created when an exercise appears on screen. */
export class KeystrokeTimer {
  private readonly startedAt = performance.now();
  private firstKeyAt: number | null = null;
  private lastKeyAt: number | null = null;
  private longestPause = 0;
  private keystrokes = 0;
  private backspaces = 0;
  /** Time that doesn't count, because the app was at fault. */
  private lost = 0;
  private stoppedAt: number | null = null;

  key(key: string): void {
    const now = this.now();
    if (this.lastKeyAt === null) {
      this.firstKeyAt = now;
    } else {
      this.longestPause = Math.max(this.longestPause, now - this.lastKeyAt);
    }
    this.lastKeyAt = now;
    this.keystrokes += 1;
    if (key === 'Backspace' || key === 'Delete') {
      this.backspaces += 1;
    }
  }

  snapshot() {
    const now = this.now();
    return {
      firstKeyMs: this.firstKeyAt === null ? null : Math.round(this.firstKeyAt - this.startedAt),
      totalMs: Math.round(now - this.startedAt),
      longestPauseMs: Math.round(this.longestPause),
      keystrokes: this.keystrokes,
      backspaces: this.backspaces,
    };
  }

  /** Doesn't count the time from `since` (a `performance.now()`) to the next key or snapshot. */
  stopFrom(since: number): void {
    this.stoppedAt = since;
  }

  private now(): number {
    const now = performance.now();
    if (this.stoppedAt !== null) {
      this.lost += now - this.stoppedAt;
      this.stoppedAt = null;
    }
    return now - this.lost;
  }
}
