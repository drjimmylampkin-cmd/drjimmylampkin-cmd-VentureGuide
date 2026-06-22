import { describe, expect, it } from "vitest";
import {
  registerMicroTask,
  runMicroTask,
  listMicroTasks,
} from "../server/orchestration/microtask-registry";

describe("microtask registry", () => {
  it("returns ok with handler data when handler resolves", async () => {
    registerMicroTask("audit.record", async (input) => ({
      echoed: input,
      stamped: true,
    }));

    const result = await runMicroTask("audit.record", { foo: "bar" });

    expect(result.ok).toBe(true);
    expect(result.task).toBe("audit.record");
    expect(result.data).toMatchObject({ stamped: true });
    expect(result.warnings).toEqual([]);
    expect(typeof result.durationMs).toBe("number");
  });

  it("returns ok=false with warnings when handler throws", async () => {
    registerMicroTask("ml.predict", async () => {
      throw new Error("boom");
    });

    const result = await runMicroTask("ml.predict", {});

    expect(result.ok).toBe(false);
    expect(result.error).toBe("boom");
    expect(result.warnings).toContain("task_failed");
  });

  it("listMicroTasks includes registered names", () => {
    registerMicroTask("audit.record", async () => ({}));
    const names = listMicroTasks();
    expect(names).toContain("audit.record");
  });
});
