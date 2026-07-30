import type { ChargePayerOption } from '../../constants/charge-form.constants';

export interface ChargeFormValues {
  payerOption: ChargePayerOption;
  memberId?: string;
  guestId?: string;
  guestName?: string;
  guestPhone?: string;
  guestNote?: string;
  amount: number;
  description: string;
}
