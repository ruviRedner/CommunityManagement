export const QUERY_KEYS = {
  members: {
    all: ['members'],
  },
  charges: {
    all: ['charges'],
  },
  guests: {
    all: ['guests'],
    recent: ['guests', 'recent'],
  },
  expenses: {
    all: ['expenses'],
  },
} as const;