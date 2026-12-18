export interface DurationGuardOptions {
  maxDurationSec: number;
  wrapUpWarningSec: number;
  onWrapUpWarning: () => void | Promise<void>;
  onHardCutoff: () => void | Promise<void>;
}

export class DurationGuard {
  private warningTimer: NodeJS.Timeout | null = null;
  private cutoffTimer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(private readonly options: DurationGuardOptions) {}

  start(): void {
    if (this.stopped) return;

    const maxMs = this.options.maxDurationSec * 1000;
    const warningOffsetMs = this.options.wrapUpWarningSec * 1000;
    const warningDelayMs = Math.max(1000, maxMs - warningOffsetMs);

    if (warningDelayMs < maxMs) {
      this.warningTimer = setTimeout(() => {
        if (!this.stopped) {
          void this.options.onWrapUpWarning();
        }
      }, warningDelayMs);
    }

    this.cutoffTimer = setTimeout(() => {
      if (!this.stopped) {
        this.stopped = true;
        void this.options.onHardCutoff();
      }
    }, maxMs);
  }

  stop(): void {
    this.stopped = true;
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
    if (this.cutoffTimer) {
      clearTimeout(this.cutoffTimer);
      this.cutoffTimer = null;
    }
  }
}
