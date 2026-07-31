import { createWorker } from 'tesseract.js';

import {
  RECEIPT_OCR,
  RECEIPT_OCR_LANGUAGE,
} from '../constants/receipt-ocr.constants';
import type {
  ReceiptAnalysis,
  ReceiptOcrProgress,
} from '../types/receipt-analysis';
import { extractMerchantName } from '../utils/extract-merchant-name';
import { extractReceiptAmount } from '../utils/extract-receipt-amount';
import { extractReceiptDate } from '../utils/extract-receipt-date';
import { preprocessReceiptImage } from '../utils/preprocess-receipt-image';

interface AnalyzeReceiptOptions {
  onProgress?: (
    progress: ReceiptOcrProgress,
  ) => void;
}

export const analyzeReceiptLocally = async (
  file: File,
  options: AnalyzeReceiptOptions = {},
): Promise<ReceiptAnalysis> => {
  const processedImage =
    await preprocessReceiptImage(file);

  const worker = await createWorker(
    [...RECEIPT_OCR_LANGUAGE],
    1,
    {
      logger: (message) => {
        options.onProgress?.({
          progress: Math.round(
            (message.progress ?? 0) * 100,
          ),
          status: message.status,
        });
      },
    },
  );

  try {
    const result = await worker.recognize(
      processedImage,
    );

    const rawText = result.data.text.trim();
    const confidence = Math.round(
      result.data.confidence,
    );

    if (
      !rawText ||
      confidence < RECEIPT_OCR.minimumUsefulConfidence
    ) {
      throw new Error(
        'לא הצלחנו לקרוא את הקבלה. נסה לצלם אותה שוב בתאורה טובה.',
      );
    }

    return {
      rawText,
      merchantName: extractMerchantName(rawText),
      amount: extractReceiptAmount(rawText),
      expenseDate: extractReceiptDate(rawText),
      confidence,
    };
  } finally {
    await worker.terminate();
  }
};