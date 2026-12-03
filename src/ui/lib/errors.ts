/** Helpers for calling the engine safely from the UI. Engine functions throw on impossible inputs (and, during
 * development, "not implemented"); the UI must show those messages rather than break. */

export type Attempt<T> = { ok: true; value: T } | { ok: false; error: string };

export function describeError(e: unknown): string {
  if (e instanceof Error) return e.message || e.name;
  if (typeof e === 'string') return e;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

export function attempt<T>(fn: () => T): Attempt<T> {
  try {
    return { ok: true, value: fn() };
  } catch (e) {
    return { ok: false, error: describeError(e) };
  }
}

/** True when an error message comes from an engine stub that has not been implemented yet. */
export function isNotImplemented(message: string): boolean {
  return /not implemented/i.test(message);
}
