import type {
  ReminderAttemptResult,
  ReminderMemberSettings,
  ReminderMemberUpdate,
  ReminderPreview,
} from '@community-management/shared-types';
import { axiosInstance } from '../axios-instance';

export async function getReminderMemberSettings(memberId: string) {
  const { data } = await axiosInstance.get<ReminderMemberSettings>(
    `/members/${memberId}/whatsapp-settings`,
  );
  return data;
}

export async function updateReminderMemberSettings(
  memberId: string,
  update: ReminderMemberUpdate,
) {
  const { data } = await axiosInstance.patch<ReminderMemberSettings>(
    `/members/${memberId}/whatsapp-settings`,
    update,
  );
  return data;
}

export async function previewReminder(chargeId: string) {
  const { data } = await axiosInstance.get<ReminderPreview>(
    `/charges/${chargeId}/whatsapp-reminder`,
  );
  return data;
}

export async function sendReminder(
  chargeId: string,
  requestId: string,
  version: string,
) {
  const { data } = await axiosInstance.post<ReminderAttemptResult>(
    `/charges/${chargeId}/whatsapp-reminder`,
    { requestId, version },
  );
  return data;
}
