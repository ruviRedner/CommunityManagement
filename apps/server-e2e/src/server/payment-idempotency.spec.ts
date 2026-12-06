import { mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { ChargeHistoryService } from '../../../server/src/app/modules/charges/services/charge-history.service';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { ChargesService } from '../../../server/src/app/modules/charges/charges.service';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

describe('payment idempotency through HTTP', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let memberId: string;
  let guestId: string;
  const snapshot = () => Promise.all(['members', 'guests', 'charges', 'expenses', 'history']
    .map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const stored = (id: string) => db.collection('charges').findOne({ _id: new mongo.ObjectId(id) });
  const history = (id: string) => db.collection('history').find({ entityId: id, action: 'charge_paid' }).toArray();
  const pay = (id: string) => fixture.api.patch(`/api/charges/${id}/pay`, undefined, { validateStatus: () => true, timeout: 10000 });
  const create = async (payerType = 'member') => {
    const response = await fixture.api.post('/api/charges', {
      payerType, ...(payerType === 'member' ? { memberId } : { guestId }),
      amount: 1.15, description: 'Synthetic payment',
    });
    expect(response.status).toBe(201);
    return response.data;
  };
  beforeAll(async () => {
    fixture = await startTestApp();
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect(); // M2 verifies this exact owned host, port and database.
    db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    for (const name of ['members', 'guests', 'charges', 'expenses', 'history']) await db.collection(name).deleteMany({});
    memberId = (await fixture.api.post('/api/members', { firstName: 'Test', lastName: 'Member', phone: '0501234567' })).data._id;
    guestId = (await fixture.api.post('/api/guests', { fullName: 'Test Guest', phone: '0501234567', note: 'Synthetic' })).data._id;
  });
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  it.each(['member', 'guest'])('preserves the first %s payment and makes sequential retries read-only', async payerType => {
    const charge = await create(payerType);
    expect((await fixture.api.get('/api/dashboard/summary')).data).toMatchObject({ openDebts: 1.15, paidIncome: 0, balance: 0 });
    const spy = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid');
    try {
      const first = await pay(charge._id);
      expect(first.status).toBe(200);
      expect(Object.keys(first.data).sort()).toEqual(Object.keys(charge).sort());
      expect(first.data).toMatchObject({ ...charge, status: 'paid', paidAt: expect.any(String), updatedAt: expect.any(String) });
      expect(Number.isNaN(Date.parse(first.data.paidAt))).toBe(false);
      const afterFirst = await snapshot();
      for (let index = 0; index < 3; index++) {
        const retry = await pay(charge._id);
        expect(retry.status).toBe(200);
        expect(retry.data).toEqual(first.data);
      }
      expect(await snapshot()).toEqual(afterFirst);
      expect(spy).toHaveBeenCalledTimes(1);
      const records = await history(charge._id);
      expect(records).toHaveLength(1);
      expect(records[0]).toMatchObject({
        title: 'חיוב סומן כשולם', entityType: 'charge', entityId: charge._id,
        description: `${payerType === 'member' ? 'Test Member' : 'Test Guest'} שילם ₪1.15 עבור Synthetic payment`,
        metadata: { amount: 1.15, paidAt: new Date(first.data.paidAt) },
      });
      expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({ openDebts: 0, paidIncome: 1.15, expenses: 0, balance: 1.15, membersCount: 1 });
    } finally { spy.mockRestore(); }
  });

  it('allows only one history call across 20 concurrent HTTP requests', async () => {
    const charge = await create();
    const spy = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid');
    const requests = Array.from({ length: 20 }, () => pay(charge._id));
    try {
      const responses = await Promise.all(requests);
      for (const response of responses) {
        expect(response.status).toBe(200);
        expect(response.data).toEqual(responses[0].data);
      }
      expect(spy).toHaveBeenCalledTimes(1);
      expect(await history(charge._id)).toHaveLength(1);
      const record = await stored(charge._id);
      expect(record?.paidAt.toISOString()).toBe(responses[0].data.paidAt);
      expect(record?.updatedAt.toISOString()).toBe(responses[0].data.updatedAt);
    } finally { await Promise.allSettled(requests); spy.mockRestore(); }
  });

  it.each([false, true])('commits one payment after overlap (first attempt fails=%s)', async fail => {
    const charge = await create();
    const before = await snapshot();
    const entered = deferred();
    const release = deferred();
    const original = ChargeHistoryService.prototype.recordPaid;
    const spy = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid').mockImplementationOnce(async function (this: ChargeHistoryService, ...args) {
      entered.resolve();
      await release.promise;
      if (fail) throw new Error('Synthetic private history diagnostic');
      return original.apply(this, args);
    });
    const competitorEntered = deferred();
    const originalPay = ChargesService.prototype.markAsPaid;
    let calls = 0;
    const payment = jest.spyOn(ChargesService.prototype, 'markAsPaid').mockImplementation(function (this: ChargesService, id) {
      if (++calls > 1) competitorEntered.resolve();
      return originalPay.call(this, id);
    });
    const winner = pay(charge._id);
    const requests = [winner];
    try {
      await Promise.race([entered.promise, winner.then(() => { throw new Error('Winner did not reach history barrier'); })]);
      // Independent reads cannot see either uncommitted write.
      expect(await snapshot()).toEqual(before);
      requests.push(...Array.from({ length: 10 }, () => pay(charge._id)));
      await Promise.race([
        competitorEntered.promise,
        Promise.all(requests.slice(1)).then(() => { throw new Error('No competitor reached the service'); }),
      ]);
      release.resolve();
      const results = await Promise.all(requests);
      expect(results[0].status).toBe(fail ? 500 : 200);
      if (fail) expect(results[0].data).toEqual({ statusCode: 500, message: 'Internal server error' });
      for (const result of results.slice(1)) {
        expect(result.status).toBe(200);
        expect(result.data).toEqual(results[1].data);
      }
      expect(await history(charge._id)).toHaveLength(1);
      const record = await stored(charge._id);
      expect(record?.paidAt.toISOString()).toBe(results[1].data.paidAt);
      expect(record?.updatedAt.toISOString()).toBe(results[1].data.updatedAt);
      const final = await snapshot();
      expect((await pay(charge._id)).data).toEqual(results[1].data);
      expect(await snapshot()).toEqual(final);
    } finally {
      release.resolve();
      await Promise.allSettled(requests);
      payment.mockRestore();
      spy.mockRestore();
    }
  });

  it('does not repair legacy paid records or backfill history', async () => {
    const charge = await create();
    await db.collection('charges').updateOne({ _id: new mongo.ObjectId(charge._id) }, { $set: { status: 'paid', paidAt: null } });
    const before = await snapshot();
    const spy = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid');
    try {
      const response = await pay(charge._id);
      expect(response.status).toBe(200);
      expect(response.data).toEqual({ ...charge, status: 'paid', paidAt: null });
      expect(await snapshot()).toEqual(before);
      expect(await history(charge._id)).toHaveLength(0);
      expect(spy).not.toHaveBeenCalled();
    } finally { spy.mockRestore(); }
  });

  it('preserves missing and malformed ID errors without writes', async () => {
    const before = await snapshot();
    const missing = await pay(new mongo.ObjectId().toHexString());
    expect(missing.status).toBe(404);
    expect(missing.data).toEqual({ statusCode: 404, message: 'Charge not found', error: 'Not Found' });
    const malformed = await pay('invalid-id');
    expect(malformed.status).toBe(400);
    expect(malformed.data).toEqual({ statusCode: 400, message: ['id must be a mongodb id'], error: 'Bad Request' });
    expect(await snapshot()).toEqual(before);
  });

  it('rejects unsupported stored statuses without changing records', async () => {
    const charge = await create();
    await db.collection('charges').updateOne({ _id: new mongo.ObjectId(charge._id) }, { $set: { status: 'unknown' } });
    const before = await snapshot();
    const response = await pay(charge._id);
    expect(response.status).toBe(500);
    expect(response.data).toEqual({ statusCode: 500, message: 'Internal server error' });
    expect(await snapshot()).toEqual(before);
  });
});
