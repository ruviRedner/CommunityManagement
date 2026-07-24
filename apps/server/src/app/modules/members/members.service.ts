import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { CreateMemberDto } from './dto/create-member.dto';
import { Member, MemberDocument } from './schemas/member.schema';

@Injectable()
export class MembersService {
  constructor(
    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
  ) {}

  async create(createMemberDto: CreateMemberDto): Promise<MemberDocument> {
    const member = new this.memberModel(createMemberDto);

    return member.save();
  }

   async findAll(): Promise<MemberDocument[]> {
    return this.memberModel
      .find()
      .sort({ createdAt: -1 })
      .exec();
  }
}