import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

const PHONE_PATTERN = /^0\d{1,2}-?\d{7}$/;

export class CreateGuestDto {
  @ApiProperty({
    example: 'אברהם ישראלי',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must contain non-whitespace characters' })
  @MaxLength(100)
  fullName!: string;

  @ApiProperty({
    example: '050-1234567',
    maxLength: 20,
  })
  @IsString()
  @Matches(PHONE_PATTERN, {
    message: 'phone must be a valid Israeli phone number',
  })
  @MaxLength(20)
  phone!: string;

  @ApiProperty({
    example: 'אורח של משה כהן',
    maxLength: 300,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, { message: '$property must contain non-whitespace characters' })
  @MaxLength(300)
  note!: string;
}
