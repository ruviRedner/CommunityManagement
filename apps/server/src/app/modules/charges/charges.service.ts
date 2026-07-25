import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { CreateChargeDto } from './dto/create-charge.dto';
import { Charge, ChargeDocument } from './schemas/charge.schema';
import {
  Member,
  MemberDocument,
} from '../members/schemas/member.schema';

@Injectable()
export class ChargesService {
  constructor(
    @InjectModel(Charge.name)
    private readonly chargeModel: Model<ChargeDocument>,
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
  ) {}

  async create(createChargeDto: CreateChargeDto): Promise<ChargeDocument> {
    const memberExists = await this.memberModel.exists({
      _id: createChargeDto.memberId,
    });

    if (!memberExists) {
      throw new NotFoundException('Member not found');
    }

    const charge = new this.chargeModel({
      ...createChargeDto,
      memberId: new Types.ObjectId(createChargeDto.memberId),
    });

    return charge.save();
  }

  async findAll() {
  return this.chargeModel
    .find()
    .populate('memberId', 'firstName lastName phone')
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