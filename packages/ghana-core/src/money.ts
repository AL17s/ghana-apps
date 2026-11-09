/**
 * Deterministic integer pesewa currency utilities for Ghana (GHS).
 * Rule: Store ALL money amounts as integer pesewas (1 GHS = 100 pesewas).
 * Never use floating-point multiplication for money conversions.
 */

export function assertIntegerPesewas(amount: number, label = 'Amount'): void {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || !Number.isSafeInteger(amount)) {
    throw new Error(`${label} must be an integer number of pesewas.`);
  }
}

export function assertPositivePesewas(amount: number, label = 'Amount'): void {
  assertIntegerPesewas(amount, label);
  if (amount <= 0) {
    throw new Error(`${label} must be greater than GHS 0.00.`);
  }
}

export function assertNonNegativePesewas(amount: number, label = 'Amount'): void {
  assertIntegerPesewas(amount, label);
  if (amount < 0) {
    throw new Error(`${label} cannot be negative.`);
  }
}

/**
 * Parses a human-entered GHS string (e.g. "125.50", "1,200", "0.05") into exact integer pesewas
 * using pure string digit arithmetic (avoiding IEEE-754 float rounding bugs like 19.99 * 100).
 */
export function parseGHSToPesewas(rawInput: string | number): number {
  const str = String(rawInput).trim().replace(/^GHS\s*/i, '').replace(/₵/g, '').replace(/,/g, '').trim();
  if (!str) {
    throw new Error('Amount is required.');
  }
  if (!/^-?\d+(\.\d{1,2})?$/.test(str)) {
    throw new Error('Enter a valid GHS amount with up to 2 decimal places (e.g. 25.50).');
  }
  const isNegative = str.startsWith('-');
  const unsigned = isNegative ? str.slice(1) : str;
  const [cedisPart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);

  const cedis = Number.parseInt(cedisPart, 10);
  const pesewas = Number.parseInt(paddedFrac, 10);
  const total = cedis * 100 + pesewas;

  if (!Number.isSafeInteger(total)) {
    throw new Error('Amount exceeds safe integer range.');
  }
  return isNegative ? -total : total;
}

/**
 * Non-throwing variant of parseGHSToPesewas for UI validation paths.
 * Returns null when the input is empty or not a valid GHS amount.
 */
export function tryParseGHSToPesewas(rawInput: string | number): number | null {
  try {
    return parseGHSToPesewas(rawInput);
  } catch {
    return null;
  }
}

/**
 * Formats integer pesewas into display GHS currency string, e.g. "GHS 1,250.50".
 */
export function formatGHS(pesewas: number): string {
  assertIntegerPesewas(pesewas, 'Display amount');
  const isNegative = pesewas < 0;
  const abs = Math.abs(pesewas);
  const cedis = Math.trunc(abs / 100);
  const rem = abs % 100;
  const formattedCedis = cedis.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedRem = rem.toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}GHS ${formattedCedis}.${formattedRem}`;
}

/**
 * Formats integer pesewas into plain decimal string for form inputs, e.g. "1250.50".
 */
export function pesewasToInputString(pesewas: number): string {
  assertIntegerPesewas(pesewas);
  if (pesewas === 0) return '';
  const isNegative = pesewas < 0;
  const abs = Math.abs(pesewas);
  const cedis = Math.trunc(abs / 100);
  const rem = abs % 100;
  return `${isNegative ? '-' : ''}${cedis}.${rem.toString().padStart(2, '0')}`;
}

/**
 * Deterministically sums an array of integer pesewa amounts.
 */
export function sumPesewas(amounts: readonly number[]): number {
  let total = 0;
  for (const amount of amounts) {
    assertIntegerPesewas(amount, 'Ledger entry amount');
    total += amount;
    if (!Number.isSafeInteger(total)) {
      throw new Error('Summed pesewa total exceeds safe integer limits.');
    }
  }
  return total;
}
