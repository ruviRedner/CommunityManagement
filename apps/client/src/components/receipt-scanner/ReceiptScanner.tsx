import { FileImageOutlined } from '@ant-design/icons';
import type { ReceiptAnalysis } from '../../types/receipt-analysis';
import { Button, message, Progress } from 'antd';
import { useRef, type ChangeEvent } from 'react';

import {
  RECEIPT_OCR,
  SUPPORTED_RECEIPT_MIME_TYPES,
} from '../../constants/receipt-ocr.constants';
import { useReceiptOcr } from '../../hooks/use-receipt-ocr';
import styles from './ReceiptScanner.module.scss';

interface ReceiptScannerProps {
  onAnalysisComplete: (analysis: ReceiptAnalysis) => void;
}

export const ReceiptScanner = ({
  onAnalysisComplete,
}: ReceiptScannerProps) => {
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
      message.error('אפשר להעלות תמונת JPEG, PNG או WebP בלבד');
      return false;
    }

    if (file.size > RECEIPT_OCR.maxFileSize) {
      message.error('התמונה גדולה מדי. הגודל המרבי הוא 10MB');
      return false;
    }

    return true;
  };

  const handleFile = async (file: File): Promise<void> => {
    if (!validateFile(file)) {
      return;
    }

    try {
      const analysis = await analyzeReceipt(file);

      onAnalysisComplete(analysis);

      if (analysis.confidence >= RECEIPT_OCR.highConfidence) {
        message.success(
          'פרטי הקבלה הוכנסו לטופס. יש לבדוק אותם לפני השמירה.',
        );
      } else {
        message.warning(
          'הקבלה נקראה באופן חלקי. בדוק היטב את הפרטים.',
        );
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'לא ניתן היה לקרוא את הקבלה';

      message.error(errorMessage);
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
    style={{ display: 'none' }}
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
    type="primary"
    onClick={() => fileInputRef.current?.click()}
  >
    הוספת קבלה
  </Button>

  {!isPending && (
    <span className={styles.hint}>
      ניתן לצלם קבלה או לבחור תמונה מהמכשיר
    </span>
  )}

  {isPending && (
    <div className={styles.progress}>
      <span>{progressText}</span>

      <Progress
        percent={progress}
        size="small"
        status="active"
      />

      <small>
        בסריקה הראשונה טעינת השפות עשויה לקחת מעט יותר זמן.
      </small>
    </div>
  )}
</section>
  );
};