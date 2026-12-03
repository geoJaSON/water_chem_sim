/** Text search helpers shared by the claims table, bibliography and glossary of the Science tab (pure). */

/** Case- and accent-insensitive normalisation for searching. */
export function normalizeForSearch(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** True when every whitespace-separated term of `query` occurs in at least one of `fields`. */
export function matchesQuery(query: string, fields: readonly string[]): boolean {
  const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const hay = normalizeForSearch(fields.join(' '));
  return terms.every((t) => hay.includes(t));
}
