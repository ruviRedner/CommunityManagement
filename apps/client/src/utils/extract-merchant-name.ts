const IGNORED_LINE_PATTERNS = [
  /^\d+$/,
  /^\W+$/,
  /\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/,
  /\b\d{2,3}[-\s]?\d{7}\b/,
  /חשבונית/i,
  /קבלה/i,
  /מקור/i,
  /עוסק/i,
  /ח\.?פ/i,
  /טלפון/i,
  /telephone/i,
  /receipt/i,
  /invoice/i,
] as const;

export const extractMerchantName = (
  text: string,
): string | null => {
  const candidate = text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 3)
    .filter((line) => line.length <= 60)
    .find(
      (line) =>
        !IGNORED_LINE_PATTERNS.some((pattern) =>
          pattern.test(line),
        ),
    );

  return candidate ?? null;
};