import type { ClientSession } from 'mongoose';
import { Injectable } from '@nestjs/common';

import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../../history/constants/history.constants';
import { HistoryService } from '../../history/history.service';
import type { ChargeDocument } from '../schemas/charge.schema';

@Injectable()
export class ChargeHistoryService {
  constructor(private readonly historyService: HistoryService) {}

  async recordCreated(
    charge: ChargeDocument,
    payerName: string,
    session?: ClientSession,
  ): Promise<void> {
    await this.historyService.create({
      action: HISTORY_ACTION.chargeCreated,
      title: 'נוצר חיוב חדש',
      description: `נוצר חיוב בסך ₪${charge.amount} עבור ${payerName}: ${charge.description}`,
      entityType: HISTORY_ENTITY_TYPE.charge,
      entityId: String(charge._id),
      metadata: {
        amount: charge.amount,
        payerType: charge.payerType,
      },
    }, session);
  }

  async recordPaid(charge: ChargeDocument, payerName: string, session?: ClientSession): Promise<void> {
    await this.historyService.create({
      action: HISTORY_ACTION.chargePaid,
      title: 'חיוב סומן כשולם',
      description: `${payerName} שילם ₪${charge.amount} עבור ${charge.description}`,
      entityType: HISTORY_ENTITY_TYPE.charge,
      entityId: String(charge._id),
      metadata: {
        amount: charge.amount,
        paidAt: charge.paidAt,
      },
    }, session);
  }
}
