import { mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';

describe('HTTP response contracts', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  const collections = ['members', 'guests', 'charges', 'expenses', 'history'];
  const snapshot = () => Promise.all(collections.map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  beforeAll(async () => {
    fixture = await startTestApp();
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect();
    db = client.db(fixture.dbName);
  });
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  it('preserves response shapes, all history actions and read-only listing', async () => {
    const memberInput = { firstName: 'Contract', lastName: 'Member', phone: '0501234567' };
    const memberResponse = await fixture.api.post('/api/members', memberInput);
    expect(memberResponse.status).toBe(201);
    const member = memberResponse.data;
    expect(member).toMatchObject({ ...memberInput, notes: '' });
    const nullable = (await fixture.api.post('/api/members', { ...memberInput, notes: null })).data;
    expect(nullable.notes).toBeNull();
    const guestInput = { fullName: 'Contract Guest', phone: '0501234567', note: 'Synthetic note' };
    const guestResponse = await fixture.api.post('/api/guests', guestInput);
    expect(guestResponse.status).toBe(201);
    const guest = guestResponse.data;
    expect(guest).toMatchObject(guestInput);
    for (const record of [member, guest]) {
      expect(typeof record._id).toBe('string');
      for (const key of ['createdAt', 'updatedAt']) {
        expect(typeof record[key]).toBe('string');
        expect(new Date(record[key]).toISOString()).toBe(record[key]);
      }
    }
    expect(typeof guest.lastUsedAt).toBe('string');
    const ids: string[] = [];
    for (const [payerType, reference, id] of [['member', 'memberId', member._id], ['guest', 'guestId', guest._id]]) {
      const response = await fixture.api.post('/api/charges', { payerType, [reference]: id, amount: 1.15, description: 'Contract charge' });
      expect(response.status).toBe(201);
      expect(response.data).toMatchObject({ payerType, [reference]: id, amount: 1.15, status: 'pending', paidAt: null });
      expect(response.data[payerType === 'member' ? 'guestId' : 'memberId']).toBeNull();
      ids.push(response.data._id);
      const first = await fixture.api.patch(`/api/charges/${response.data._id}/pay`);
      const retry = await fixture.api.patch(`/api/charges/${response.data._id}/pay`);
      expect(first.status).toBe(200);
      expect(retry.status).toBe(200);
      expect(first.data[reference]).toBe(id);
      expect(first.data.status).toBe('paid');
      expect(new Date(first.data.paidAt).toISOString()).toBe(first.data.paidAt);
      expect(retry.data).toEqual(first.data);
    }
    const expenseInput = { title: 'Contract expense', amount: 1.15, description: 'Synthetic expense', expenseDate: '2026-01-02' };
    const expenseResponse = await fixture.api.post('/api/expenses', expenseInput);
    expect(expenseResponse.status).toBe(201);
    expect(expenseResponse.data).toMatchObject({ ...expenseInput, expenseDate: '2026-01-02T00:00:00.000Z' });
    const expenseList = await fixture.api.get('/api/expenses');
    expect(expenseList.data).toContainEqual(expenseResponse.data);
    const deleted = await fixture.api.delete(`/api/expenses/${expenseResponse.data._id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.data).toBe('');
    const before = await snapshot();
    expect((await fixture.api.get('/api/members')).data).toEqual(expect.arrayContaining([member, nullable]));
    expect((await fixture.api.get('/api/guests/recent')).data[0]).toMatchObject({ _id: guest._id, ...guestInput });
    const listed = (await fixture.api.get('/api/charges')).data;
    expect(listed.find((row: { _id: string }) => row._id === ids[0]).memberId).toEqual({ _id: member._id, ...memberInput });
    expect(listed.find((row: { _id: string }) => row._id === ids[1]).guestId).toEqual({ _id: guest._id, ...guestInput });
    const history = (await fixture.api.get('/api/history')).data;
    expect(new Set(history.map((row: { action: string }) => row.action))).toEqual(new Set(['member_created', 'guest_created', 'charge_created', 'charge_paid', 'expense_created', 'expense_deleted']));
    for (const row of history) {
      expect(typeof row.entityId).toBe('string');
      expect(typeof row.title).toBe('string');
      expect(typeof row.description).toBe('string');
      expect(new Date(row.createdAt).toISOString()).toBe(row.createdAt);
      expect(row.entityType).toBe(row.action.split('_')[0]);
      const stored = await db.collection('history').findOne({ _id: new mongo.ObjectId(row._id) });
      expect(row).toEqual(JSON.parse(JSON.stringify(stored)));
      if (row.action === 'charge_paid') expect(typeof row.metadata.paidAt).toBe('string');
      if (row.action === 'expense_created') expect(row.metadata.expenseDate).toBe('2026-01-02T00:00:00.000Z');
      if (row.action.startsWith('charge_') || row.action.startsWith('expense_')) expect(row.metadata.amount).toBe(1.15);
    }
    expect(history).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: 'member_created', entityId: member._id, title: 'נוסף חבר חדש', description: 'Contract Member נוסף לרשימת חברי הקהילה', metadata: { phone: memberInput.phone } }),
      expect.objectContaining({ action: 'guest_created', entityId: guest._id, title: 'נוסף אורח חדש', description: 'Contract Guest נוסף לרשימת האורחים', metadata: { phone: guestInput.phone, note: guestInput.note } }),
      expect.objectContaining({ action: 'charge_created', entityId: ids[0], title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪1.15 עבור Contract Member: Contract charge', metadata: { amount: 1.15, payerType: 'member' } }),
      expect.objectContaining({ action: 'charge_paid', entityId: ids[1], title: 'חיוב סומן כשולם', description: 'Contract Guest שילם ₪1.15 עבור Contract charge' }),
      expect.objectContaining({ action: 'expense_created', entityId: expenseResponse.data._id, title: 'נוספה הוצאה', description: 'נוספה הוצאה בסך ₪1.15 עבור Contract expense' }),
      expect.objectContaining({ action: 'expense_deleted', entityId: expenseResponse.data._id, title: 'הוצאה נמחקה', description: 'Contract expense — ₪1.15', metadata: { amount: 1.15, title: expenseInput.title } }),
    ]));
    expect(await snapshot()).toEqual(before);
    // Delete only fixture-owned references to exercise populate(null), not financial writes.
    await db.collection('members').deleteOne({ _id: new mongo.ObjectId(member._id) });
    await db.collection('guests').deleteOne({ _id: new mongo.ObjectId(guest._id) });
    const orphanBefore = await snapshot();
    const orphaned = (await fixture.api.get('/api/charges')).data;
    expect(orphaned).toHaveLength(2);
    for (const row of orphaned) { expect(row.memberId).toBeNull(); expect(row.guestId).toBeNull(); }
    expect(await snapshot()).toEqual(orphanBefore);
  });
});
