import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { CreateGuestDto } from './dto/create-guest.dto';
import { Guest, GuestDocument } from './schemas/guest.schema';

const RECENT_GUESTS_LIMIT = 20;

@Injectable()
export class GuestsService {
  constructor(
    @InjectModel(Guest.name)
    private readonly guestModel: Model<GuestDocument>,
  ) {}

  async create(createGuestDto: CreateGuestDto): Promise<GuestDocument> {
    const guest = new this.guestModel(createGuestDto);

    return guest.save();
  }

  async findRecent(): Promise<GuestDocument[]> {
    return this.guestModel
      .find()
      .sort({ lastUsedAt: -1 })
      .limit(RECENT_GUESTS_LIMIT)
      .exec();
  }
}