// Runs tasks one at a time, in the order they were added.
export function createQueue() {
  let last: Promise<unknown> = Promise.resolve();

  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = last.then(task);
    // The caller gets the error. The queue ignores it so the next task still runs.
    last = result.catch(() => undefined);
    return result;
  };
}
