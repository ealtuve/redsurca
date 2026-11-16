/**
 * Normalizes text by lowercasing, trimming, stripping accents/diacritics, and collapsing whitespace.
 */
export function normalizeSearchText(value?: string | null): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips all non-alphanumeric characters (ideal for C.I./RIF, phone numbers, MACs, serials).
 * Example: "V-14.587.450" -> "v14587450"
 */
export function compactSearchText(value?: string | null): string {
  return normalizeSearchText(value).replace(/[^a-z0-9]/g, '');
}

/**
 * Tokenized, accent-insensitive and punctuation-tolerant search matcher.
 * Every whitespace-separated token in `query` must match at least one of the `fields`
 * (either via normalized substring or compact alphanumeric substring).
 */
export function matchesSearchQuery(
  query: string,
  fields: Array<string | undefined | null>
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return true;

  const preparedFields = fields
    .map((f) => ({
      norm: normalizeSearchText(f),
      compact: compactSearchText(f),
    }))
    .filter((f) => f.norm.length > 0 || f.compact.length > 0);

  if (preparedFields.length === 0) return false;

  return tokens.every((token) => {
    const compactToken = token.replace(/[^a-z0-9]/g, '');
    return preparedFields.some(
      (field) =>
        field.norm.includes(token) ||
        (compactToken.length > 0 && field.compact.includes(compactToken))
    );
  });
}
