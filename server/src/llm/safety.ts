const UNSAFE =
  /\b(suicid\w*|self[-\s]?harm\w*|kill(?:s|ed|ing)?\s+(?:him|her|them|my|your|it)sel(?:f|ves)|(?:took|take|takes|taking)\s+(?:his|her|their|my|your)\s+own\s+life|end(?:s|ed|ing)?\s+(?:his|her|their|my|your)\s+own\s+life)\b/i;

/** Returns the first string in the value that breaks the self-harm rule, or null. */
export function findUnsafeText(value: unknown): string | null {
  if (typeof value === "string") return UNSAFE.test(value) ? value : null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findUnsafeText(item);
      if (hit) return hit;
    }
    return null;
  }
  if (value && typeof value === "object") return findUnsafeText(Object.values(value));
  return null;
}
