import { CHARGE_STATUS } from '../../constants/charge-status.constants';

export const CHARGES = [
  {
    id: '1',
    memberName: 'משה כהן',
    description: 'עלייה לתורה',
    amount: '₪180',
    date: '24.07.2026',
    status: CHARGE_STATUS.pending,
  },
  {
    id: '2',
    memberName: 'דוד אברהם',
    description: 'תרומה לקידוש',
    amount: '₪72',
    date: '20.07.2026',
    status: CHARGE_STATUS.pending,
  },
  {
    id: '3',
    memberName: 'יוסף לוי',
    description: 'עלייה לתורה',
    amount: '₪54',
    date: '14.07.2026',
    status: CHARGE_STATUS.paid,
  },
] as const;