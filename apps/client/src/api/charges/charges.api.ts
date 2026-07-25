import type {
  Charge,
  CreateChargeInput,
} from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const CHARGES_ENDPOINT = '/charges';

export const getCharges = async (): Promise<Charge[]> => {
  const response = await axiosInstance.get<Charge[]>(CHARGES_ENDPOINT);

  return response.data;
};

export const createCharge = async (
  charge: CreateChargeInput,
): Promise<Charge> => {
  const response = await axiosInstance.post<Charge>(
    CHARGES_ENDPOINT,
    charge,
  );

  return response.data;
};

export const payCharge = async (
  chargeId: string,
): Promise<Charge> => {
  const response = await axiosInstance.patch<Charge>(
    `${CHARGES_ENDPOINT}/${chargeId}/pay`,
  );

  return response.data;
};