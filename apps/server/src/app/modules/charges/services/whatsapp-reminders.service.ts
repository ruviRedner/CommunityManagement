import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import {
  formatAmount,
  formatReminderDate,
  isMoneyAmount,
  type ReminderAttemptResult,
  type ReminderAvailability,
  type ReminderBlockReason,
  type ReminderPreview,
} from '@community-management/shared-types';
import { createHash } from 'node:crypto';
import { type ClientSession, Model, Types } from 'mongoose';
import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../../history/constants/history.constants';
import { HistoryService } from '../../history/history.service';
import { reminderMemberSettings } from '../../members/member-reminder-settings.service';
import { Member, MemberDocument } from '../../members/schemas/member.schema';
import {
  FakeWhatsAppProvider,
  type ReminderPayload,
} from '../../whatsapp/fake-whatsapp.provider';
import {
  FAKE_REMINDER_SENDER,
  fakeWhatsAppEnabled,
  normalizeReminderPhone,
  requireFakeWhatsApp,
} from '../../whatsapp/whatsapp.config';
import type { SendWhatsAppReminderDto } from '../dto/send-whatsapp-reminder.dto';
import {
  Charge,
  ChargeDocument,
  CHARGE_STATUS,
  PAYER_TYPE,
} from '../schemas/charge.schema';
import {
  WhatsAppReminderAttempt,
  ReminderAttemptDocument,
} from '../schemas/whatsapp-reminder-attempt.schema';

const PROVIDER_TIMEOUT_MS = 5_000;
const STALE_AFTER_MS = 30_000;
const transactionOptions = {
  readPreference: 'primary',
  writeConcern: { w: 'majority' },
} as const;

export class ReminderConflict extends ConflictException {
  constructor(readonly reason: ReminderBlockReason) {
    super();
  }
}

function attemptResult(
  attempt: Pick<WhatsAppReminderAttempt, 'state' | 'startedAt' | 'reason'>,
): ReminderAttemptResult {
  return {
    simulated: true,
    state:
      attempt.state === 'in_progress' &&
      Date.now() - attempt.startedAt.getTime() >= STALE_AFTER_MS
        ? 'unknown'
        : attempt.state,
    ...(attempt.reason && { reason: attempt.reason }),
  };
}

function chargeKey(charge: Charge): string | undefined {
  if (
    !charge.memberId ||
    !isMoneyAmount(charge.amount) ||
    !charge.createdAt ||
    !Number.isFinite(new Date(charge.createdAt).getTime())
  )
    return undefined;
  return `${charge.memberId}:${charge.amount}:${formatReminderDate(charge.createdAt)}`;
}

function blockedReason(
  charge: Charge,
  member: Member | undefined,
  count: number,
): ReminderBlockReason | undefined {
  if (charge.status !== CHARGE_STATUS.pending) return 'paid';
  if (charge.payerType !== PAYER_TYPE.member || !member)
    return 'member_unavailable';
  if (typeof member.phone !== 'string' || !member.phone.trim())
    return 'phone_missing';
  if (!normalizeReminderPhone(member.phone)) return 'phone_invalid';
  const { consent } = reminderMemberSettings(member);
  if (consent !== 'active')
    return consent === 'revoked' ? 'consent_revoked' : 'consent_missing';
  if (!chargeKey(charge)) return 'charge_invalid';
  if (count > 1) return 'ambiguous_charge';
  return undefined;
}

@Injectable()
export class WhatsAppRemindersService {
  constructor(
    @InjectModel(Charge.name) private readonly charges: Model<ChargeDocument>,
    @InjectModel(Member.name) private readonly members: Model<MemberDocument>,
    @InjectModel(WhatsAppReminderAttempt.name)
    private readonly attempts: Model<ReminderAttemptDocument>,
    private readonly config: ConfigService,
    private readonly provider: FakeWhatsAppProvider,
    private readonly history: HistoryService,
  ) {}

  async availability(): Promise<Map<string, ReminderAvailability>> {
    const results = new Map<string, ReminderAvailability>();
    if (!fakeWhatsAppEnabled(this.config)) return results;

    const charges = await this.charges
      .find({ status: 'pending', payerType: 'member' })
      .select('+whatsappReminder')
      .lean()
      .exec();
    const memberIds = charges.flatMap(({ memberId }) =>
      memberId ? [memberId] : [],
    );
    const members = await this.members
      .find({ _id: { $in: memberIds } })
      .select('phone +whatsappConsent')
      .lean()
      .exec();
    const byId = new Map(members.map((member) => [String(member._id), member]));
    const counts = new Map<string, number>();
    for (const charge of charges) {
      const key = chargeKey(charge);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    for (const charge of charges) {
      const reminder = charge.whatsappReminder;
      results.set(String(charge._id), {
        reason: blockedReason(
          charge,
          byId.get(String(charge.memberId)),
          counts.get(chargeKey(charge) ?? '') ?? 0,
        ),
        attempt: reminder && attemptResult(reminder),
      });
    }
    return results;
  }

  private async prepare(
    id: string,
    session?: ClientSession,
  ): Promise<{ preview: ReminderPreview; payload: ReminderPayload }> {
    const charge = await this.charges
      .findById(id)
      .session(session ?? null)
      .lean()
      .exec();
    if (!charge) throw new NotFoundException('Charge not found');
    if (charge.status !== 'pending') throw new ReminderConflict('paid');
    if (charge.payerType !== 'member' || !charge.memberId)
      throw new ReminderConflict('member_unavailable');

    if (!chargeKey(charge) || !charge.createdAt)
      throw new ReminderConflict('charge_invalid');
    const peers = await this.charges
      .find({
        _id: { $ne: charge._id },
        payerType: 'member',
        status: 'pending',
        memberId: charge.memberId,
        amount: charge.amount,
      })
      .select('createdAt')
      .session(session ?? null)
      .lean()
      .exec();
    const date = formatReminderDate(charge.createdAt);
    if (
      peers.some(
        (peer) =>
          peer.createdAt &&
          Number.isFinite(new Date(peer.createdAt).getTime()) &&
          formatReminderDate(peer.createdAt) === date,
      )
    )
      throw new ReminderConflict('ambiguous_charge');

    const member = await this.members
      .findById(charge.memberId)
      .select('+whatsappConsent +whatsappRevision')
      .session(session ?? null)
      .lean()
      .exec();
    const reason = blockedReason(charge, member ?? undefined, 0);
    if (reason || !member)
      throw new ReminderConflict(reason ?? 'member_unavailable');

    const to = normalizeReminderPhone(member.phone);
    if (!to) throw new ReminderConflict('phone_invalid');
    const recipient = `${member.firstName} ${member.lastName}`;
    const amount = formatAmount(charge.amount);
    const community = FAKE_REMINDER_SENDER;
    const message = `שלום, זו תזכורת מ־${community} לגבי חיוב בסך ${amount} שנרשם בתאריך ${date} ומופיע כפתוח. לבירור או להפסקת התזכורות אפשר להשיב להודעה זו.`;
    const version = createHash('sha256')
      .update(
        JSON.stringify([
          id,
          String(member._id),
          to,
          recipient,
          charge.description,
          message,
          member.whatsappRevision,
        ]),
      )
      .digest('hex');

    return {
      preview: {
        version,
        recipient,
        maskedPhone: `••••${to.slice(-4)}`,
        description: charge.description,
        amount,
        date,
        message,
        simulated: true,
      },
      payload: { to, community, amount, date, message },
    };
  }

  async preview(id: string): Promise<ReminderPreview> {
    requireFakeWhatsApp(this.config);
    return (await this.prepare(id)).preview;
  }

  async send(
    id: string,
    input: SendWhatsAppReminderDto,
  ): Promise<ReminderAttemptResult> {
    requireFakeWhatsApp(this.config);
    const reservation = await this.charges.db.transaction(async (session) => {
      const replay = await this.attempts
        .findOne({ chargeId: id, requestId: input.requestId })
        .session(session)
        .exec();
      if (replay) return { replay };
      const { preview } = await this.prepare(id, session);
      if (preview.version !== input.version)
        throw new ReminderConflict('preview_changed');

      const attemptId = new Types.ObjectId();
      const startedAt = new Date();
      const reserved = await this.charges
        .findOneAndUpdate(
          {
            _id: id,
            status: 'pending',
            payerType: 'member',
            'whatsappReminder.state': { $in: [null, 'rejected'] },
          },
          {
            $set: {
              whatsappReminder: {
                currentAttemptId: String(attemptId),
                state: 'in_progress',
                startedAt,
              },
            },
          },
          { session, returnDocument: 'after' },
        )
        .exec();

      if (!reserved) throw new ReminderConflict('attempt_blocked');
      const [attempt] = await this.attempts.create(
        [
          {
            _id: attemptId,
            chargeId: id,
            requestId: input.requestId,
            startedAt,
            actor: this.config.get('ADMIN_USERNAME'),
            state: 'in_progress',
          },
        ],
        { session },
      );
      return { attempt };
    }, transactionOptions);

    if (reservation.replay) return attemptResult(reservation.replay);
    const attempt = reservation.attempt;

    let payload: ReminderPayload;
    try {
      const current = await this.prepare(id);
      if (current.preview.version !== input.version)
        throw new ReminderConflict('preview_changed');
      const stillPending = await this.charges
        .exists({ _id: id, status: 'pending', payerType: 'member' })
        .exec();
      if (!stillPending) throw new ReminderConflict('paid');
      payload = current.payload;
    } catch (error) {
      const reason =
        error instanceof ReminderConflict
          ? error.reason
          : 'verification_unavailable';
      return this.finish(attempt, { state: 'cancelled_before_send', reason });
    }

    return this.finish(attempt, await this.dispatch(payload));
  }

  private async dispatch(
    payload: ReminderPayload,
  ): Promise<
    Pick<WhatsAppReminderAttempt, 'state' | 'providerId' | 'providerCode'>
  > {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Provider deadline elapsed')),
          PROVIDER_TIMEOUT_MS,
        );
      });
      return await Promise.race([this.provider.send(payload), timeout]);
    } catch {
      return { state: 'unknown' };
    } finally {
      clearTimeout(timer);
    }
  }

  private async finish(
    attempt: ReminderAttemptDocument,
    outcome: Pick<
      WhatsAppReminderAttempt,
      'state' | 'providerId' | 'providerCode' | 'reason'
    >,
  ): Promise<ReminderAttemptResult> {
    return this.charges.db.transaction(async (session) => {
      const filter = {
        _id: attempt.chargeId,
        'whatsappReminder.currentAttemptId': String(attempt._id),
        'whatsappReminder.state': 'in_progress' as const,
      };
      const update =
        outcome.state === 'cancelled_before_send'
          ? { $unset: { whatsappReminder: '' } }
          : { $set: { 'whatsappReminder.state': outcome.state } };
      const summary = await this.charges
        .updateOne(filter, update, { session })
        .exec();
      if (summary.matchedCount !== 1)
        throw new Error('Reminder reservation missing');
      const finished = await this.attempts
        .findOneAndUpdate(
          { _id: attempt._id, state: 'in_progress' },
          { $set: { ...outcome, finishedAt: new Date() } },
          { session, returnDocument: 'after' },
        )
        .exec();
      if (!finished) throw new Error('Reminder attempt missing');
      await this.history.create(
        {
          action: HISTORY_ACTION.chargeWhatsappReminder,
          entityType: HISTORY_ENTITY_TYPE.charge,
          entityId: attempt.chargeId,
          title: 'תזכורת ווטסאפ · סימולציה',
          description: {
            accepted: 'הספק המדומה קיבל את התזכורת לעיבוד',
            rejected: 'הספק המדומה דחה את התזכורת',
            unknown: 'תוצאת הפנייה לספק המדומה אינה ידועה',
            cancelled_before_send: 'התזכורת בוטלה לפני הפנייה לספק המדומה',
            in_progress: 'התזכורת בעיבוד',
          }[outcome.state],
          metadata: {
            actor: attempt.actor,
            attemptId: String(attempt._id),
            simulated: true,
            state: outcome.state,
            reason: outcome.reason,
            providerId: outcome.providerId,
            providerCode: outcome.providerCode,
          },
        },
        session,
      );
      return attemptResult(finished);
    }, transactionOptions);
  }
}
