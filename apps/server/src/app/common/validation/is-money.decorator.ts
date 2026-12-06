import { registerDecorator } from 'class-validator';
import { isMoneyAmount } from '@community-management/shared-types';

export function IsMoney(): PropertyDecorator {
  return (target, propertyKey) =>
    registerDecorator({
      name: 'isMoney',
      target: target.constructor,
      propertyName: String(propertyKey),
      validator: {
        validate: isMoneyAmount,
        defaultMessage: () =>
          'amount must be between 1 and 999999999999.99 with at most two decimal places',
      },
    });
}
