import { IsMoney } from '../../../common/validation/is-money.decorator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { PAYER_TYPE, PayerType } from '../schemas/charge.schema';

export class CreateChargeDto {
  @ApiProperty({
    enum: Object.values(PAYER_TYPE),
    example: PAYER_TYPE.member,
  })
  @IsIn(Object.values(PAYER_TYPE))
  payerType!: PayerType;

  @ApiPropertyOptional({
    example: '669c102b1f5b8d5f3b4d0f21',
  })
  @ValidateIf((dto: CreateChargeDto) => dto.payerType === PAYER_TYPE.member)
  @IsMongoId()
  memberId?: string;

  @ApiPropertyOptional({
    example: '669c102b1f5b8d5f3b4d0f22',
  })
  @ValidateIf((dto: CreateChargeDto) => dto.payerType === PAYER_TYPE.guest)
  @IsMongoId()
  guestId?: string;

  @ApiProperty({
    example: 180,
    minimum: 1,
  })
  @IsMoney()
  @IsNumber()
  @Min(1)
  amount!: number;

  @ApiProperty({
    example: 'עלייה לתורה',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must contain non-whitespace characters' })
  @MaxLength(200)
  description!: string;
}
