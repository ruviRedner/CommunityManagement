/** Technical limits, not a business maximum. Public/storage units remain shekels. */
export const MAX_MONEY = 999_999_999_999.99;
export const MAX_AGOROT = BigInt('99999999999999');
export const MONEY_UNAVAILABLE = 'סכום לא זמין — נתונים כספיים לא נתמכים';
export const MONEY_INPUT_ERROR =
  'יש להזין סכום בין 1 ל־999,999,999,999.99 עם עד שתי ספרות אחרי הנקודה';

export class MoneyError extends Error {
  constructor() {
    super('Unsupported monetary value or total');
    this.name = 'MoneyError';
  }
}

export function checkedAgorot(value: bigint): bigint {
  if (value < -MAX_AGOROT || value > MAX_AGOROT) throw new MoneyError();
  return value;
}

/** Interpret decimal digits; never repair a value using rounding or epsilon. */
export function toAgorot(value: unknown): bigint {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    Math.abs(value) > MAX_MONEY
  ) {
    throw new MoneyError();
  }
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) throw new MoneyError();
  const units =
    BigInt(match[2]) * BigInt(100) + BigInt((match[3] ?? '').padEnd(2, '0'));
  return checkedAgorot(match[1] ? -units : units);
}

export function amountToAgorot(value: unknown): bigint {
  const units = toAgorot(value);
  if (units < BigInt(100)) throw new MoneyError();
  return units;
}

export function isMoneyAmount(value: unknown): value is number {
  try {
    amountToAgorot(value);
    return true;
  } catch {
    return false;
  }
}

export function fromAgorot(value: bigint): number {
  checkedAgorot(value);
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  const result = Number(
    `${negative ? '-' : ''}${absolute / BigInt(100)}.${String(absolute % BigInt(100)).padStart(2, '0')}`,
  );
  if (toAgorot(result) !== value) throw new MoneyError();
  return result;
}

export function addAgorot(left: bigint, right: bigint): bigint {
  return checkedAgorot(checkedAgorot(left) + checkedAgorot(right));
}

export function subtractAgorot(left: bigint, right: bigint): bigint {
  return checkedAgorot(checkedAgorot(left) - checkedAgorot(right));
}

export function sumAmounts(values: Iterable<unknown>): number {
  let total = BigInt(0);
  for (const value of values) total = addAgorot(total, amountToAgorot(value));
  return fromAgorot(total);
}

/** Null is an explicit unavailable result, never a zero fallback. */
export function trySumAmounts(values: Iterable<unknown>): number | null {
  try {
    return sumAmounts(values);
  } catch {
    return null;
  }
}

export function formatMoney(value: unknown): string {
  try {
    const units = toAgorot(value);
    const absolute = units < BigInt(0) ? -units : units;
    const whole = String(absolute / BigInt(100)).replace(
      /\B(?=(\d{3})+(?!\d))/g,
      ',',
    );
    const fraction = absolute % BigInt(100);
    return `${units < BigInt(0) ? '-' : ''}₪${whole}${fraction ? `.${String(fraction).padStart(2, '0')}` : ''}`;
  } catch {
    return MONEY_UNAVAILABLE;
  }
}

export function formatAmount(value: unknown): string {
  return isMoneyAmount(value) ? formatMoney(value) : MONEY_UNAVAILABLE;
}
