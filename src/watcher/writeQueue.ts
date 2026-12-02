/**
 * Serialises async writes per key. The conversations table is written with
 * read-modify-write puts: when two writes overlap, the later put wins with the
 * stale record it read, silently dropping the earlier write's fields (a
 * digest, a page list, even a whole message). Chaining every write for one
 * conversation id through this queue removes the race even when callers fire
 * and forget. Queue entries are dropped once idle so the map cannot grow.
 */
const queues = new Map<string, Promise<unknown>>()

export function enqueueWrite<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = queues.get(key) ?? Promise.resolve()
  // Run regardless of whether the previous write succeeded or failed.
  const run = previous.then(task, task)
  const settled = run.then(
    () => undefined,
    () => undefined,
  )
  queues.set(key, settled)
  void settled.then(() => {
    if (queues.get(key) === settled) queues.delete(key)
  })
  return run
}
