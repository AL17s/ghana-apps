/**
 * Deterministic & CSPRNG record ID utilities for duplicate-submission protection
 * and unguessable tokens.
 */

export function generateRandomId(prefix: string): string {
  const bytes = new Uint8Array(9);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

/**
 * Creates a deterministic stable ID from a client submission key so retrying an offline
 * or double-tapped write hits the exact same Firestore document path instead of duplicating.
 */
export function deterministicSubmissionId(prefix: string, seedParts: readonly string[]): string {
  const normalized = seedParts.map((part) => part.trim().toLowerCase()).join('|');
  let hash1 = 0x811c9dc5;
  let hash2 = 0x01000193;
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    hash1 ^= code;
    hash1 = Math.imul(hash1, 0x01000193) >>> 0;
    hash2 ^= code + i;
    hash2 = Math.imul(hash2, 0x85ebca6b) >>> 0;
  }
  return `${prefix}_${hash1.toString(16).padStart(8, '0')}${hash2.toString(16).padStart(8, '0')}`;
}

export function isValidGhanaPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^(\+233|0)(20|23|24|25|26|27|28|50|53|54|55|57|59)\d{7}$/.test(cleaned);
}
