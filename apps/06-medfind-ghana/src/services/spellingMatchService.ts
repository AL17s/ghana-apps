import type { MedicineAliasRecord, MedicineRecord } from '../types';

export interface SafeSpellingMatch {
  medicine: MedicineRecord;
  matchedVia: 'EXACT_OR_SUBSTRING' | 'ALIAS' | 'SPELLING_VARIATION';
}

export function isSpellingAiEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_AI === 'true';
}

function normalizeTerm(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

/**
 * Safe Medicine Search & Spelling Matcher:
 * Matches ONLY against already-verified medicine records and verified aliases.
 * NEVER prescribes, recommends dosage changes, or suggests clinical substitutes.
 */
export function matchVerifiedMedicines(
  rawQuery: string,
  medicines: MedicineRecord[],
  aliases: MedicineAliasRecord[],
): SafeSpellingMatch[] {
  const verified = medicines.filter((m) => m.isVerified && m.status === 'ACTIVE');
  const qNorm = normalizeTerm(rawQuery);
  if (!qNorm) {
    return verified.map((medicine) => ({
      medicine,
      matchedVia: 'EXACT_OR_SUBSTRING',
    }));
  }

  const results: SafeSpellingMatch[] = [];
  for (const med of verified) {
    const genNorm = normalizeTerm(med.genericName);
    const fullNorm = normalizeTerm(`${med.genericName} ${med.strengthForm}`);
    if (genNorm.includes(qNorm) || fullNorm.includes(qNorm) || qNorm.includes(genNorm)) {
      results.push({ medicine: med, matchedVia: 'EXACT_OR_SUBSTRING' });
      continue;
    }

    const medAliases = aliases.filter((a) => a.medicineId === med.id);
    if (
      medAliases.some(
        (a) => a.normalizedAlias.includes(qNorm) || qNorm.includes(a.normalizedAlias),
      )
    ) {
      results.push({ medicine: med, matchedVia: 'ALIAS' });
      continue;
    }

    // Safe bounded Levenshtein typo check (<= 2 character edits on >= 5 char queries)
    if (qNorm.length >= 5) {
      const genPrefix = genNorm.slice(0, Math.min(genNorm.length, qNorm.length + 1));
      const distGen = Math.min(
        levenshteinDistance(qNorm, genNorm),
        levenshteinDistance(qNorm, genPrefix),
      );
      const distAlias = medAliases.reduce(
        (best, a) => Math.min(best, levenshteinDistance(qNorm, a.normalizedAlias)),
        99,
      );
      if (Math.min(distGen, distAlias) <= 2) {
        results.push({ medicine: med, matchedVia: 'SPELLING_VARIATION' });
      }
    }
  }

  return results;
}
