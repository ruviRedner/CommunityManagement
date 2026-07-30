import type {
  HistoryAction,
  HistoryEntityType,
} from '../constants/history.constants';

export interface CreateHistoryRecordInput {
  action: HistoryAction;
  title: string;
  description: string;
  entityType: HistoryEntityType;
  entityId: string;
  metadata?: Record<string, unknown>;
}
