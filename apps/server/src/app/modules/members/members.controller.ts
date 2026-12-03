import { ParseMongoIdPipe } from '../../common/pipes/parse-mongo-id.pipe';
import { UpdateReminderMemberDto } from './dto/update-reminder-member.dto';
import { MemberReminderSettingsService } from './member-reminder-settings.service';
import { Body, Controller, Post, Get, Param, Patch } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateMemberDto } from './dto/create-member.dto';
import { MembersService } from './members.service';
import { Member } from './schemas/member.schema';

@ApiTags('Members')
@Controller('members')
export class MembersController {
  constructor(
    private readonly membersService: MembersService,
    private readonly reminders: MemberReminderSettingsService,
  ) {}

  @Get(':id/whatsapp-settings')
  reminderSettings(@Param('id', ParseMongoIdPipe) id: string) {
    return this.reminders.read(id);
  }

  @Patch(':id/whatsapp-settings')
  updateReminderSettings(@Param('id', ParseMongoIdPipe) id: string, @Body() input: UpdateReminderMemberDto) {
    return this.reminders.update(id, input);
  }

  @Post()
  @ApiOperation({
    summary: 'Create a new community member',
  })
  @ApiCreatedResponse({
    description: 'The member was created successfully',
    type: Member,
  })
  create(@Body() createMemberDto: CreateMemberDto) {
    return this.membersService.create(createMemberDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all community members',
  })
  findAll() {
    return this.membersService.findAll();
  }
}
