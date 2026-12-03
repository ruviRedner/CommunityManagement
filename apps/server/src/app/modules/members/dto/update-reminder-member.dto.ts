import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateReminderMemberDto {
  @IsIn(['phone', 'record', 'revoke'])
  action!: 'phone' | 'record' | 'revoke';

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidence?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  givenAt?: string;
}
