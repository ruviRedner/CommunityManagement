import { existsSync } from 'node:fs';
import { mongo } from 'mongoose';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { HistoryService } from '../../../server/src/app/modules/history/history.service';

const collections = ['members', 'guests', 'charges', 'expenses', 'history'];
const expenseDate = '2026-01-02';
const zero = { paidIncome: 0, openDebts: 0, expenses: 0, balance: 0, membersCount: 0 };
const baseline = { paidIncome: 100.10, openDebts: 75.55, expenses: 30.25, balance: 69.85, membersCount: 2 };

describe('complete authenticated financial workflow', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient | undefined;
  let db: mongo.Db;
  beforeEach(async () => {
    fixture = await startTestApp();
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect(); // The existing fixture guard admits only its owned endpoint/database.
    db = client.db(fixture.dbName);
  });
  afterEach(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
    client = undefined;
  });
  const snapshot = () => Promise.all(collections.map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const summary = async (expected: typeof zero, historyCount: number) => {
    const before = await snapshot();
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual(expected);
    expect(await db.collection('history').countDocuments()).toBe(historyCount);
    expect(await snapshot()).toEqual(before);
  };
  const post = async (path: string, body: unknown) => {
    const response = await fixture.api.post(`/api/${path}`, body);
    expect(response.status).toBe(201);
    return response.data;
  };
  const pay = (id: string) => fixture.api.patch(`/api/charges/${id}/pay`, undefined, { validateStatus: () => true, timeout: 15000 });
  const people = async () => {
    const member = await post('members', { firstName: 'Synthetic', lastName: 'Member', phone: '0501234567' });
    const other = await post('members', { firstName: 'Second', lastName: 'Member', phone: '0501234568' });
    const guest = await post('guests', { fullName: 'Synthetic Guest', phone: '0501234569', note: 'Synthetic visit' });
    return { member, other, guest };
  };
  const charges = async (p: Awaited<ReturnType<typeof people>>) => ({
    member: await post('charges', { payerType: 'member', memberId: p.member._id, amount: 100.10, description: 'Member event' }),
    guest: await post('charges', { payerType: 'guest', guestId: p.guest._id, amount: 50.20, description: 'Guest event' }),
    pending: await post('charges', { payerType: 'member', memberId: p.other._id, amount: 25.35, description: 'Pending event' }),
  });
  const expense = (title: string, amount: number) => post('expenses', { title, amount, description: 'Synthetic supplies', expenseDate });
  const populated = async () => {
    const p = await people(); const c = await charges(p);
    const a = await expense('Expense A', 20.15); const b = await expense('Expense B', 10.10);
    expect((await pay(c.member._id)).status).toBe(200);
    await summary(baseline, 9);
    return { p, c, a, b };
  };

  it('reconciles every ledger checkpoint and all eleven history records', async () => {
    await summary(zero, 0);
    const p = await people();
    await summary({ ...zero, membersCount: 2 }, 3);
    const c = await charges(p);
    await summary({ ...zero, membersCount: 2, openDebts: 175.65 }, 6);
    const a = await expense('Expense A', 20.15);
    await summary({ ...zero, membersCount: 2, openDebts: 175.65, expenses: 20.15, balance: -20.15 }, 7);
    const b = await expense('Expense B', 10.10);
    await summary({ ...zero, membersCount: 2, openDebts: 175.65, expenses: 30.25, balance: -30.25 }, 8);
    const first = await pay(c.member._id);
    expect(first.status).toBe(200);
    await summary(baseline, 9);
    const paidSnapshot = await snapshot();
    const retry = await pay(c.member._id);
    expect(retry.status).toBe(200); expect(retry.data).toEqual(first.data);
    expect(await snapshot()).toEqual(paidSnapshot);
    await summary(baseline, 9);
    // All requests settle before inspecting state or releasing owned resources.
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => pay(c.guest._id)));
    const responses = results.map(result => { if (result.status === 'rejected') throw result.reason; return result.value; });
    for (const response of responses) { expect(response.status).toBe(200); expect(response.data).toEqual(responses[0].data); }
    const paidGuest = responses[0].data;
    await summary({ paidIncome: 150.30, openDebts: 25.35, expenses: 30.25, balance: 120.05, membersCount: 2 }, 10);
    const bothPaid = await snapshot();
    const guestRetry = await pay(c.guest._id);
    expect(guestRetry.status).toBe(200); expect(guestRetry.data).toEqual(paidGuest);
    expect(await snapshot()).toEqual(bothPaid);
    const deleted = await fixture.api.delete(`/api/expenses/${b._id}`);
    expect(deleted.status).toBe(200); expect(deleted.data).toBe('');
    await summary({ paidIncome: 150.30, openDebts: 25.35, expenses: 20.15, balance: 130.15, membersCount: 2 }, 11);
    expect(await db.collection('members').countDocuments()).toBe(2);
    expect(await db.collection('guests').countDocuments()).toBe(1);
    const storedCharges = await db.collection('charges').find().toArray();
    expect(storedCharges).toHaveLength(3);
    for (const [created, paid] of [[c.member, first.data], [c.guest, paidGuest]]) {
      const stored = storedCharges.find(row => String(row._id) === created._id);
      expect(stored).toMatchObject({ status: 'paid', amount: created.amount, paidAt: new Date(paid.paidAt), updatedAt: new Date(paid.updatedAt) });
      expect(stored).not.toHaveProperty('amountMinor');
    }
    expect(storedCharges.find(row => String(row._id) === c.pending._id)).toMatchObject({ status: 'pending', amount: 25.35, paidAt: null });
    const storedExpenses = await db.collection('expenses').find().toArray();
    expect(storedExpenses).toHaveLength(1);
    expect(storedExpenses[0]).toMatchObject({ _id: new mongo.ObjectId(a._id), amount: 20.15, expenseDate: new Date('2026-01-02T00:00:00.000Z') });
    const expected = [
      { action: 'member_created', entityType: 'member', entityId: p.member._id, title: 'נוסף חבר חדש', description: 'Synthetic Member נוסף לרשימת חברי הקהילה', metadata: { phone: '0501234567' } },
      { action: 'member_created', entityType: 'member', entityId: p.other._id, title: 'נוסף חבר חדש', description: 'Second Member נוסף לרשימת חברי הקהילה', metadata: { phone: '0501234568' } },
      { action: 'guest_created', entityType: 'guest', entityId: p.guest._id, title: 'נוסף אורח חדש', description: 'Synthetic Guest נוסף לרשימת האורחים', metadata: { phone: '0501234569', note: 'Synthetic visit' } },
      { action: 'charge_created', entityType: 'charge', entityId: c.member._id, title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪100.1 עבור Synthetic Member: Member event', metadata: { amount: 100.10, payerType: 'member' } },
      { action: 'charge_created', entityType: 'charge', entityId: c.guest._id, title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪50.2 עבור Synthetic Guest: Guest event', metadata: { amount: 50.20, payerType: 'guest' } },
      { action: 'charge_created', entityType: 'charge', entityId: c.pending._id, title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪25.35 עבור Second Member: Pending event', metadata: { amount: 25.35, payerType: 'member' } },
      { action: 'charge_paid', entityType: 'charge', entityId: c.member._id, title: 'חיוב סומן כשולם', description: 'Synthetic Member שילם ₪100.1 עבור Member event', metadata: { amount: 100.10, paidAt: first.data.paidAt } },
      { action: 'charge_paid', entityType: 'charge', entityId: c.guest._id, title: 'חיוב סומן כשולם', description: 'Synthetic Guest שילם ₪50.2 עבור Guest event', metadata: { amount: 50.20, paidAt: paidGuest.paidAt } },
      { action: 'expense_created', entityType: 'expense', entityId: a._id, title: 'נוספה הוצאה', description: 'נוספה הוצאה בסך ₪20.15 עבור Expense A', metadata: { amount: 20.15, description: 'Synthetic supplies', expenseDate: '2026-01-02T00:00:00.000Z' } },
      { action: 'expense_created', entityType: 'expense', entityId: b._id, title: 'נוספה הוצאה', description: 'נוספה הוצאה בסך ₪10.1 עבור Expense B', metadata: { amount: 10.10, description: 'Synthetic supplies', expenseDate: '2026-01-02T00:00:00.000Z' } },
      { action: 'expense_deleted', entityType: 'expense', entityId: b._id, title: 'הוצאה נמחקה', description: 'Expense B — ₪10.1', metadata: { amount: 10.10, title: 'Expense B' } },
    ];
    const beforeReads = await snapshot();
    const history = (await fixture.api.get('/api/history')).data;
    const raw = JSON.parse(JSON.stringify(await db.collection('history').find().toArray()));
    expect(history).toHaveLength(11); expect(raw).toHaveLength(11);
    expect(history).toEqual(expect.arrayContaining(raw));
    for (const record of expected) {
      const matches = history.filter((row: { action: string; entityId: string }) => row.action === record.action && row.entityId === record.entityId);
      expect(matches).toHaveLength(1); expect(matches[0]).toMatchObject(record);
      expect(matches[0].metadata).toEqual(record.metadata);
      expect(new Date(matches[0].createdAt).toISOString()).toBe(matches[0].createdAt);
    }
    expect(await snapshot()).toEqual(beforeReads);
  });

  it('rejects unauthorized, CSRF and invalid-amount writes on a populated ledger, then recovers', async () => {
    const { c, b } = await populated();
    const before = await snapshot();
    const requests = [
      { method: 'PATCH', url: `/api/charges/${c.guest._id}/pay`, headers: {}, status: 401 },
      { method: 'DELETE', url: `/api/expenses/${b._id}`, headers: { Cookie: fixture.cookie, ...fixture.loginHeaders }, status: 403 },
      { method: 'DELETE', url: `/api/expenses/${b._id}`, headers: { Cookie: fixture.cookie, ...fixture.loginHeaders, 'X-CSRF-Token': 'wrong' }, status: 403 },
    ];
    for (const request of requests) {
      const response = await fixture.anonymous.request({ ...request, validateStatus: () => true });
      expect(response.status).toBe(request.status);
      expect(response.data).toEqual({ statusCode: request.status, message: request.status === 401 ? 'Unauthorized' : 'Forbidden' });
      expect(await snapshot()).toEqual(before); await summary(baseline, 9);
    }
    const invalid = await fixture.api.post('/api/expenses', { title: 'Rejected', description: 'Synthetic', expenseDate, amount: 1.005 }, { validateStatus: () => true });
    expect(invalid.status).toBe(400); expect(await snapshot()).toEqual(before); await summary(baseline, 9);
    expect((await pay(c.guest._id)).status).toBe(200);
    await summary({ paidIncome: 150.30, openDebts: 25.35, expenses: 30.25, balance: 120.05, membersCount: 2 }, 10);
    expect((await fixture.api.post('/api/auth/logout')).status).toBe(204);
    const loggedOut = await snapshot();
    for (const request of [{ method: 'GET', url: '/api/dashboard/summary' }, { method: 'DELETE', url: `/api/expenses/${b._id}` }]) {
      const response = await fixture.api.request({ ...request, validateStatus: () => true });
      expect(response.status).toBe(401); expect(response.data).toEqual({ statusCode: 401, message: 'Unauthorized' });
    }
    expect(await snapshot()).toEqual(loggedOut);
  });

  const operations = [
    { kind: 'guest-charge', action: 'charge_created', expected: { ...baseline, openDebts: 80.80 } },
    { kind: 'payment', action: 'charge_paid', expected: { paidIncome: 150.30, openDebts: 25.35, expenses: 30.25, balance: 120.05, membersCount: 2 } },
    { kind: 'expense-create', action: 'expense_created', expected: { ...baseline, expenses: 35.50, balance: 64.60 } },
    { kind: 'expense-delete', action: 'expense_deleted', expected: { ...baseline, expenses: 20.15, balance: 79.95 } },
  ];
  it.each(operations)('rolls back and recovers $kind without disturbing the populated ledger', async operation => {
    const { p, c, b } = await populated();
    if (operation.kind === 'guest-charge') {
      // Owned fixture setup only: ensure a leaked lastUsedAt write cannot hide in the same millisecond.
      await db.collection('guests').updateOne({ _id: new mongo.ObjectId(p.guest._id) }, { $set: { lastUsedAt: new Date('2000-01-01T00:00:00.000Z') } });
    }
    const invoke = () => {
      const options = { validateStatus: () => true, timeout: 15000 };
      switch (operation.kind) {
        case 'guest-charge': return fixture.api.post('/api/charges', { payerType: 'guest', guestId: p.guest._id, amount: 5.25, description: 'Recovery charge' }, options);
        case 'payment': return pay(c.guest._id);
        case 'expense-create': return fixture.api.post('/api/expenses', { title: 'Recovery expense', description: 'Synthetic supplies', amount: 5.25, expenseDate }, options);
        default: return fixture.api.delete(`/api/expenses/${b._id}`, options);
      }
    };
    const before = await snapshot();
    const service = fixture.app.get(HistoryService);
    const original = service.create.bind(service);
    const observations: { action: string; active: boolean; inserted: boolean }[] = [];
    // No assertions inside this callback: HTTP error handling must not swallow failures.
    const spy = jest.spyOn(service, 'create').mockImplementationOnce(async (input, session) => {
      const observed = { action: input.action, active: session?.inTransaction() === true, inserted: false };
      observations.push(observed);
      await original(input, session); observed.inserted = true;
      throw new Error('Synthetic workflow history failure');
    });
    try {
      const failed = await invoke();
      expect(failed.status).toBe(500); expect(failed.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(observations).toEqual([{ action: operation.action, active: true, inserted: true }]);
      expect(await snapshot()).toEqual(before); await summary(baseline, 9);
    } finally { spy.mockRestore(); }
    const recoveryStarted = Date.now();
    const recovered = await invoke();
    const recoveryFinished = Date.now();
    expect(recovered.status).toBe(operation.kind === 'payment' || operation.kind === 'expense-delete' ? 200 : 201);
    await summary(operation.expected, 10);
    const entityId = operation.kind === 'expense-delete' ? b._id : recovered.data._id;
    expect(await db.collection('history').countDocuments({ action: operation.action, entityId })).toBe(1);
    const after = await snapshot();
    // Construct the complete expected ledger, allowing only explicit operation deltas.
    const expectedLedger = before.map(records => [...records]);
    const inRecoveryWindow = (value: Date) => {
      expect(value).toBeInstanceOf(Date);
      expect(value.getTime()).toBeGreaterThanOrEqual(recoveryStarted);
      expect(value.getTime()).toBeLessThanOrEqual(recoveryFinished);
    };
    const createdAt = new Date(recovered.data.createdAt);
    const updatedAt = new Date(recovered.data.updatedAt);
    let expectedHistory: Record<string, unknown>;
    if (operation.kind === 'guest-charge') {
      inRecoveryWindow(createdAt); inRecoveryWindow(updatedAt);
      expect(updatedAt).toEqual(createdAt);
      expect(before[2].some(row => String(row._id) === entityId)).toBe(false);
      expectedLedger[2].push({
        _id: new mongo.ObjectId(entityId), payerType: 'guest', memberId: null,
        guestId: new mongo.ObjectId(p.guest._id), amount: 5.25, description: 'Recovery charge',
        status: 'pending', paidAt: null, createdAt, updatedAt,
      });
      const guest = after[1].find(row => String(row._id) === p.guest._id);
      expect(guest).toBeDefined();
      if (!guest) throw new Error('Recovered guest is missing');
      inRecoveryWindow(guest.lastUsedAt); inRecoveryWindow(guest.updatedAt);
      expect(guest.lastUsedAt.getTime()).toBeGreaterThan(Date.parse('2000-01-01T00:00:00.000Z'));
      expectedLedger[1] = before[1].map(row => String(row._id) === p.guest._id
        ? { ...row, lastUsedAt: guest.lastUsedAt, updatedAt: guest.updatedAt } : row);
      expectedHistory = {
        action: 'charge_created', entityType: 'charge', entityId, title: 'נוצר חיוב חדש',
        description: 'נוצר חיוב בסך ₪5.25 עבור Synthetic Guest: Recovery charge',
        metadata: { amount: 5.25, payerType: 'guest' },
      };
    } else if (operation.kind === 'payment') {
      expect(entityId).toBe(c.guest._id);
      const paidAt = new Date(recovered.data.paidAt);
      inRecoveryWindow(paidAt); inRecoveryWindow(updatedAt);
      expect(before[2].find(row => String(row._id) === c.guest._id)).toMatchObject({
        payerType: 'guest', memberId: null, guestId: new mongo.ObjectId(p.guest._id),
        amount: 50.20, description: 'Guest event', status: 'pending', paidAt: null,
      });
      expectedLedger[2] = before[2].map(row => String(row._id) === c.guest._id
        ? { ...row, status: 'paid', paidAt, updatedAt } : row);
      expectedHistory = {
        action: 'charge_paid', entityType: 'charge', entityId, title: 'חיוב סומן כשולם',
        description: 'Synthetic Guest שילם ₪50.2 עבור Guest event',
        metadata: { amount: 50.20, paidAt },
      };
    } else if (operation.kind === 'expense-create') {
      inRecoveryWindow(createdAt); inRecoveryWindow(updatedAt);
      expect(updatedAt).toEqual(createdAt);
      expect(before[3].some(row => String(row._id) === entityId)).toBe(false);
      expectedLedger[3].push({
        _id: new mongo.ObjectId(entityId), title: 'Recovery expense', description: 'Synthetic supplies',
        amount: 5.25, expenseDate: new Date('2026-01-02T00:00:00.000Z'), createdAt, updatedAt,
      });
      expectedHistory = {
        action: 'expense_created', entityType: 'expense', entityId, title: 'נוספה הוצאה',
        description: 'נוספה הוצאה בסך ₪5.25 עבור Recovery expense',
        metadata: { amount: 5.25, description: 'Synthetic supplies', expenseDate: new Date('2026-01-02T00:00:00.000Z') },
      };
    } else {
      expect(recovered.data).toBe('');
      expectedLedger[3] = before[3].filter(row => String(row._id) !== b._id);
      expectedHistory = {
        action: 'expense_deleted', entityType: 'expense', entityId, title: 'הוצאה נמחקה',
        description: 'Expense B — ₪10.1', metadata: { amount: 10.10, title: 'Expense B' },
      };
    }
    const newHistory = after[4].filter(row => !before[4].some(old => old._id.equals(row._id)));
    expect(newHistory).toHaveLength(1);
    inRecoveryWindow(newHistory[0].createdAt);
    expect(newHistory[0]).toEqual({ ...expectedHistory, _id: newHistory[0]._id, createdAt: newHistory[0].createdAt });
    expectedLedger[4].push(newHistory[0]);
    const sortRecords = (records: mongo.WithId<mongo.Document>[]) =>
      [...records].sort((left, right) => String(left._id).localeCompare(String(right._id)));
    // Exact equality includes identities, cardinality, references, all fields and unrelated records.
    expect(after.map(sortRecords)).toEqual(expectedLedger.map(sortRecords));
    if (operation.kind === 'payment') {
      const retry = await pay(c.guest._id);
      expect(retry.status).toBe(200); expect(retry.data).toEqual(recovered.data);
      expect(await snapshot()).toEqual(after);
    }
  });
});
