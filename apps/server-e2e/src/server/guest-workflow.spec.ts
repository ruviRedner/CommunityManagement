import { mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { HistoryService } from '../../../server/src/app/modules/history/history.service';

const input = { fullName: 'Synthetic Guest', phone: '050-1234567', note: 'Synthetic note' };
describe('guest workflow boundaries', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  const post = (path: string, body: unknown) => fixture.api.post(path, body, { validateStatus: () => true, timeout: 15000 });
  const snapshot = () => Promise.all(['guests', 'charges', 'history', 'members', 'expenses'].map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const charge = (guestId: string) => ({ payerType: 'guest', guestId, amount: 1.15, description: 'Synthetic charge' });
  beforeAll(async () => {
    fixture = await startTestApp();
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect(); // Existing M2/M6 guard verifies ownership.
    db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    for (const name of ['guests', 'charges', 'history', 'members', 'expenses']) await db.collection(name).deleteMany({});
  });
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  it('preserves guest creation, charge history and transactional lastUsedAt', async () => {
    const guest = await post('/api/guests', input);
    expect(guest.status).toBe(201);
    expect(guest.data).toMatchObject(input);
    expect(await db.collection('guests').countDocuments()).toBe(1);
    const createdHistory = await db.collection('history').find({ action: 'guest_created', entityId: guest.data._id }).toArray();
    expect(createdHistory).toHaveLength(1);
    expect(createdHistory[0]).toMatchObject({ description: 'Synthetic Guest נוסף לרשימת האורחים', metadata: { phone: input.phone, note: input.note } });
    await db.collection('guests').updateOne({ _id: new mongo.ObjectId(guest.data._id) }, { $set: { lastUsedAt: new Date('2000-01-01') } });
    const result = await post('/api/charges', charge(guest.data._id));
    expect(result.status).toBe(201);
    expect(result.data).toMatchObject({ ...charge(guest.data._id), status: 'pending', memberId: null });
    const stored = await db.collection('guests').findOne({ _id: new mongo.ObjectId(guest.data._id) });
    expect(stored?.lastUsedAt.getTime()).toBeGreaterThan(Date.parse('2000-01-01'));
    expect(await db.collection('history').countDocuments({ action: 'charge_created', entityId: result.data._id })).toBe(1);
  });

  it.each([
    { fullName: '   ' }, { note: '' }, { note: '   ' }, { phone: 'invalid' }, { phone: '0'.repeat(21) },
  ])('rejects invalid guest data before writes: %j', async invalid => {
    const before = await snapshot();
    expect((await post('/api/guests', { ...input, ...invalid })).status).toBe(400);
    expect(await snapshot()).toEqual(before);
  });

  it('rejects invalid charges and missing references without touching guests or history', async () => {
    const guest = (await post('/api/guests', input)).data;
    const before = await snapshot();
    for (const invalid of [{ description: '   ' }, { amount: 1.005 }]) {
      expect((await post('/api/charges', { ...charge(guest._id), ...invalid })).status).toBe(400);
      expect(await snapshot()).toEqual(before);
    }
    const missing = await post('/api/charges', charge(new mongo.ObjectId().toHexString()));
    expect(missing.status).toBe(404);
    expect(missing.data).toEqual({ statusCode: 404, error: 'Not Found', message: 'Guest not found' });
    expect(await snapshot()).toEqual(before);
  });

  it('keeps the acknowledged guest when charge/history roll back', async () => {
    const guest = (await post('/api/guests', input)).data;
    const before = await snapshot();
    const original = HistoryService.prototype.create;
    let inserted = false;
    const spy = jest.spyOn(HistoryService.prototype, 'create').mockImplementationOnce(async function (this: HistoryService, record, session) {
      await original.call(this, record, session);
      inserted = true;
      throw new Error('Synthetic history failure');
    });
    try {
      const result = await post('/api/charges', charge(guest._id));
      expect(result.status).toBe(500);
      expect(result.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      expect(inserted).toBe(true);
      expect(await snapshot()).toEqual(before);
    } finally { spy.mockRestore(); }
    expect((await post('/api/charges', charge(guest._id))).status).toBe(201);
    expect(await db.collection('guests').countDocuments()).toBe(1);
    expect(await db.collection('charges').countDocuments()).toBe(1);
  });

  it('documents guest/history partial failure without claiming transactional guest creation', async () => {
    const spy = jest.spyOn(HistoryService.prototype, 'create').mockRejectedValueOnce(new Error('Synthetic guest history failure'));
    try {
      const result = await post('/api/guests', input);
      expect(result.status).toBe(500);
      expect(result.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      expect(await db.collection('guests').countDocuments()).toBe(1);
      expect(await db.collection('history').countDocuments()).toBe(0);
      expect(await db.collection('charges').countDocuments()).toBe(0);
    } finally { spy.mockRestore(); }
  });

  it('does not imply server-side deduplication for repeated creation POSTs', async () => {
    const first = await post('/api/guests', input);
    const second = await post('/api/guests', input);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.data._id).not.toBe(second.data._id);
    const a = await post('/api/charges', charge(first.data._id));
    const b = await post('/api/charges', charge(first.data._id));
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.data._id).not.toBe(b.data._id);
    expect(await db.collection('guests').countDocuments()).toBe(2);
    expect(await db.collection('charges').countDocuments()).toBe(2);
    expect(await db.collection('history').countDocuments({ action: 'charge_created' })).toBe(2);
  });
});
