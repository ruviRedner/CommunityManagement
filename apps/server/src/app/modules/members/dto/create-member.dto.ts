import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const PHONE_PATTERN = /^0\d{1,2}-?\d{7}$/;

export class CreateMemberDto {
  @ApiProperty({
    example: 'משה',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must contain non-whitespace characters' })
  @MaxLength(50)
  firstName!: string;

  @ApiProperty({
    example: 'כהן',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must contain non-whitespace characters' })
  @MaxLength(50)
  lastName!: string;

  @ApiProperty({
    example: '050-1234567',
  })
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone must be a valid Israeli phone number',
  })
  phone!: string;

  @ApiPropertyOptional({
    example: 'הערה כללית',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
