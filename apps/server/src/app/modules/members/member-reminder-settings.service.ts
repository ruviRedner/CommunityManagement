import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { ReminderMemberSettings } from '@community-management/shared-types';
import { randomUUID } from 'node:crypto';
import { Model } from 'mongoose';
import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../history/constants/history.constants';
import { HistoryService } from '../history/history.service';
import {
  FAKE_REMINDER_SENDER,
  normalizeReminderPhone,
  REMINDER_CONSENT_VERSION,
  requireFakeWhatsApp,
} from '../whatsapp/whatsapp.config';
import type { UpdateReminderMemberDto } from './dto/update-reminder-member.dto';
import { Member, MemberDocument } from './schemas/member.schema';

export function reminderMemberSettings(member: Member): ReminderMemberSettings {
  const consent = member.whatsappConsent;
  const matches =
    consent &&
    consent.phone === normalizeReminderPhone(member.phone) &&
    consent.sender === FAKE_REMINDER_SENDER &&
    consent.version === REMINDER_CONSENT_VERSION;
  return {
    phone: typeof member.phone === 'string' ? member.phone : '',
    consent: matches ? (consent.revokedAt ? 'revoked' : 'active') : 'missing',
  };
}

@Injectable()
export class MemberReminderSettingsService {
  constructor(
    @InjectModel(Member.name) private readonly members: Model<MemberDocument>,
    private readonly config: ConfigService,
    private readonly history: HistoryService,
  ) {}

  async read(id: string): Promise<ReminderMemberSettings> {
    requireFakeWhatsApp(this.config);
    const member = await this.members
      .findById(id)
      .select('+whatsappConsent')
      .exec();
    if (!member) throw new NotFoundException('Member not found');
    return reminderMemberSettings(member);
  }

  async update(
    id: string,
    input: UpdateReminderMemberDto,
  ): Promise<ReminderMemberSettings> {
    requireFakeWhatsApp(this.config);
    return this.members.db.transaction(
      async (session) => {
        const member = await this.members
          .findById(id)
          .select('+whatsappConsent +whatsappRevision')
          .session(session)
          .exec();
        if (!member) throw new NotFoundException('Member not found');

        const existingPhone = normalizeReminderPhone(member.phone);
        const suppliedPhone = normalizeReminderPhone(input.phone);
        let event: string;

        if (input.action === 'phone') {
          if (!suppliedPhone) throw new BadRequestException();
          member.phone = suppliedPhone;
          if (existingPhone !== suppliedPhone) {
            member.whatsappConsent = undefined;
            member.whatsappRevision = randomUUID();
          }
          event = 'עודכן מספר טלפון לתזכורות ווטסאפ';
        } else if (input.action === 'record') {
          const givenAt = new Date(input.givenAt ?? '');
          if (
            !input.evidence?.trim() ||
            !Number.isFinite(givenAt.getTime()) ||
            givenAt > new Date()
          ) {
            throw new BadRequestException();
          }
          if (!existingPhone || suppliedPhone !== existingPhone)
            throw new ConflictException();
          member.whatsappConsent = {
            phone: existingPhone,
            sender: FAKE_REMINDER_SENDER,
            version: REMINDER_CONSENT_VERSION,
            evidence: input.evidence.trim(),
            givenAt,
            recordedAt: new Date(),
          };
          member.whatsappRevision = randomUUID();
          event = 'תועדה הסכמה לתזכורות ווטסאפ בסימולציה';
        } else {
          if (!existingPhone || suppliedPhone !== existingPhone)
            throw new ConflictException();
          const consent = member.whatsappConsent;
          if (!consent || consent.revokedAt)
            return reminderMemberSettings(member);
          consent.revokedAt = new Date();
          member.whatsappRevision = randomUUID();
          event = 'בוטלה הסכמה לתזכורות ווטסאפ בסימולציה';
        }

        await member.save({ session });
        await this.history.create(
          {
            action: HISTORY_ACTION.memberWhatsappSettings,
            title: event,
            description: event,
            entityType: HISTORY_ENTITY_TYPE.member,
            entityId: id,
            metadata: {
              actor: this.config.get('ADMIN_USERNAME'),
              operation: input.action,
            },
          },
          session,
        );
        return reminderMemberSettings(member);
      },
      { readPreference: 'primary', writeConcern: { w: 'majority' } },
    );
  }
}
