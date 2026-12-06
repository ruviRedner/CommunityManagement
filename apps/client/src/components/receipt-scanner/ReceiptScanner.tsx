import { FileImageOutlined } from '@ant-design/icons';
import type { ReceiptAnalysis } from '../../types/receipt-analysis';
import { Alert, Button, Progress } from 'antd';
import { useRef, useState, type ChangeEvent } from 'react';

import {
  RECEIPT_OCR,
  SUPPORTED_RECEIPT_MIME_TYPES,
} from '../../constants/receipt-ocr.constants';
import { useReceiptOcr } from '../../hooks/use-receipt-ocr';
import styles from './ReceiptScanner.module.scss';

interface ReceiptScannerProps {
  onAnalysisComplete: (analysis: ReceiptAnalysis) => void;
}

export const ReceiptScanner = ({ onAnalysisComplete }: ReceiptScannerProps) => {
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'warning' | 'success';
    text: string;
  }>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    mutateAsync: analyzeReceipt,
    isPending,
    progress,
    progressText,
  } = useReceiptOcr();

  const validateFile = (file: File): boolean => {
    if (
      !SUPPORTED_RECEIPT_MIME_TYPES.includes(
        file.type as (typeof SUPPORTED_RECEIPT_MIME_TYPES)[number],
      )
    ) {
      setFeedback({
        type: 'error',
        text: 'אפשר להעלות תמונת JPEG, PNG או WebP בלבד. אפשר להמשיך במילוי ידני.',
      });
      return false;
    }

    if (file.size > RECEIPT_OCR.maxFileSize) {
      setFeedback({
        type: 'error',
        text: 'התמונה גדולה מדי. הגודל המרבי הוא 10MB. אפשר להמשיך במילוי ידני.',
      });
      return false;
    }

    return true;
  };

  const handleFile = async (file: File): Promise<void> => {
    if (!validateFile(file)) {
      return;
    }

    setFeedback(undefined);

    try {
      const analysis = await analyzeReceipt(file);

      onAnalysisComplete(analysis);

      const confident = analysis.confidence >= RECEIPT_OCR.highConfidence;
      setFeedback({
        type: confident ? 'success' : 'warning',
        text: confident
          ? 'פרטי הקבלה הוכנסו לטופס. יש לבדוק אותם לפני השמירה.'
          : 'הקבלה נקראה חלקית. יש לבדוק ולהשלים את הפרטים לפני השמירה.',
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'לא ניתן היה לקרוא את הקבלה';

      setFeedback({
        type: 'error',
        text: `${errorMessage}. אפשר להמשיך במילוי ידני.`,
      });
    }
  };

  const handleInputChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];

    // מאפשר לבחור שוב את אותו הקובץ.
    event.target.value = '';

    if (file) {
      await handleFile(file);
    }
  };

  return (
    <section className={styles.container}>
      <input
        ref={fileInputRef}
        accept={SUPPORTED_RECEIPT_MIME_TYPES.join(',')}
        type="file"
        hidden
        onChange={handleInputChange}
      />

      <Button
        block
        disabled={isPending}
        icon={<FileImageOutlined />}
        loading={isPending}
        size="large"
        onClick={() => fileInputRef.current?.click()}
      >
        סריקת קבלה (רשות)
      </Button>

      <span className={styles.hint}>
        תמונת JPEG, PNG או WebP עד 10MB. אפשר גם למלא את הטופס ידנית.
      </span>

      {isPending && (
        <div className={styles.progress}>
          <span role="status">{progressText}</span>
          <Progress percent={progress} size="small" status="active" />
          <small>בסריקה הראשונה טעינת השפות עשויה לארוך זמן נוסף.</small>
        </div>
      )}

      {feedback && (
        <Alert
          role={feedback.type === 'error' ? 'alert' : 'status'}
          showIcon
          title={feedback.text}
          type={feedback.type}
        />
      )}
    </section>
  );
};
