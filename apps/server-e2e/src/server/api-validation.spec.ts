import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';

const member = { firstName: 'Test', lastName: 'Member', phone: '0501234567' };
const guest = {
  fullName: 'Test Guest',
  phone: '0501234567',
  note: 'Synthetic guest',
};
const expense = {
  title: 'Test expense',
  description: 'Synthetic expense',
  amount: 1,
  expenseDate: '2026-07-25',
};
const missingId = 'ffffffffffffffffffffffff';

describe('API validation and compatibility', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let memberId: string;
  let guestId: string;
  const bodies: Record<string, Record<string, unknown>> = {};
  const paths = [
    'members',
    'guests/recent',
    'charges',
    'expenses',
    'history',
    'dashboard/summary',
  ];
  const snapshot = () =>
    Promise.all(
      paths.map(async (path) => (await fixture.api.get(`/api/${path}`)).data),
    );

  beforeAll(async () => {
    fixture = await startTestApp();
    memberId = (await fixture.api.post('/api/members', member)).data._id;
    guestId = (await fixture.api.post('/api/guests', guest)).data._id;
    Object.assign(bodies, {
      members: member,
      guests: guest,
      expenses: expense,
      charges: {
        payerType: 'guest',
        guestId,
        amount: 1,
        description: 'Synthetic charge',
      },
    });
  });
  afterAll(async () => {
    if (fixture) {
      await fixture.stop();
      expect(existsSync(fixture.ownedDirectory)).toBe(false);
    }
  });

  const rejectWithoutChanges = async (
    path: string,
    data: unknown,
    status = 400,
    method = 'post',
  ) => {
    const before = await snapshot();
    const result = await fixture.api.request({
      url: `/api/${path}`,
      method,
      data: data === undefined ? undefined : JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' },
      validateStatus: () => true,
    });
    expect(result.status).toBe(status);
    expect(result.data.statusCode).toBe(status);
    expect(await snapshot()).toEqual(before);
    return result;
  };

  it.each([
    ['members', 'firstName', 50],
    ['members', 'lastName', 50],
    ['guests', 'fullName', 100],
    ['guests', 'note', 300],
    ['charges', 'description', 200],
    ['expenses', 'title', 100],
    ['expenses', 'description', 300],
  ] as const)(
    'rejects invalid required text: %s.%s',
    async (path, field, max) => {
      for (const value of [
        undefined,
        null,
        42,
        {},
        [],
        '',
        ' \t\n ',
        'x'.repeat(max + 1),
      ]) {
        await rejectWithoutChanges(path, { ...bodies[path], [field]: value });
      }
      const accepted = await fixture.api.post(`/api/${path}`, {
        ...bodies[path],
        [field]: 'x'.repeat(max),
      });
      expect(accepted.status).toBe(201);
      expect(accepted.data[field]).toHaveLength(max);
    },
  );

  it.each(['members', 'guests', 'charges', 'expenses'])(
    'rejects malformed bodies for %s',
    async (path) => {
      for (const data of [
        {},
        null,
        [],
        true,
        42,
        'text',
        { ...bodies[path], secretProperty: 'secretValue' },
      ]) {
        await rejectWithoutChanges(path, data);
      }
    },
  );

  it.each(['members', 'guests'])('validates phone for %s', async (path) => {
    for (const phone of [
      undefined,
      null,
      123,
      '',
      ' ',
      '123',
      '0501234567 ',
      '0'.repeat(21),
    ]) {
      await rejectWithoutChanges(path, { ...bodies[path], phone });
    }
    expect(
      (
        await fixture.api.post(`/api/${path}`, {
          ...bodies[path],
          phone: '050-1234567',
        })
      ).status,
    ).toBe(201);
  });

  it.each([
    ['members', 'firstName', '', 'firstName should not be empty'],
    ['members', 'firstName', 42, 'firstName must be a string'],
    [
      'members',
      'firstName',
      ' ',
      'firstName must contain non-whitespace characters',
    ],
    [
      'members',
      'firstName',
      'x'.repeat(51),
      'firstName must be shorter than or equal to 50 characters',
    ],
    ['members', 'phone', 'bad', 'phone must be a valid Israeli phone number'],
    [
      'charges',
      'payerType',
      'bad',
      'payerType must be one of the following values: member, guest',
    ],
    ['charges', 'guestId', 'bad', 'guestId must be a mongodb id'],
    [
      'expenses',
      'amount',
      '1',
      'amount must be a number conforming to the specified constraints',
    ],
    ['expenses', 'amount', 0, 'amount must not be less than 1'],
    [
      'expenses',
      'expenseDate',
      '2026-02-30',
      'expenseDate must be a valid ISO 8601 date string',
    ],
  ])(
    'preserves real DTO messages for %s.%s',
    async (path, field, value, message) => {
      const response = await rejectWithoutChanges(String(path), {
        ...bodies[String(path)],
        [String(field)]: value,
      });
      expect(response.data.message).toContain(message);
      expect(response.data.message).not.toContain(
        'Request contains invalid or unexpected fields',
      );
    },
  );

  it('preserves optional member notes', async () => {
    for (const notes of [undefined, null, '', 'x'.repeat(500)]) {
      expect(
        (await fixture.api.post('/api/members', { ...member, notes })).status,
      ).toBe(201);
    }
    for (const notes of [42, 'x'.repeat(501)])
      await rejectWithoutChanges('members', { ...member, notes });
  });

  it.each(['charges', 'expenses'])(
    'validates amounts without coercion for %s',
    async (path) => {
      for (const amount of [undefined, null, 0, -1, 0.99, '10', true, [], {}]) {
        await rejectWithoutChanges(path, { ...bodies[path], amount });
      }
      const before = await snapshot();
      const raw = JSON.stringify({
        ...bodies[path],
        amount: 'OVERFLOW',
      }).replace('"OVERFLOW"', '1e309');
      const result = await fixture.api.post(`/api/${path}`, raw, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      });
      expect(result.status).toBe(400);
      expect(await snapshot()).toEqual(before);
      for (const amount of [1, 1.25]) {
        const response = await fixture.api.post(`/api/${path}`, {
          ...bodies[path],
          amount,
        });
        expect(response.status).toBe(201);
        expect(response.data.amount).toBe(amount);
      }
    },
  );

  it('validates selected payer references and preserves ignored references', async () => {
    for (const payerType of [undefined, null, 'other', 1]) {
      await rejectWithoutChanges('charges', { ...bodies.charges, payerType });
    }
    for (const [payerType, field, id, other] of [
      ['member', 'memberId', memberId, 'guestId'],
      ['guest', 'guestId', guestId, 'memberId'],
    ]) {
      const input = { payerType, amount: 1, description: 'Reference test' };
      for (const value of [undefined, null, 'bad', 123, {}]) {
        await rejectWithoutChanges('charges', { ...input, [field]: value });
      }
      const missing = await rejectWithoutChanges(
        'charges',
        { ...input, [field]: missingId },
        404,
      );
      expect(missing.data.message).toBe(
        payerType === 'member' ? 'Member not found' : 'Guest not found',
      );
      const created = await fixture.api.post('/api/charges', {
        ...input,
        [field]: id,
        [other]: 'ignored',
      });
      expect(created.status).toBe(201);
      expect(created.data[field]).toBe(id);
      expect(created.data[other]).toBeNull();
    }
  });

  it('rejects impossible dates and preserves valid date persistence semantics', async () => {
    for (const expenseDate of [
      undefined,
      null,
      123,
      '',
      'invalid',
      '2026-02-30',
      '2026-02-29',
      '2026-13-01',
      '2026-W30-6',
      '2026-206',
      '20260725',
      '2026-07-25T10:30:00,123Z',
      '0100-02-29',
      '0001-02-30',
    ]) {
      await rejectWithoutChanges('expenses', { ...expense, expenseDate });
    }
    for (const expenseDate of [
      '0000-02-29',
      '0001-01-01',
      '0099-12-31',
      '0100-01-01',
      '0999-12-31',
      '2026-07-25T00:30:00+02:00',
      '2026-07-25T23:30:00-04:00',
      '2024-02-29',
      '2026-07-25',
      '2026-07-25T10:30:00Z',
      '2026-07-25T10:30:00.123+02:00',
    ]) {
      const result = await fixture.api.post('/api/expenses', {
        ...expense,
        expenseDate,
      });
      expect(result.status).toBe(201);
      expect(result.data.expenseDate).toBe(new Date(expenseDate).toISOString());
      const stored = (await fixture.api.get('/api/expenses')).data.find(
        (item: { _id: string }) => item._id === result.data._id,
      );
      expect(stored.expenseDate).toBe(result.data.expenseDate);
    }
  });

  it.each(['short', 'g'.repeat(24), 'a'.repeat(23), 'a'.repeat(25)])(
    'rejects malformed route ID %s',
    async (id) => {
      await rejectWithoutChanges(`charges/${id}/pay`, undefined, 400, 'patch');
      await rejectWithoutChanges(`expenses/${id}`, undefined, 400, 'delete');
    },
  );

  it('preserves missing-record 404 messages', async () => {
    expect(
      (
        await rejectWithoutChanges(
          `charges/${missingId}/pay`,
          undefined,
          404,
          'patch',
        )
      ).data.message,
    ).toBe('Charge not found');
    expect(
      (
        await rejectWithoutChanges(
          `expenses/${missingId}`,
          undefined,
          404,
          'delete',
        )
      ).data.message,
    ).toBe('ההוצאה לא נמצאה');
  });

  it('rejects raw malformed requests without writes and recovers', async () => {
    for (const raw of [
      '{"secret":"synthetic-secret",',
      'null',
      'true',
      '42',
      '[]',
    ]) {
      const before = await snapshot();
      const result = await fixture.api.post('/api/members', raw, {
        headers: { 'Content-Type': 'application/json' },
        validateStatus: () => true,
      });
      expect(result.status).toBe(400);
      expect(JSON.stringify(result.data)).not.toContain('synthetic-secret');
      expect(await snapshot()).toEqual(before);
    }
    const before = await snapshot();
    const oversized = await fixture.api.post(
      '/api/members',
      { firstName: 'x'.repeat(110000) },
      { validateStatus: () => true },
    );
    expect(oversized.status).toBe(413);
    expect(oversized.data).toEqual({
      statusCode: 413,
      message: 'Payload Too Large',
    });
    expect(await snapshot()).toEqual(before);
    expect((await fixture.api.get('/api')).status).toBe(200);
  });

  it('preserves payment, deletion, dashboard and history behavior', async () => {
    const before = (await fixture.api.get('/api/dashboard/summary')).data;
    const charge = (
      await fixture.api.post('/api/charges', {
        payerType: 'member',
        memberId,
        amount: 12.5,
        description: 'Flow charge',
      })
    ).data;
    expect(charge).toMatchObject({ status: 'pending', paidAt: null, memberId });
    const paid = await fixture.api.patch(
      `/api/charges/${charge._id.toUpperCase()}/pay`,
    );
    expect(paid.status).toBe(200);
    expect(paid.data).toMatchObject({
      _id: charge._id,
      status: 'paid',
      amount: 12.5,
    });
    expect(Number.isNaN(Date.parse(paid.data.paidAt))).toBe(false);
    const listed = (await fixture.api.get('/api/charges')).data.find(
      (item: { _id: string }) => item._id === charge._id,
    );
    expect(listed.memberId).toMatchObject({ _id: memberId, ...member });
    const created = await fixture.api.post('/api/expenses', {
      ...expense,
      amount: 2.5,
    });
    expect(created.status).toBe(201);
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      ...before,
      paidIncome: before.paidIncome + 12.5,
      expenses: before.expenses + 2.5,
      balance: before.balance + 10,
    });
    const removed = await fixture.api.delete(
      `/api/expenses/${created.data._id}`,
    );
    expect(removed.status).toBe(200);
    expect(removed.data).toBe('');
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      ...before,
      paidIncome: before.paidIncome + 12.5,
      balance: before.balance + 12.5,
    });
    const history = (await fixture.api.get('/api/history')).data;
    expect(
      history.filter(
        (item: { entityId: string }) => item.entityId === charge._id,
      ),
    ).toHaveLength(2);
    expect(
      history.filter(
        (item: { entityId: string }) => item.entityId === created.data._id,
      ),
    ).toHaveLength(2);
  });
});
