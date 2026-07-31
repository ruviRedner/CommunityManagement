import {
  CameraOutlined,
  FileImageOutlined,
} from '@ant-design/icons';
import type {
  ReceiptAnalysis,
} from '../../types/receipt-analysis';
import { Button, message, Progress, Space } from 'antd';
import {
  useRef,
  type ChangeEvent,
} from 'react';

import {
  RECEIPT_OCR,
  SUPPORTED_RECEIPT_MIME_TYPES,
} from '../../constants/receipt-ocr.constants';
import { useReceiptOcr } from '../../hooks/use-receipt-ocr';
import styles from './ReceiptScanner.module.scss';

interface ReceiptScannerProps {
  onAnalysisComplete: (
    analysis: ReceiptAnalysis,
  ) => void;
}

export const ReceiptScanner = ({
  onAnalysisComplete,
}: ReceiptScannerProps) => {
  const cameraInputRef =
    useRef<HTMLInputElement>(null);

  const galleryInputRef =
    useRef<HTMLInputElement>(null);

  const {
    mutateAsync: analyzeReceipt,
    isPending,
    progress,
    progressText,
  } = useReceiptOcr();

  const validateFile = (file: File): boolean => {
    if (
      !SUPPORTED_RECEIPT_MIME_TYPES.includes(
        file.type as
          (typeof SUPPORTED_RECEIPT_MIME_TYPES)[number],
      )
    ) {
      message.error(
        'אפשר להעלות תמונת JPEG, PNG או WebP בלבד',
      );
      return false;
    }

    if (file.size > RECEIPT_OCR.maxFileSize) {
      message.error(
        'התמונה גדולה מדי. הגודל המרבי הוא 10MB',
      );
      return false;
    }

    return true;
  };

  const handleFile = async (
    file: File,
  ): Promise<void> => {
    if (!validateFile(file)) {
      return;
    }

    try {
      const analysis = await analyzeReceipt(file);

      onAnalysisComplete(analysis);

      if (
        analysis.confidence >=
        RECEIPT_OCR.highConfidence
      ) {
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

    event.target.value = '';

    if (file) {
      await handleFile(file);
    }
  };

  return (
    <section className={styles.container}>
      <input
        ref={cameraInputRef}
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className={styles.hiddenInput}
        type="file"
        onChange={handleInputChange}
      />

      <input
        ref={galleryInputRef}
        accept="image/jpeg,image/png,image/webp"
        className={styles.hiddenInput}
        type="file"
        onChange={handleInputChange}
      />

      <Space className={styles.actions} size={8}>
        <Button
          block
          disabled={isPending}
          icon={<CameraOutlined />}
          size="large"
          onClick={() =>
            cameraInputRef.current?.click()
          }
        >
          צלם קבלה
        </Button>

        <Button
          block
          disabled={isPending}
          icon={<FileImageOutlined />}
          size="large"
          onClick={() =>
            galleryInputRef.current?.click()
          }
        >
          בחר תמונה
        </Button>
      </Space>

      {isPending && (
        <div className={styles.progress}>
          <span>{progressText}</span>

          <Progress
            percent={progress}
            size="small"
            status="active"
          />

          <small>
            בסריקה הראשונה טעינת השפות עשויה לקחת
            מעט יותר זמן.
          </small>
        </div>
      )}
    </section>
  );
};