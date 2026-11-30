import { useMemo } from 'react';

import { getMemberOpenDebts } from '../utils/get-member-open-debts';
import { useCharges } from './use-charges';

export const useMemberOpenDebts = () => {
  const chargesQuery = useCharges();
  const charges = chargesQuery.data ?? [];

  const debtsByMember = useMemo(() => getMemberOpenDebts(charges), [charges]);

  return {
    charges,
    debtsByMember,
    isLoading: chargesQuery.isLoading,
    isError: chargesQuery.isError,
    refetch: chargesQuery.refetch,
  };
};
