import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DurationGuard } from "../src/streams/shared/durationGuard.js";

describe("DurationGuard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires wrap-up warning before hard cutoff", () => {
    const onWrapUpWarning = vi.fn();
    const onHardCutoff = vi.fn();

    const guard = new DurationGuard({
      maxDurationSec: 180,
      wrapUpWarningSec: 20,
      onWrapUpWarning,
      onHardCutoff,
    });

    guard.start();
    vi.advanceTimersByTime(159_000);
    expect(onWrapUpWarning).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1_000);
    expect(onWrapUpWarning).toHaveBeenCalledTimes(1);
    expect(onHardCutoff).not.toHaveBeenCalled();

    vi.advanceTimersByTime(20_000);
    expect(onHardCutoff).toHaveBeenCalledTimes(1);
  });

  it("cancels timers when stopped early", () => {
    const onWrapUpWarning = vi.fn();
    const onHardCutoff = vi.fn();

    const guard = new DurationGuard({
      maxDurationSec: 180,
      wrapUpWarningSec: 20,
      onWrapUpWarning,
      onHardCutoff,
    });

    guard.start();
    guard.stop();
    vi.advanceTimersByTime(200_000);

    expect(onWrapUpWarning).not.toHaveBeenCalled();
    expect(onHardCutoff).not.toHaveBeenCalled();
  });
});
