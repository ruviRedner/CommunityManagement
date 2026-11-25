import { connections, Connection, mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { HistoryService } from '../../../server/src/app/modules/history/history.service';

describe('atomic financial transactions', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let connection: Connection;
  let memberId: string;
  let guestId: string;
  const expense = { title: 'Synthetic expense', description: 'Precision retained', amount: 1.15, expenseDate: '0001-01-01' };
  const snapshot = () => Promise.all(['members', 'guests', 'charges', 'expenses', 'history']
    .map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const post = (path: string, body: unknown) => fixture.api.post(path, body, { validateStatus: () => true, timeout: 15000 });
  const createCharge = (guest = false) => post('/api/charges', {
    payerType: guest ? 'guest' : 'member', ...(guest ? { guestId } : { memberId }), amount: 1.15, description: 'Synthetic charge',
  });
  const pay = (id: string) => fixture.api.patch(`/api/charges/${id}/pay`, undefined, { validateStatus: () => true, timeout: 15000 });
  beforeAll(async () => {
    fixture = await startTestApp();
    const owned = connections.find(item => item.name === fixture.dbName && item.port === fixture.databasePort && item.host === '127.0.0.1');
    if (!owned) throw new Error('Owned connection missing');
    connection = owned;
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect();
    db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    for (const name of ['members', 'guests', 'charges', 'expenses', 'history']) await db.collection(name).deleteMany({});
    memberId = (await post('/api/members', { firstName: 'Test', lastName: 'Member', phone: '0501234567' })).data._id;
    guestId = (await post('/api/guests', { fullName: 'Test Guest', phone: '0501234567', note: 'Synthetic' })).data._id;
    await db.collection('guests').updateOne({ _id: new mongo.ObjectId(guestId) }, { $set: { lastUsedAt: new Date('2000-01-01') } });
  });
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  for (const operation of ['member-charge', 'guest-charge', 'expense-create', 'expense-delete'] as const) {
    it.each([false, true])(`rolls back ${operation} and history (history inserted=%s)`, async inserted => {
      const existing = operation === 'expense-delete' ? (await post('/api/expenses', expense)).data._id : undefined;
      const before = await snapshot();
      const original = HistoryService.prototype.create;
      const history = jest.spyOn(HistoryService.prototype, 'create').mockImplementationOnce(async function (this: HistoryService, input, session) {
        expect(session?.inTransaction()).toBe(true);
        if (inserted) await original.call(this, input, session);
        throw new Error('Synthetic private financial diagnostic');
      });
      try {
        const response = operation === 'member-charge' ? await createCharge()
          : operation === 'guest-charge' ? await createCharge(true)
          : operation === 'expense-create' ? await post('/api/expenses', expense)
          : await fixture.api.delete(`/api/expenses/${existing}`, { validateStatus: () => true, timeout: 15000 });
        expect(response.status).toBe(500);
        expect(response.data).toEqual({ statusCode: 500, message: 'Internal server error' });
        expect(history).toHaveBeenCalledTimes(1);
        expect(await snapshot()).toEqual(before);
      } finally { history.mockRestore(); }
    });
  }

  it('commits guest timestamp, charge and original history content together', async () => {
    const result = await createCharge(true);
    expect(result.status).toBe(201);
    const guest = await db.collection('guests').findOne({ _id: new mongo.ObjectId(guestId) });
    expect(guest?.lastUsedAt.getTime()).toBeGreaterThan(Date.parse('2000-01-01'));
    expect(await db.collection('charges').countDocuments()).toBe(1);
    const records = await db.collection('history').find({ action: 'charge_created' }).toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ entityId: result.data._id, description: 'נוצר חיוב בסך ₪1.15 עבור Test Guest: Synthetic charge', metadata: { amount: 1.15, payerType: 'guest' } });
  });

  it('allows one concurrent expense deletion and preserves the existing 404 for the loser', async () => {
    const created = await post('/api/expenses', expense);
    expect(created.status).toBe(201);
    expect(created.data.expenseDate).toBe('0001-01-01T00:00:00.000Z');
    const results = await Promise.allSettled(Array.from({ length: 2 }, () => fixture.api.delete(`/api/expenses/${created.data._id}`, { validateStatus: () => true, timeout: 15000 })));
    const responses = results.map(result => { if (result.status === 'rejected') throw result.reason; return result.value; });
    expect(responses.map(result => result.status).sort()).toEqual([200, 404]);
    expect(responses.find(result => result.status === 200)?.data).toBe('');
    expect(responses.find(result => result.status === 404)?.data).toEqual({ statusCode: 404, error: 'Not Found', message: 'ההוצאה לא נמצאה' });
    expect(await db.collection('expenses').countDocuments()).toBe(0);
    const records = await db.collection('history').find({ action: 'expense_deleted', entityId: created.data._id }).toArray();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ description: 'Synthetic expense — ₪1.15', metadata: { amount: 1.15, title: 'Synthetic expense' } });
  });

  it.each(['charge_created', 'charge_paid', 'expense_created', 'expense_deleted'])('retries an aborted %s attempt without duplicate committed history', async action => {
    const chargeId = action === 'charge_paid' ? (await createCharge()).data._id : undefined;
    const expenseId = action === 'expense_deleted' ? (await post('/api/expenses', expense)).data._id : undefined;
    const original = HistoryService.prototype.create;
    const history = jest.spyOn(HistoryService.prototype, 'create').mockImplementationOnce(async function (this: HistoryService, input, session) {
      expect(input.action).toBe(action);
      expect(session?.inTransaction()).toBe(true);
      await original.call(this, input, session);
      const error = new mongo.MongoServerError({ message: 'Synthetic transaction conflict', code: 112 });
      error.addErrorLabel('TransientTransactionError');
      throw error;
    });
    try {
      const response = action === 'charge_created' ? await createCharge(true)
        : action === 'charge_paid' ? await pay(chargeId)
        : action === 'expense_created' ? await post('/api/expenses', expense)
        : await fixture.api.delete(`/api/expenses/${expenseId}`, { validateStatus: () => true, timeout: 15000 });
      expect(response.status).toBe(action.endsWith('created') ? 201 : 200);
      expect(history).toHaveBeenCalledTimes(2);
      expect(await db.collection('history').countDocuments({ action })).toBe(1);
      expect(await db.collection('charges').countDocuments()).toBe(action.startsWith('charge') ? 1 : 0);
      expect(await db.collection('expenses').countDocuments()).toBe(action === 'expense_created' ? 1 : 0);
    } finally { history.mockRestore(); }
  });

  it.each(['unknown-commit', 'post-commit-error', 'abort'])('ends sessions and handles %s without duplicate payment', async mode => {
    const chargeId = (await createCharge()).data._id;
    const before = await snapshot();
    const originalStart = connection.startSession.bind(connection);
    const commits: jest.SpyInstance[] = [];
    const endings: jest.SpyInstance[] = [];
    const history = jest.spyOn(HistoryService.prototype, 'create');
    const start = jest.spyOn(connection, 'startSession').mockImplementation(async (...args) => {
      const session = await originalStart(...args);
      endings.push(jest.spyOn(session, 'endSession'));
      const originalCommit = session.commitTransaction.bind(session);
      const commit = jest.spyOn(session, 'commitTransaction');
      if (commits.length === 0) commit.mockImplementationOnce(async () => {
        if (mode === 'abort') throw new Error('Synthetic commit failure');
        await originalCommit();
        if (mode === 'unknown-commit') {
          const error = new mongo.MongoServerError({ message: 'Synthetic lost acknowledgement' });
          error.addErrorLabel('UnknownTransactionCommitResult');
          throw error;
        }
        throw new Error('Synthetic post-commit error');
      });
      commits.push(commit);
      return session;
    });
    try {
      const response = await pay(chargeId);
      expect(response.status).toBe(mode === 'unknown-commit' ? 200 : 500);
      if (mode !== 'unknown-commit') expect(response.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      expect(history).toHaveBeenCalledTimes(1); // commit retries do not rerun the callback
      if (mode === 'unknown-commit') expect(commits[0]).toHaveBeenCalledTimes(2);
      for (const end of endings) expect(end).toHaveBeenCalled();
      if (mode === 'abort') expect(await snapshot()).toEqual(before);
      else {
        expect(await db.collection('history').countDocuments({ action: 'charge_paid', entityId: chargeId })).toBe(1);
        expect(await db.collection('charges').findOne({ _id: new mongo.ObjectId(chargeId) })).toMatchObject({ status: 'paid' });
      }
      expect((await pay(chargeId)).status).toBe(200);
      expect(await db.collection('history').countDocuments({ action: 'charge_paid', entityId: chargeId })).toBe(1);
      for (const end of endings) expect(end).toHaveBeenCalled();
    } finally {
      start.mockRestore(); history.mockRestore();
      for (const spy of [...commits, ...endings]) spy.mockRestore();
    }
  });
});
