import { IsMoney } from '../../../common/validation/is-money.decorator';
import { ApiProperty } from '@nestjs/swagger';
import {
  isDateString,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  IsNotEmpty,
  IsNumber,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

// Match the existing ISO syntax and Date conversion, but check the written
// calendar date independently of timezone conversion and Date's normalization.
@ValidatorConstraint({ name: 'persistableIsoDate', async: false })
class PersistableIsoDate implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (
      typeof value !== 'string' ||
      !isDateString(value) ||
      !Number.isFinite(new Date(value).getTime())
    )
      return false;
    const calendar = /^(?:[+-])?(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value);
    if (!calendar) return true;
    const [, yearText, monthText, dayText] = calendar;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
  }

  defaultMessage(): string {
    return 'expenseDate must be a valid ISO 8601 date string';
  }
}

export class CreateExpenseDto {
  @ApiProperty({
    example: 'קידוש שבת',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: '$property must contain non-whitespace characters',
  })
  @MaxLength(100)
  title!: string;

  @ApiProperty({
    example: 250,
    minimum: 1,
  })
  @IsMoney()
  @IsNumber()
  @Min(1)
  amount!: number;

  @ApiProperty({
    example: 'שתייה, עוגות וכלים חד־פעמיים',
    maxLength: 300,
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: '$property must contain non-whitespace characters',
  })
  @MaxLength(300)
  description!: string;

  @ApiProperty({
    example: '2026-07-25',
    format: 'date',
  })
  @Validate(PersistableIsoDate)
  expenseDate!: string;
}
