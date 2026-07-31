const DATE_PATTERNS = [
  /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g,
  /\b(\d{4})[./-](\d{1,2})[./-](\d{1,2})\b/g,
  /\b(\d{1,2})[./-](\d{1,2})[./-](\d{2})\b/g,
] as const;

const isValidDate = (
  year: number,
  month: number,
  day: number,
): boolean => {
  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

const formatDate = (
  year: number,
  month: number,
  day: number,
): string => {
  return [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-');
};

export const extractReceiptDate = (
  text: string,
): string | null => {
  for (
    let patternIndex = 0;
    patternIndex < DATE_PATTERNS.length;
    patternIndex += 1
  ) {
    const pattern = DATE_PATTERNS[patternIndex];
    const matches = [...text.matchAll(pattern)];

    for (const match of matches) {
      let year: number;
      let month: number;
      let day: number;

      if (patternIndex === 1) {
        year = Number(match[1]);
        month = Number(match[2]);
        day = Number(match[3]);
      } else {
        day = Number(match[1]);
        month = Number(match[2]);
        year = Number(match[3]);

        if (year < 100) {
          year += 2000;
        }
      }

      if (isValidDate(year, month, day)) {
        return formatDate(year, month, day);
      }
    }
  }

  return null;
};