import { IsUUID, Matches } from 'class-validator';

export class SendWhatsAppReminderDto {
  @IsUUID('4')
  requestId!: string;

  @Matches(/^[a-f0-9]{64}$/)
  version!: string;
}
