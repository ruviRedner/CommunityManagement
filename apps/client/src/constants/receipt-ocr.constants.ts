export const RECEIPT_OCR_LANGUAGE = [
  'heb',
  'eng',
] as const;

export const RECEIPT_OCR = {
  maxFileSize: 10 * 1024 * 1024,
  maxImageWidth: 1600,
  jpegQuality: 0.88,
  minimumUsefulConfidence: 45,
  highConfidence: 70,
} as const;

export const SUPPORTED_RECEIPT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const RECEIPT_OCR_STATUS_TEXT: Record<
  string,
  string
> = {
  loading_tesseract_core: 'מכין את מנוע הסריקה',
  initializing_tesseract: 'מאתחל את מנוע הסריקה',
  loading_language_traineddata: 'טוען עברית ואנגלית',
  initializing_api: 'מכין זיהוי טקסט',
  recognizing_text: 'קורא את הקבלה',
} as const;