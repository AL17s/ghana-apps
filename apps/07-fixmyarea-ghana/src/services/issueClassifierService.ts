import { isGeminiProxyConfigured, requestGeminiProxy } from '@ghana-apps/core';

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

export async function suggestCategoryWithProxy(
  text: string,
): Promise<{ categoryId: string; rationale: string }> {
  const fallbackCategory = suggestCategoryFromDescription(text);
  if (!isIssueAiEnabled() || !isGeminiProxyConfigured()) {
    return {
      categoryId: fallbackCategory,
      rationale: 'Deterministic local keyword classification.',
    };
  }

  const allowedCategories = [
    'cat-pothole',
    'cat-streetlight',
    'cat-drain',
    'cat-water-leak',
    'cat-flooding',
    'cat-waste',
  ];

  const response = await requestGeminiProxy({
    appId: '07-fixmyarea-ghana',
    task: 'classify-issue',
    prompt:
      'Select the single best allowed category ID for this civic issue description.',
    groundedData: {
      description: text.slice(0, 400),
      allowedCategories,
      fallbackCategory,
    },
  });

  if (!response) {
    return {
      categoryId: fallbackCategory,
      rationale: 'Deterministic local keyword fallback used.',
    };
  }

  const matched = allowedCategories.find((cat) => response.text.includes(cat));
  return {
    categoryId: matched ?? fallbackCategory,
    rationale: response.text,
  };
}
