import { connections, mongo, Model } from 'mongoose';
import { existsSync } from 'node:fs';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { ChargeHistoryService } from '../../../server/src/app/modules/charges/services/charge-history.service';

// Inject failures only into models belonging to the fixture's verified connection.
describe('payment failure boundaries', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let chargeModel: Model<unknown>;
  let memberModel: Model<unknown>;
  let chargeId: string;
  const snapshot = () => Promise.all(['members', 'guests', 'charges', 'expenses', 'history']
    .map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const pay = () => fixture.api.patch(`/api/charges/${chargeId}/pay`, undefined, { validateStatus: () => true });
  beforeAll(async () => {
    fixture = await startTestApp();
    const connection = connections.find(item => item.name === fixture.dbName && item.port === fixture.databasePort && item.host === '127.0.0.1');
    if (!connection) throw new Error('Owned application connection not found');
    chargeModel = connection.model<unknown>('Charge');
    memberModel = connection.model<unknown>('Member');
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect();
    db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    for (const name of ['members', 'guests', 'charges', 'expenses', 'history']) await db.collection(name).deleteMany({});
    const memberId = (await fixture.api.post('/api/members', { firstName: 'Test', lastName: 'Member', phone: '0501234567' })).data._id;
    chargeId = (await fixture.api.post('/api/charges', { payerType: 'member', memberId, amount: 1.15, description: 'Synthetic failure' })).data._id;
  });
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });

  it('leaves all state unchanged when the conditional update fails before persistence', async () => {
    const before = await snapshot();
    const query = chargeModel.findOneAndUpdate({}, {});
    jest.spyOn(query, 'exec').mockRejectedValueOnce(new Error('Synthetic private database diagnostic'));
    const update = jest.spyOn(chargeModel, 'findOneAndUpdate').mockReturnValueOnce(query);
    const payer = jest.spyOn(memberModel, 'findById');
    const history = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid');
    try {
      const result = await pay();
      expect(result.status).toBe(500);
      expect(result.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      expect(update).toHaveBeenCalledWith(
        { _id: chargeId, status: 'pending' },
        { $set: { status: 'paid', paidAt: expect.any(Date) } },
        { returnDocument: 'after' },
      );
      expect(payer).not.toHaveBeenCalled();
      expect(history).not.toHaveBeenCalled();
      expect(await snapshot()).toEqual(before);
      expect((await pay()).status).toBe(200);
      expect(history).toHaveBeenCalledTimes(1);
    } finally { update.mockRestore(); payer.mockRestore(); history.mockRestore(); }
  });

  it('does not retry payer lookup or history after a post-transition payer failure', async () => {
    const query = memberModel.findById(new mongo.ObjectId());
    jest.spyOn(query, 'exec').mockRejectedValueOnce(new Error('Synthetic private payer diagnostic'));
    const payer = jest.spyOn(memberModel, 'findById').mockReturnValueOnce(query);
    const history = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid');
    try {
      const result = await pay();
      expect(result.status).toBe(500);
      expect(result.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      const record = await db.collection('charges').findOne({ _id: new mongo.ObjectId(chargeId) });
      expect(record).toMatchObject({ status: 'paid', paidAt: expect.any(Date) });
      const beforeRetry = await snapshot();
      expect((await pay()).status).toBe(200);
      expect(await snapshot()).toEqual(beforeRetry);
      expect(payer).toHaveBeenCalledTimes(1);
      expect(history).not.toHaveBeenCalled();
      expect(await db.collection('history').countDocuments({ action: 'charge_paid', entityId: chargeId })).toBe(0);
    } finally { payer.mockRestore(); history.mockRestore(); }
  });

  it.each([false, true])('never repeats history after a history failure (persisted=%s)', async persisted => {
    const original = ChargeHistoryService.prototype.recordPaid;
    const history = jest.spyOn(ChargeHistoryService.prototype, 'recordPaid').mockImplementationOnce(async function (this: ChargeHistoryService, ...args) {
      if (persisted) await original.apply(this, args);
      throw new Error('Synthetic private history diagnostic');
    });
    try {
      const result = await pay();
      expect(result.status).toBe(500);
      expect(result.data).toEqual({ statusCode: 500, message: 'Internal server error' });
      const record = await db.collection('charges').findOne({ _id: new mongo.ObjectId(chargeId) });
      expect(record).toMatchObject({ status: 'paid', paidAt: expect.any(Date) });
      const beforeRetries = await snapshot();
      const retries = await Promise.all(Array.from({ length: 10 }, () => pay()));
      for (const response of retries) {
        expect(response.status).toBe(200);
        expect(response.data.paidAt).toBe(record?.paidAt.toISOString());
        expect(response.data.updatedAt).toBe(record?.updatedAt.toISOString());
      }
      expect(await snapshot()).toEqual(beforeRetries);
      expect(history).toHaveBeenCalledTimes(1);
      expect(await db.collection('history').countDocuments({ action: 'charge_paid', entityId: chargeId })).toBe(persisted ? 1 : 0);
    } finally { history.mockRestore(); }
  });
});
