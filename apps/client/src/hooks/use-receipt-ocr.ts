import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import {
  RECEIPT_OCR_STATUS_TEXT,
} from '../constants/receipt-ocr.constants';
import { analyzeReceiptLocally } from '../services/receipt-ocr.service';
import type {
  ReceiptOcrProgress,
} from '../types/receipt-analysis';

const INITIAL_PROGRESS: ReceiptOcrProgress = {
  progress: 0,
  status: '',
};

export const useReceiptOcr = () => {
  const [ocrProgress, setOcrProgress] =
    useState<ReceiptOcrProgress>(
      INITIAL_PROGRESS,
    );

  const mutation = useMutation({
    mutationFn: (file: File) =>
      analyzeReceiptLocally(file, {
        onProgress: setOcrProgress,
      }),
    onSettled: () => {
      setOcrProgress(INITIAL_PROGRESS);
    },
  });

  const progressText =
    RECEIPT_OCR_STATUS_TEXT[ocrProgress.status] ??
    'מנתח את הקבלה';

  return {
    ...mutation,
    progress: ocrProgress.progress,
    progressText,
  };
};