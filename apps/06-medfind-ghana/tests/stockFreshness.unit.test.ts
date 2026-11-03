import { describe, expect, it } from 'vitest';
import { evaluateStockFreshness } from '../src/domain/stockFreshness';
import { SEED_ALIASES, SEED_MEDICINES } from '../src/data/seedData';
import { matchVerifiedMedicines } from '../src/services/spellingMatchService';

describe('MedFind Ghana — stock freshness & safe spelling matcher', () => {
  const nowMs = Date.parse('2026-11-03T12:00:00Z');

  it('shows "in stock" ONLY within 48-hour freshness window and degrades older reports to "unconfirmed"', () => {
    const fresh6h = new Date(nowMs - 6 * 3_600_000).toISOString();
    const boundary48h = new Date(nowMs - 48 * 3_600_000).toISOString();
    const stale49h = new Date(nowMs - 49 * 3_600_000).toISOString();

    expect(evaluateStockFreshness('IN_STOCK', fresh6h, nowMs).displayStatus).toBe('in stock');
    expect(evaluateStockFreshness('IN_STOCK', boundary48h, nowMs).displayStatus).toBe('in stock');
    expect(evaluateStockFreshness('IN_STOCK', stale49h, nowMs).displayStatus).toBe('unconfirmed');
    expect(evaluateStockFreshness('OUT_OF_STOCK', fresh6h, nowMs).displayStatus).toBe(
      'out of stock',
    );
  });

  it('matches verified aliases and minor typos to verified catalogue medicines without prescribing', () => {
    const coartem = matchVerifiedMedicines('Coartem', SEED_MEDICINES, SEED_ALIASES);
    expect(coartem).toHaveLength(1);
    expect(coartem[0].medicine.id).toBe('med-artemether-lumefantrine');
    expect(coartem[0].matchedVia).toBe('ALIAS');

    const typo = matchVerifiedMedicines('metformn', SEED_MEDICINES, SEED_ALIASES);
    expect(typo.some((m) => m.medicine.id === 'med-metformin-500')).toBe(true);
  });
});
