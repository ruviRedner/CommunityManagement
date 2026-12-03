import { ConfigService } from '@nestjs/config';
import { fakeWhatsAppEnabled } from '../whatsapp/whatsapp.config';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { CreateMemberDto } from './dto/create-member.dto';
import { Member, MemberDocument } from './schemas/member.schema';
import { HistoryService } from '../history/history.service';
import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../history/constants/history.constants';

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
    private readonly historyService: HistoryService,
    private readonly config: ConfigService,
  ) {}

  async create(createMemberDto: CreateMemberDto): Promise<MemberDocument> {
    const member = new this.memberModel(createMemberDto);
    const savedMember = await member.save();

    await this.historyService.create({
      action: HISTORY_ACTION.memberCreated,
      title: 'נוסף חבר חדש',
      description: `${savedMember.firstName} ${savedMember.lastName} נוסף לרשימת חברי הקהילה`,
      entityType: HISTORY_ENTITY_TYPE.member,
      entityId: String(savedMember._id),
      metadata: {
        phone: savedMember.phone,
      },
    });

    return savedMember;
  }

  async findAll() {
    const members = await this.memberModel.find().sort({ createdAt: -1 }).exec();
    return fakeWhatsAppEnabled(this.config)
      ? members.map((member) => ({ ...member.toObject(), whatsappSimulationEnabled: true }))
      : members;
  }
}
