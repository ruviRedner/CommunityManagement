import { mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { MAX_MONEY } from '@community-management/shared-types';
import { startTestApp } from '../support/test-setup';

const expense = {
  title: 'Synthetic expense',
  description: 'Test description',
  expenseDate: '2026-07-25',
};

describe('financial API with unchanged Number storage', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let memberId: string;
  let guestId: string;
  const collections = ['members', 'guests', 'charges', 'expenses', 'history'];
  const snapshot = () =>
    Promise.all(
      collections.map((name) =>
        db.collection(name).find().sort({ _id: 1 }).toArray(),
      ),
    );
  beforeAll(async () => {
    fixture = await startTestApp();
    // Construct exclusively from the owned fixture, never from environment URIs.
    client = new mongo.MongoClient(
      `mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`,
    );
    expect(client.options.dbName).toBe(fixture.dbName);
    expect(client.options.hosts.map(String)).toEqual([
      `127.0.0.1:${fixture.databasePort}`,
    ]);
    await client.connect(); // Also checked by the unchanged M2 connection guard.
    db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    // Only the fixture's verified disposable database is cleared between cases.
    for (const name of collections) await db.collection(name).deleteMany({});
    memberId = (
      await fixture.api.post('/api/members', {
        firstName: 'Test',
        lastName: 'Member',
        phone: '0501234567',
      })
    ).data._id;
    guestId = (
      await fixture.api.post('/api/guests', {
        fullName: 'Test Guest',
        phone: '0501234567',
        note: 'Synthetic',
      })
    ).data._id;
  });
  afterAll(async () => {
    try {
      await client?.close();
    } finally {
      await fixture?.stop();
    }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  it('preserves storage, API units, history and exact dashboard totals', async () => {
    const memberCharge = await fixture.api.post('/api/charges', {
      payerType: 'member',
      memberId,
      amount: 1.1,
      description: 'Member charge',
    });
    const guestCharge = await fixture.api.post('/api/charges', {
      payerType: 'guest',
      guestId,
      amount: 2.2,
      description: 'Guest charge',
    });
    expect(memberCharge.status).toBe(201);
    expect(guestCharge.status).toBe(201);
    expect(memberCharge.data).toMatchObject({
      amount: 1.1,
      memberId,
      guestId: null,
      status: 'pending',
      paidAt: null,
    });
    expect(guestCharge.data).toMatchObject({
      amount: 2.2,
      guestId,
      memberId: null,
    });
    for (const response of [memberCharge, guestCharge]) {
      const paid = await fixture.api.patch(
        `/api/charges/${response.data._id}/pay`,
      );
      expect(paid.status).toBe(200);
      expect(paid.data.amount).toBe(response.data.amount);
      expect(paid.data.status).toBe('paid');
    }
    await fixture.api.post('/api/charges', {
      payerType: 'member',
      memberId,
      amount: 1.15,
      description: 'Pending charge',
    });
    const createdExpense = await fixture.api.post('/api/expenses', {
      ...expense,
      amount: 1.2,
    });
    expect(createdExpense.status).toBe(201);
    const beforeReads = await snapshot();
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      paidIncome: 3.3,
      expenses: 1.2,
      balance: 2.1,
      openDebts: 1.15,
      membersCount: 1,
    });
    expect(await snapshot()).toEqual(beforeReads);
    const stored = await db
      .collection('charges')
      .findOne({ _id: new mongo.ObjectId(memberCharge.data._id) });
    expect(stored?.amount).toBe(1.1);
    expect(typeof stored?.amount).toBe('number');
    expect(stored).not.toHaveProperty('amountMinor');
    expect(memberCharge.data).not.toHaveProperty('amountMinor');
    expect(
      (
        await db
          .collection('expenses')
          .findOne({ _id: new mongo.ObjectId(createdExpense.data._id) })
      )?.amount,
    ).toBe(1.2);
    const deleted = await fixture.api.delete(
      `/api/expenses/${createdExpense.data._id}`,
    );
    expect(deleted.status).toBe(200);
    expect(deleted.data).toBe('');
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      paidIncome: 3.3,
      expenses: 0,
      balance: 3.3,
      openDebts: 1.15,
      membersCount: 1,
    });
    const history = (await fixture.api.get('/api/history')).data;
    expect(history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'charge_created',
          entityId: memberCharge.data._id,
          description: 'נוצר חיוב בסך ₪1.1 עבור Test Member: Member charge',
          metadata: { amount: 1.1, payerType: 'member' },
        }),
        expect.objectContaining({
          action: 'charge_paid',
          entityId: guestCharge.data._id,
          metadata: expect.objectContaining({ amount: 2.2 }),
        }),
        expect.objectContaining({
          action: 'expense_created',
          description: 'נוספה הוצאה בסך ₪1.2 עבור Synthetic expense',
          metadata: expect.objectContaining({ amount: 1.2 }),
        }),
        expect.objectContaining({
          action: 'expense_deleted',
          description: 'Synthetic expense — ₪1.2',
          metadata: { amount: 1.2, title: 'Synthetic expense' },
        }),
      ]),
    );
  });

  it.each([1.005, 1.234, 1.1 + 2.2, 1e12, '1.20'])(
    'rejects %s before any state or history changes',
    async (amount) => {
      for (const [path, data] of [
        [
          '/api/charges',
          { payerType: 'guest', guestId, amount, description: 'Invalid' },
        ],
        ['/api/expenses', { ...expense, amount }],
      ] as const) {
        const before = await snapshot();
        const response = await fixture.api.post(path, data, {
          validateStatus: () => true,
        });
        expect(response.status).toBe(400);
        expect(response.data.message).toContain(
          'amount must be between 1 and 999999999999.99 with at most two decimal places',
        );
        expect(await snapshot()).toEqual(before);
      }
    },
  );

  it('accepts the technical boundary and preserves its stored value', async () => {
    const response = await fixture.api.post('/api/expenses', {
      ...expense,
      amount: MAX_MONEY,
    });
    expect(response.status).toBe(201);
    expect(response.data.amount).toBe(MAX_MONEY);
    expect(
      (await fixture.api.get('/api/dashboard/summary')).data,
    ).toMatchObject({ expenses: MAX_MONEY, balance: -MAX_MONEY });
  });

  it('calculates legacy records without rewriting them, including negative balances', async () => {
    await db.collection('charges').insertMany([
      { amount: 1.1, status: 'pending' },
      { amount: 2.2, status: 'pending' },
      { amount: 1.1, status: 'paid' },
    ]);
    await db
      .collection('expenses')
      .insertMany([{ amount: 2.2 }, { amount: 1.1 }]);
    const before = await snapshot();
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      paidIncome: 1.1,
      expenses: 3.3,
      balance: -2.2,
      openDebts: 3.3,
      membersCount: 1,
    });
    expect(await snapshot()).toEqual(before);
  });

  it.each([1.005, 1e12, '1.20', null, -1, 0, NaN, Infinity])(
    'fails safely on unsupported stored amount %s without rewriting data',
    async (amount) => {
      await db.collection('expenses').insertMany([{ amount: 1.1 }, { amount }]);
      const before = await snapshot();
      const response = await fixture.api.get('/api/dashboard/summary', {
        validateStatus: () => true,
      });
      expect(response.status).toBe(500);
      expect(response.data).toEqual({
        statusCode: 500,
        message: 'Internal server error',
      });
      expect(await snapshot()).toEqual(before);
    },
  );

  it('streams beyond one batch and still rejects an invalid later record', async () => {
    await db.collection('expenses').insertMany(Array.from({ length: 150 }, () => ({ amount: 1.01 })));
    const before = await snapshot();
    expect((await fixture.api.get('/api/dashboard/summary')).data).toMatchObject({ expenses: 151.5, balance: -151.5 });
    expect(await snapshot()).toEqual(before);
    await db.collection('expenses').insertOne({ amount: 1.005 });
    const invalidBefore = await snapshot();
    const response = await fixture.api.get('/api/dashboard/summary', { validateStatus: () => true });
    expect(response.status).toBe(500);
    expect(response.data).toEqual({ statusCode: 500, message: 'Internal server error' });
    expect(await snapshot()).toEqual(invalidBefore);
  });

  it.each(['pending', 'paid', 'expenses'])(
    'rejects aggregate overflow in %s without partial totals',
    async (status) => {
      const collection = status === 'expenses' ? 'expenses' : 'charges';
      await db.collection(collection).insertMany([
        { amount: MAX_MONEY, status },
        { amount: 1, status },
      ]);
      const before = await snapshot();
      const response = await fixture.api.get('/api/dashboard/summary', {
        validateStatus: () => true,
      });
      expect(response.status).toBe(500);
      expect(response.data).toEqual({
        statusCode: 500,
        message: 'Internal server error',
      });
      expect(await snapshot()).toEqual(before);
    },
  );
});
