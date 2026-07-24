import { ApiProperty } from '@nestjs/swagger';
import {
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateChargeDto {
  @ApiProperty({
    example: '669c102b1f5b8d5f3b4d0f21',
  })
  @IsMongoId()
  memberId!: string;

  @ApiProperty({
    example: 180,
    minimum: 1,
  })
  @IsNumber()
  @Min(1)
  amount!: number;

  @ApiProperty({
    example: 'עלייה לתורה',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  description!: string;
}