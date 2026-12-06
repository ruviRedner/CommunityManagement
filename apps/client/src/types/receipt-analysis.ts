export interface ReceiptAnalysis {
  rawText: string;
  merchantName: string | null;
  amount: number | null;
  expenseDate: string | null;
  confidence: number;
}

export interface ReceiptOcrProgress {
  progress: number;
  status: string;
}