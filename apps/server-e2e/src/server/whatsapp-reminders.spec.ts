import { randomUUID } from 'node:crypto';
import { mongo } from 'mongoose';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { FakeWhatsAppProvider } from '../../../server/src/app/modules/whatsapp/fake-whatsapp.provider';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { WhatsAppRemindersService } from '../../../server/src/app/modules/charges/services/whatsapp-reminders.service';

function deferred() {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ready, release };
}

describe('local WhatsApp reminders via HTTP', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let memberId: string;
  let provider: jest.SpiedFunction<FakeWhatsAppProvider['send']>;
  const settingsUrl = (id = memberId) => `/api/members/${id}/whatsapp-settings`;
  const reminderUrl = (id: string) => `/api/charges/${id}/whatsapp-reminder`;
  const createMember = async (phone = '0505550100') =>
    (
      await fixture.api.post('/api/members', {
        firstName: 'Synthetic',
        lastName: 'Member',
        phone,
      })
    ).data._id as string;
  const createCharge = async (amount = 125.5, member = memberId) =>
    (
      await fixture.api.post('/api/charges', {
        payerType: 'member',
        memberId: member,
        amount,
        description: 'Admin-only description',
      })
    ).data._id as string;
  const consent = (action: 'record' | 'revoke' = 'record') =>
    fixture.api.patch(settingsUrl(), {
      action,
      phone: '0505550100',
      ...(action === 'record'
        ? {
            evidence: 'Synthetic permission',
            givenAt: '2025-01-01T10:00:00.000Z',
          }
        : {}),
    });
  const preview = async (id: string) =>
    (await fixture.api.get(reminderUrl(id))).data;
  const send = (id: string, version: string, requestId = randomUUID()) =>
    fixture.api.post(
      reminderUrl(id),
      { requestId, version },
      { validateStatus: () => true },
    );
  const pay = (id: string) => fixture.api.patch(`/api/charges/${id}/pay`);
  const attempts = (id: string) =>
    db
      .collection('whatsapp_reminder_attempts')
      .find({ chargeId: id })
      .toArray();

  beforeAll(async () => {
    fixture = await startTestApp(() => {
      process.env.WHATSAPP_REMINDER_MODE = 'fake';
    });
    client = new mongo.MongoClient(
      `mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`,
    );
    await client.connect();
    db = client.db(fixture.dbName);
  });

  beforeEach(async () => {
    await Promise.all(
      ['charges', 'members', 'history', 'whatsapp_reminder_attempts'].map(
        (name) => db.collection(name).deleteMany({}),
      ),
    );
    memberId = await createMember();
    provider = jest.spyOn(FakeWhatsAppProvider.prototype, 'send');
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    try {
      await client?.close();
    } finally {
      await fixture?.stop();
    }
  });

  it('checks feature gating, admin/CSRF, consent, phone validity and the same-member Jerusalem date rule', async () => {
    const id = await createCharge();
    const noToken = await fixture.anonymous.post(
      reminderUrl(id),
      {},
      { validateStatus: () => true },
    );
    expect(noToken.status).toBe(401);
    const noCsrf = await fixture.anonymous.post(
      reminderUrl(id),
      {},
      {
        headers: { ...fixture.loginHeaders, Cookie: fixture.cookie },
        validateStatus: () => true,
      },
    );
    expect(noCsrf.status).toBe(403);
    const blocked = () =>
      fixture.api.get(reminderUrl(id), { validateStatus: () => true });
    expect((await blocked()).data.reminderReason).toBe('consent_missing');
    await db
      .collection('members')
      .updateOne(
        { _id: new mongo.ObjectId(memberId) },
        { $unset: { phone: '' } },
      );
    expect((await blocked()).data.reminderReason).toBe('phone_missing');
    await db
      .collection('members')
      .updateOne(
        { _id: new mongo.ObjectId(memberId) },
        { $set: { phone: 'invalid' } },
      );
    expect((await blocked()).data.reminderReason).toBe('phone_invalid');

    await fixture.api.patch(settingsUrl(), {
      action: 'phone',
      phone: '050-5550100',
    });
    await consent();
    expect(
      (
        await fixture.api.patch(settingsUrl(), {
          action: 'phone',
          phone: '+972 50 555 0100',
        })
      ).data.consent,
    ).toBe('active');
    await fixture.api.patch(settingsUrl(), {
      action: 'phone',
      phone: '052-5550101',
    });
    expect((await blocked()).data.reminderReason).toBe('consent_missing');
    await fixture.api.patch(settingsUrl(), {
      action: 'phone',
      phone: '0505550100',
    });
    await consent();
    await consent('revoke');
    expect((await blocked()).data.reminderReason).toBe('consent_revoked');
    await consent();

    const peer = await createCharge();
    const otherMember = await createCharge(
      125.5,
      await createMember('0525550101'),
    );
    const otherDate = await createCharge();
    await db.collection('charges').bulkWrite(
      [
        [id, '2026-12-02T22:30:00Z'],
        [peer, '2026-12-03T12:00:00Z'],
        [otherMember, '2026-12-03T13:00:00Z'],
        [otherDate, '2026-12-02T21:30:00Z'],
      ].map(([key, date]) => ({
        updateOne: {
          filter: { _id: new mongo.ObjectId(key) },
          update: { $set: { createdAt: new Date(date) } },
        },
      })),
    );
    expect((await blocked()).data.reminderReason).toBe('ambiguous_charge');
    await pay(peer);
    const shown = await preview(id);
    expect(shown).toMatchObject({
      amount: '₪125.50',
      date: '3.12.2026',
      maskedPhone: '••••0100',
    });
    expect(shown.message).not.toContain(shown.description);
    const result = await send(id, shown.version);
    expect(result.data).toMatchObject({ state: 'accepted', simulated: true });
    expect(provider).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: shown.amount,
        date: shown.date,
        message: shown.message,
        to: '+972505550100',
      }),
    );
    expect(provider.mock.calls[0][0]).not.toHaveProperty('description');

    process.env.WHATSAPP_REMINDER_MODE = '';
    try {
      expect((await blocked()).status).toBe(404);
      expect(
        (await fixture.api.get('/api/charges')).data.every(
          (row: Record<string, unknown>) => !('whatsappReminder' in row),
        ),
      ).toBe(true);
    } finally {
      process.env.WHATSAPP_REMINDER_MODE = 'fake';
    }
  });

  it('reserves once across concurrent requests and replays the original acceptance', async () => {
    await consent();
    const id = await createCharge();
    const { version } = await preview(id);
    const entered = deferred();
    const dispatch = deferred();
    const request = randomUUID();
    provider.mockImplementationOnce(async () => {
      entered.release();
      await dispatch.ready;
      return { state: 'accepted', providerId: 'fake-concurrent' };
    });
    const first = send(id, version, request);
    try {
      await Promise.race([
        entered.ready,
        first.then((response) => {
          throw new Error(JSON.stringify(response.data));
        }),
      ]);
      expect((await send(id, version, request)).data.state).toBe('in_progress');
      const concurrent = await Promise.all(
        Array.from({ length: 5 }, () => send(id, version)),
      );
      expect(concurrent.every(({ status }) => status === 409)).toBe(true);
    } finally {
      dispatch.release();
    }
    expect((await first).data.state).toBe('accepted');
    expect((await send(id, version, request)).data.state).toBe('accepted');
    expect((await send(id, version)).status).toBe(409);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(await attempts(id)).toHaveLength(1);
  });

  it.each(['pay', 'revoke'] as const)(
    'cancels atomically before dispatch when eligibility changes: %s',
    async (change) => {
      await consent();
      const id = await createCharge();
      const { version } = await preview(id);
      const request = randomUUID();
      const service = fixture.app.get(WhatsAppRemindersService);
      // Hold the second eligibility read until a competing authenticated action commits.
      const check = service as unknown as {
        prepare: (id: string, session?: unknown) => Promise<unknown>;
      };
      const prepare = check.prepare.bind(check);
      const compete = jest
        .spyOn(check, 'prepare')
        .mockImplementation(async (chargeId, session) => {
          if (!session) {
            compete.mockRestore();
            if (change === 'pay') await pay(id);
            else await consent('revoke');
          }
          return prepare(chargeId, session);
        });
      const cancelled = await send(id, version, request);
      expect(cancelled.data).toMatchObject({
        state: 'cancelled_before_send',
        reason: change === 'pay' ? 'paid' : 'consent_revoked',
      });
      expect((await send(id, version, request)).data).toEqual(cancelled.data);
      expect(provider).not.toHaveBeenCalled();
      expect(await attempts(id)).toHaveLength(1);
      expect(
        await db.collection('charges').findOne({ _id: new mongo.ObjectId(id) }),
      ).not.toHaveProperty('whatsappReminder');
      expect(
        await db.collection('history').countDocuments({
          entityId: id,
          action: 'charge_whatsapp_reminder',
          'metadata.state': 'cancelled_before_send',
        }),
      ).toBe(1);
      if (change === 'revoke') {
        await consent();
        expect((await send(id, (await preview(id)).version)).data.state).toBe(
          'accepted',
        );
      } else {
        expect((await send(id, version)).data.reminderReason).toBe('paid');
      }
    },
  );

  it('preserves rejection on replay and permits only a fresh manual retry', async () => {
    await consent();
    const id = await createCharge();
    const { version } = await preview(id);
    const request = randomUUID();
    provider.mockResolvedValueOnce({
      state: 'rejected',
      providerCode: 'simulated_rejection',
    });
    expect((await send(id, version, request)).data.state).toBe('rejected');
    expect((await send(id, version, request)).data.state).toBe('rejected');
    expect((await send(id, version)).data.state).toBe('accepted');
    expect((await send(id, version, request)).data.state).toBe('rejected');
    expect(provider).toHaveBeenCalledTimes(2);
    expect((await attempts(id)).map(({ state }) => state)).toEqual(
      expect.arrayContaining(['rejected', 'accepted']),
    );
  });

  it('blocks after timeout and surfaces a persisted stale attempt without dispatch', async () => {
    await consent();
    const timeoutCharge = await createCharge();
    const { version } = await preview(timeoutCharge);
    const timeoutRequest = randomUUID();
    provider.mockImplementationOnce(() => new Promise(() => undefined));
    expect(
      (await send(timeoutCharge, version, timeoutRequest)).data.state,
    ).toBe('unknown');
    expect((await send(timeoutCharge, version)).status).toBe(409);

    const staleCharge = await createCharge(200);
    const stale = await preview(staleCharge);
    const startedAt = new Date(Date.now() - 60_000);
    const requestId = randomUUID();
    const { insertedId } = await db
      .collection('whatsapp_reminder_attempts')
      .insertOne({
        chargeId: staleCharge,
        requestId,
        startedAt,
        state: 'in_progress',
        actor: 'synthetic-crash',
      });
    await db.collection('charges').updateOne(
      { _id: new mongo.ObjectId(staleCharge) },
      {
        $set: {
          whatsappReminder: {
            currentAttemptId: String(insertedId),
            startedAt,
            state: 'in_progress',
          },
        },
      },
    );
    const rows = (await fixture.api.get('/api/charges')).data;
    expect(
      rows.find((row: { _id: string }) => row._id === staleCharge)
        .whatsappReminder.attempt.state,
    ).toBe('unknown');
    expect((await send(staleCharge, stale.version, requestId)).data.state).toBe(
      'unknown',
    );
    expect((await send(staleCharge, stale.version)).status).toBe(409);
    expect(provider).toHaveBeenCalledTimes(1);
    expect((await attempts(staleCharge))[0].state).toBe('in_progress');
  });
});
