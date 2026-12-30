import { expect, it } from "vitest";
import { createQueue } from "./queue.ts";

it("finishes each task before starting the next", async () => {
  const enqueue = createQueue();
  const log: string[] = [];
  const task = (name: string, delay: number) => async () => {
    log.push(`${name} starts`);
    await new Promise((resolve) => setTimeout(resolve, delay));
    log.push(`${name} ends`);
  };
  await Promise.all([enqueue(task("slow", 10)), enqueue(task("fast", 0))]);
  expect(log).toEqual(["slow starts", "slow ends", "fast starts", "fast ends"]);
});

it("reports a failure to its caller and continues", async () => {
  const enqueue = createQueue();
  const failed = enqueue(() => Promise.reject(new Error("no space")));
  const next = enqueue(() => Promise.resolve("done"));
  await expect(failed).rejects.toThrow("no space");
  await expect(next).resolves.toBe("done");
});
