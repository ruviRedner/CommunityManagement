import type { HistoryPage } from '@community-management/shared-types';
import { mongo } from 'mongoose';

import { startTestApp } from '../support/test-setup';

const endpoint = '/api/history/page';
const sameDate = new Date('2026-01-02T10:00:00.000Z');

function records(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    _id: new mongo.ObjectId((index + 1).toString(16).padStart(24, '0')),
    action: 'member_created',
    entityType: 'member',
    entityId: 'same-member',
    title: 'Duplicate-looking action',
    description: 'Each stored action counts separately',
    createdAt: sameDate,
  }));
}

describe('history cursor pagination', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let history: mongo.Collection;

  beforeAll(async () => {
    fixture = await startTestApp();
    client = new mongo.MongoClient(
      `mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`,
    );
    await client.connect();
    history = client.db(fixture.dbName).collection('history');
  });

  beforeEach(async () => {
    await history.deleteMany({});
  });

  afterAll(async () => {
    try {
      await client?.close();
    } finally {
      await fixture?.stop();
    }
  });

  const getPage = async (cursor?: string) => {
    const { data } = await fixture.api.get<HistoryPage>(endpoint, {
      params: { cursor },
    });
    return data;
  };

  it.each([
    { count: 0, lengths: [0] },
    { count: 99, lengths: [99] },
    { count: 100, lengths: [100] },
    { count: 101, lengths: [100, 1] },
    { count: 205, lengths: [100, 100, 5] },
  ])(
    'returns $count stored actions in pages $lengths',
    async ({ count, lengths }) => {
      const seeded = records(count);
      if (seeded.length) await history.insertMany(seeded);
      const ids: string[] = [];
      let cursor: string | undefined;

      for (const [index, length] of lengths.entries()) {
        const page = await getPage(cursor);
        expect(page.records).toHaveLength(length);
        ids.push(...page.records.map((record) => record._id));
        if (index < lengths.length - 1) {
          expect(page.nextCursor).toEqual(expect.any(String));
        } else {
          expect(page).not.toHaveProperty('nextCursor');
        }
        cursor = page.nextCursor;
      }

      expect(ids).toEqual(seeded.map(({ _id }) => _id.toHexString()).reverse());
    },
  );

  it('orders dates before IDs and reaches legacy rows without a date', async () => {
    const seeded = records(205);
    const { _id, action, entityId, entityType, title, description } = seeded[0];
    const undated = { _id, action, entityId, entityType, title, description };
    await history.insertMany([
      { ...undated, _id: seeded[204]._id, createdAt: new Date('2025-12-01') },
      { ...undated },
      ...seeded.slice(1, 204).map((record) => ({
        ...record,
        createdAt: record._id.equals(seeded[1]._id)
          ? new Date('2026-02-01')
          : null,
      })),
    ]);
    const expected = (
      await history.find().sort({ createdAt: -1, _id: -1 }).toArray()
    ).map(({ _id }) => _id.toHexString());
    const first = await getPage();
    const second = await getPage(first.nextCursor);
    const third = await getPage(second.nextCursor);
    expect(first.records[0]._id).toBe(seeded[1]._id.toHexString());
    expect(
      [...first.records, ...second.records, ...third.records].map(
        ({ _id }) => _id,
      ),
    ).toEqual(expected);
    expect(third).not.toHaveProperty('nextCursor');
  });

  it.each(
    [
      '',
      'invalid',
      `2026-02-30T00:00:00.000Z~${'a'.repeat(24)}`,
      `${sameDate.toISOString()}~not-an-object-id`,
      `null~${'a'.repeat(24)}\n`,
      ['first', 'second'],
    ].map((cursor) => ({ cursor })),
  )('rejects malformed cursor $cursor', async ({ cursor }) => {
    const query = new URLSearchParams();
    for (const value of Array.isArray(cursor) ? cursor : [cursor])
      query.append('cursor', value);
    const response = await fixture.api.get(`${endpoint}?${query}`, {
      validateStatus: () => true,
    });
    expect(response.status).toBe(400);
  });

  it('preserves the legacy array endpoint and its 100-record cap', async () => {
    await history.insertMany(records(101));
    const legacy = await fixture.api.get('/api/history');
    expect(Array.isArray(legacy.data)).toBe(true);
    expect(legacy.data).toHaveLength(100);
  });
});
