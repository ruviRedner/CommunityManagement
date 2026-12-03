import { MemberReminderSettingsService } from './member-reminder-settings.service';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { Member, MemberSchema } from './schemas/member.schema';
import { HistoryModule } from '../history/history.module';
@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Member.name,
        schema: MemberSchema,
      },
    ]),
    HistoryModule,
  ],
  controllers: [MembersController],
  providers: [MembersService, MemberReminderSettingsService],
})
export class MembersModule {}
