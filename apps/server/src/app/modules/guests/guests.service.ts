import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../history/constants/history.constants';
import { HistoryService } from '../history/history.service';
import { CreateGuestDto } from './dto/create-guest.dto';
import { Guest, GuestDocument } from './schemas/guest.schema';

const RECENT_GUESTS_LIMIT = 20;

@Injectable()
export class GuestsService {
  constructor(
    @InjectModel(Guest.name)
    private readonly guestModel: Model<GuestDocument>,
    private readonly historyService: HistoryService,
  ) {}

  async create(createGuestDto: CreateGuestDto): Promise<GuestDocument> {
    const guest = new this.guestModel(createGuestDto);
    const savedGuest = await guest.save();

    await this.historyService.create({
      action: HISTORY_ACTION.guestCreated,
      title: 'נוסף אורח חדש',
      description: `${savedGuest.fullName} נוסף לרשימת האורחים`,
      entityType: HISTORY_ENTITY_TYPE.guest,
      entityId: String(savedGuest._id),
      metadata: {
        phone: savedGuest.phone,
        note: savedGuest.note,
      },
    });

    return savedGuest;
  }

  async findRecent(): Promise<GuestDocument[]> {
    return this.guestModel
      .find()
      .sort({ lastUsedAt: -1 })
      .limit(RECENT_GUESTS_LIMIT)
      .exec();
  }
}
