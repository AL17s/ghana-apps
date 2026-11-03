export function isIssueAiEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_AI === 'true';
}

/**
 * Deterministic keyword fallback for optional category suggestion.
 * Off by default; human moderation remains authoritative.
 */
export function suggestCategoryFromDescription(text: string): string {
  const t = text.toLowerCase();
  if (t.includes('pothole') || t.includes('asphalt') || t.includes('tarred') || t.includes('crater')) {
    return 'cat-pothole';
  }
  if (t.includes('streetlight') || t.includes('lamp') || t.includes('pole') || t.includes('dark')) {
    return 'cat-streetlight';
  }
  if (t.includes('drain') || t.includes('gutter') || t.includes('choked') || t.includes('silt')) {
    return 'cat-drain';
  }
  if (t.includes('pipe') || t.includes('water leak') || t.includes('gwcl') || t.includes('burst')) {
    return 'cat-water-leak';
  }
  if (t.includes('flood') || t.includes('submerged')) {
    return 'cat-flooding';
  }
  if (t.includes('rubbish') || t.includes('refuse') || t.includes('skip') || t.includes('waste')) {
    return 'cat-waste';
  }
  return 'cat-pothole';
}
