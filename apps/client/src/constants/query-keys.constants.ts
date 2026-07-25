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
} as const;