import { describe, expect, it } from 'vitest';
import {
  assertIntegerPesewas,
  assertPositivePesewas,
  formatGHS,
  multiplyPesewas,
  parseGHSToPesewas,
  sumPesewas,
} from './money';
import { daysOverdue, isOverdueByAccraDate } from './time';
import { deterministicSubmissionId, isValidGhanaPhone } from './id';

describe('@ghana-apps/core money & Ghana utilities', () => {
  it('parses decimal GHS amounts into exact integer pesewas without IEEE-754 float drift', () => {
    expect(parseGHSToPesewas('19.99')).toBe(1999);
    expect(parseGHSToPesewas('1,250.5')).toBe(125050);
    expect(parseGHSToPesewas('GHS 45')).toBe(4500);
    expect(parseGHSToPesewas('0.05')).toBe(5);
  });

  it('rejects non-integer pesewas or more than 2 decimals', () => {
    expect(() => parseGHSToPesewas('12.345')).toThrow();
    expect(() => parseGHSToPesewas('abc')).toThrow();
    expect(() => assertIntegerPesewas(10.5)).toThrow();
    expect(() => assertPositivePesewas(0)).toThrow();
  });

  it('formats integer pesewas as GHS strings cleanly', () => {
    expect(formatGHS(0)).toBe('GHS 0.00');
    expect(formatGHS(1999)).toBe('GHS 19.99');
    expect(formatGHS(125050)).toBe('GHS 1,250.50');
    expect(formatGHS(-5000)).toBe('-GHS 50.00');
    expect(sumPesewas([1500, 2500, -500])).toBe(3500);
  });

  it('evaluates overdue dates in Africa/Accra calendar dates and Ghana phone numbers', () => {
    expect(isOverdueByAccraDate('2026-10-01', '2026-10-29')).toBe(true);
    expect(daysOverdue('2026-10-19', '2026-10-29')).toBe(10);
    expect(isOverdueByAccraDate('2026-10-29', '2026-10-29')).toBe(false);
    expect(isValidGhanaPhone('024 412 3456')).toBe(true);
    expect(isValidGhanaPhone('+233551234567')).toBe(true);
    expect(isValidGhanaPhone('12345')).toBe(false);
  });

  it('produces stable deterministic IDs for duplicate-submission protection', () => {
    const idA = deterministicSubmissionId('tx', ['biz_1', 'cust_2', '5000', '2026-10-29']);
    const idB = deterministicSubmissionId('tx', ['biz_1', 'cust_2', '5000', '2026-10-29']);
    expect(idA).toBe(idB);
  });

  it('multiplies pesewas by a whole quantity exactly and rejects bad quantities', () => {
    expect(multiplyPesewas(4200, 3)).toBe(12_600);
    expect(multiplyPesewas(1999, 0)).toBe(0);
    expect(() => multiplyPesewas(1999, 1.5)).toThrow();
    expect(() => multiplyPesewas(1999, -1)).toThrow();
    expect(() => multiplyPesewas(19.99, 2)).toThrow();
  });
});
