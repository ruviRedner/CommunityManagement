import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ClientSession } from 'mongoose';

import { CreateChargeDto } from './dto/create-charge.dto';
import {
  Charge,
  CHARGE_STATUS,
  ChargeDocument,
  PAYER_TYPE,
} from './schemas/charge.schema';
import { Member, MemberDocument } from '../members/schemas/member.schema';
import { Guest, GuestDocument } from '../guests/schemas/guest.schema';
import { ChargeHistoryService } from './services/charge-history.service';

@Injectable()
export class ChargesService {
  constructor(
    @InjectModel(Charge.name)
    private readonly chargeModel: Model<ChargeDocument>,
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    @InjectModel(Guest.name)
    private readonly guestModel: Model<GuestDocument>,
    private readonly chargeHistoryService: ChargeHistoryService,
  ) {}

  async create(createChargeDto: CreateChargeDto): Promise<ChargeDocument> {
    return this.chargeModel.db.transaction(async (session) => {
      const { payerType, memberId, guestId, amount, description } =
        createChargeDto;

      if (payerType === PAYER_TYPE.member) {
        const member = await this.memberModel.findById(memberId).session(session).exec();

        if (!member) {
          throw new NotFoundException('Member not found');
        }

        const charge = await new this.chargeModel({
          payerType,
          memberId: member._id,
          guestId: null,
          amount,
          description,
        }).save({ session });

        await this.chargeHistoryService.recordCreated(
          charge,
          `${member.firstName} ${member.lastName}`,
          session,
        );

        return charge;
      }

      const guest = await this.guestModel.findByIdAndUpdate(
        guestId,
        { lastUsedAt: new Date() },
        { returnDocument: 'after', session },
      );

      if (!guest) {
        throw new NotFoundException('Guest not found');
      }

      const charge = await new this.chargeModel({
        payerType,
        memberId: null,
        guestId: guest._id,
        amount,
        description,
      }).save({ session });

      await this.chargeHistoryService.recordCreated(charge, guest.fullName, session);

      return charge;
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
  }

  async findAll(): Promise<ChargeDocument[]> {
    return this.chargeModel
      .find()
      .populate('memberId', 'firstName lastName phone')
      .populate('guestId', 'fullName phone note')
      .sort({ createdAt: -1 })
      .exec();
  }

  async markAsPaid(chargeId: string): Promise<ChargeDocument> {
    return this.chargeModel.db.transaction(async (session) => {
      const charge = await this.chargeModel
        .findOneAndUpdate(
          { _id: chargeId, status: CHARGE_STATUS.pending },
          { $set: { status: CHARGE_STATUS.paid, paidAt: new Date() } },
          {
            returnDocument: 'after',
            session,
          },
        )
        .exec();

      if (!charge) {
        const existing = await this.chargeModel.findById(chargeId).session(session).exec();
        if (!existing) throw new NotFoundException('Charge not found');
        if (existing.status !== CHARGE_STATUS.paid) {
          throw new InternalServerErrorException();
        }
        return existing;
      }

      // Only a transition winner records history; aborted attempts leave neither write.
      const payerName = await this.getPayerName(charge, session);

      await this.chargeHistoryService.recordPaid(charge, payerName, session);

      return charge;
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
  }

  private async getPayerName(charge: ChargeDocument, session: ClientSession): Promise<string> {
    if (charge.payerType === PAYER_TYPE.member && charge.memberId) {
      const member = await this.memberModel
        .findById(charge.memberId)
        .session(session)
        .select('firstName lastName')
        .lean()
        .exec();

      return member ? `${member.firstName} ${member.lastName}` : 'חבר קהילה';
    }

    if (charge.guestId) {
      const guest = await this.guestModel
        .findById(charge.guestId)
        .session(session)
        .select('fullName')
        .lean()
        .exec();

      return guest?.fullName ?? 'אורח';
    }

    return 'משלם לא ידוע';
  }
}
