import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface ReminderPayload {
  to: string;
  community: string;
  amount: string;
  date: string;
  message: string;
}

export type FakeProviderResult =
  | { state: 'accepted'; providerId: string }
  | { state: 'rejected'; providerCode: 'simulated_rejection' };

@Injectable()
export class FakeWhatsAppProvider {
  async send(_payload: ReminderPayload): Promise<FakeProviderResult> {
    return { state: 'accepted', providerId: `fake-${randomUUID()}` };
  }
}
