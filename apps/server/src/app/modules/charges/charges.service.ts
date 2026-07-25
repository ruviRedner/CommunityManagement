import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { CreateChargeDto } from './dto/create-charge.dto';
import { Charge, ChargeDocument, PAYER_TYPE } from './schemas/charge.schema';
import {
  Member,
  MemberDocument,
} from '../members/schemas/member.schema';
import { Guest, GuestDocument } from '../guests/schemas/guest.schema';

@Injectable()
export class ChargesService {
  constructor(
    @InjectModel(Charge.name)
    private readonly chargeModel: Model<ChargeDocument>,
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,

    @InjectModel(Guest.name)
  private readonly guestModel: Model<GuestDocument>,
  ) {}

 async create(createChargeDto: CreateChargeDto): Promise<ChargeDocument> {
  const {
    payerType,
    memberId,
    guestId,
    amount,
    description,
  } = createChargeDto;

  if (payerType === PAYER_TYPE.member) {
    const memberExists = await this.memberModel.exists({
      _id: memberId,
    });

    if (!memberExists) {
      throw new NotFoundException('Member not found');
    }

    const charge = new this.chargeModel({
      payerType,
      memberId: new Types.ObjectId(memberId),
      guestId: null,
      amount,
      description,
    });

    return charge.save();
  }

  const guest = await this.guestModel.findByIdAndUpdate(
    guestId,
    {
      lastUsedAt: new Date(),
    },
    {
      returnDocument: 'after',
    },
  );

  if (!guest) {
    throw new NotFoundException('Guest not found');
  }

  const charge = new this.chargeModel({
    payerType,
    memberId: null,
    guestId: new Types.ObjectId(guestId),
    amount,
    description,
  });

  return charge.save();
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
  const charge = await this.chargeModel
    .findByIdAndUpdate(
      chargeId,
      {
        status: 'paid',
        paidAt: new Date(),
      },
      {
        returnDocument: 'after',
      },
    )
    .exec();

  if (!charge) {
    throw new NotFoundException('Charge not found');
  }

  return charge;
}

}