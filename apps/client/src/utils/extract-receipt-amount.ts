const TOTAL_KEYWORDS = [
  'סה"כ',
  'סה״כ',
  'סך הכל',
  'לתשלום',
  'שולם',
  'total',
  'grand total',
  'amount',
] as const;

const EXCLUDED_KEYWORDS = [
  'מע"מ',
  'מע״מ',
  'עודף',
  'change',
  'vat',
  'subtotal',
  'סכום ביניים',
] as const;

const AMOUNT_PATTERN =
  /(?:₪|ש"ח|ש״ח)?\s*(\d{1,6}(?:[.,]\d{1,2})?)/gi;

const normalizeAmount = (
  rawAmount: string,
): number | null => {
  const normalized = rawAmount
    .replace(/\s/g, '')
    .replace(',', '.');

  const amount = Number(normalized);

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 1_000_000
  ) {
    return null;
  }

  return amount;
};

const extractAmountsFromLine = (
  line: string,
): number[] => {
  return [...line.matchAll(AMOUNT_PATTERN)]
    .map((match) => normalizeAmount(match[1]))
    .filter((amount): amount is number => amount !== null);
};

export const extractReceiptAmount = (
  text: string,
): number | null => {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const totalCandidates: number[] = [];

  lines.forEach((line) => {
    const normalizedLine = line.toLowerCase();

    const containsTotalKeyword =
      TOTAL_KEYWORDS.some((keyword) =>
        normalizedLine.includes(keyword.toLowerCase()),
      );

    const containsExcludedKeyword =
      EXCLUDED_KEYWORDS.some((keyword) =>
        normalizedLine.includes(keyword.toLowerCase()),
      );

    if (
      containsTotalKeyword &&
      !containsExcludedKeyword
    ) {
      totalCandidates.push(
        ...extractAmountsFromLine(line),
      );
    }
  });

  if (totalCandidates.length > 0) {
    return Math.max(...totalCandidates);
  }

  const allCandidates = lines.flatMap(
    extractAmountsFromLine,
  );

  if (allCandidates.length === 0) {
    return null;
  }

  return Math.max(...allCandidates);
};