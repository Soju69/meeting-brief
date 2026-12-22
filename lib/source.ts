// The server accepts whitespace differences in a quote. Map the exact
// normalized match back to the original offsets without modifying the input.
export function locate(text: string, quote: string) {
  const clean = (s: string) => s.normalize().replace(/\s+/gu, " ").trim();
  const needle = clean(quote);
  if (!needle) return null;
  const normalized = clean(text);
  const position = normalized.indexOf(needle);
  if (position === -1) return null;

  // Quotes returned by the model usually have the original Unicode spelling.
  // If normalization changed offsets, use the inline quote instead.
  const source = text.trim();
  if (source.normalize() !== source) return null;
  const offset = text.length - text.trimStart().length;
  let index = 0,
    start = 0,
    end = 0;
  for (const token of source.matchAll(/\s+|\S+/gu)) {
    const length = /^\s/u.test(token[0]) ? 1 : token[0].length;
    if (position >= index && position < index + length)
      start = offset + token.index + position - index;
    if (position + needle.length <= index + length) {
      end = offset + token.index + position + needle.length - index;
      break;
    }
    index += length;
  }
  return end > start ? { start, end } : null;
}
