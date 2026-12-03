/**
 * Helpers for reading a stored or imported Time & exchange scenario field by field. A field that is present but cannot
 * be used (wrong type, unknown choice, too long) falls back to a default, and every such fallback is listed by path in
 * `warnings`, so that an imported file or a restored session never changes an input without saying so. An absent field
 * takes the default without a warning: files saved before a field existed do not have it.
 */
import { isRecord } from '../../lib/storage';

/** Text of a field, or the fallback (only strings of at most `max` characters are kept). */
export function textValue(v: unknown, fallback: string, max = 64): string {
  return typeof v === 'string' && v.length <= max ? v : fallback;
}

/** "a.b" path of a field, for warnings. */
export function joinPath(path: string, key: string): string {
  return path === '' ? key : `${path}.${key}`;
}

/** Short description of a value read from a file, for warnings. */
export function describeValue(v: unknown): string {
  if (typeof v === 'string') return v.length <= 40 ? `“${v}”` : `a text of ${v.length.toLocaleString('en-US')} characters`;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v === null) return 'null';
  if (Array.isArray(v)) return `a list of ${v.length} item${v.length === 1 ? '' : 's'}`;
  if (typeof v === 'object') return 'an object';
  return typeof v;
}

function kindOf(used: unknown): string | null {
  if (typeof used === 'string') return 'text';
  if (typeof used === 'boolean') return 'true or false';
  return null;
}

/** Warning for one field that could not be used. */
export function replacedText(path: string, value: unknown, used: unknown): string {
  const expected = kindOf(used);
  const why = expected !== null && typeof value !== typeof used ? `is not ${expected}` : 'is not a valid value';
  return `${path}: ${describeValue(value)} ${why}; ${describeValue(used)} was used instead.`;
}

/**
 * List the fields of `raw` that were present but not kept in `clean` (only plain values: nested records report their
 * own fields). `skip` names fields whose replacement is not an input change (e.g. internal ids).
 */
export function reportReplaced(raw: Record<string, unknown>, clean: object, path: string, warnings: string[] | undefined, skip: readonly string[] = []): void {
  if (!warnings) return;
  for (const [key, used] of Object.entries(clean)) {
    if (skip.includes(key) || (typeof used === 'object' && used !== null)) continue;
    const v = raw[key];
    if (v === undefined || v === used) continue;
    warnings.push(replacedText(joinPath(path, key), v, used));
  }
}

/** The record at `raw[key]`, or an empty one; a present value that is not a record is listed in `warnings`. */
export function recordAt(raw: Record<string, unknown>, key: string, path: string, warnings: string[] | undefined): Record<string, unknown> {
  const v = raw[key];
  if (isRecord(v)) return v;
  if (v !== undefined) warnings?.push(`${joinPath(path, key)}: ${describeValue(v)} is not a group of fields; defaults were used instead.`);
  return {};
}

/** A whole record that is present but not a record (e.g. `"wind": 5`), listed in `warnings`. */
export function reportNotRecord(v: unknown, path: string, warnings: string[] | undefined): void {
  if (v !== undefined && !isRecord(v)) warnings?.push(`${path}: ${describeValue(v)} is not a group of fields; defaults were used instead.`);
}
