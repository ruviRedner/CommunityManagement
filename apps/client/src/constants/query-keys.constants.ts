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
  dashboard: {
    summary: ['dashboard', 'summary'],
  },
  history: {
    all: ['history'],
    pages: ['history', 'pages'],
  },
} as const;
