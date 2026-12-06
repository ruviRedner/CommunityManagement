import { RECEIPT_OCR } from '../constants/receipt-ocr.constants';

const loadImage = (file: File): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('לא ניתן לטעון את תמונת הקבלה'));
    };

    image.src = objectUrl;
  });
};

const calculateImageSize = (
  width: number,
  height: number,
): { width: number; height: number } => {
  if (width <= RECEIPT_OCR.maxImageWidth) {
    return { width, height };
  }

  const ratio = RECEIPT_OCR.maxImageWidth / width;

  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
  };
};

const increaseContrast = (
  imageData: ImageData,
): ImageData => {
  const pixels = imageData.data;
  const contrast = 1.35;

  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];

    const grayscale =
      red * 0.299 +
      green * 0.587 +
      blue * 0.114;

    const contrasted = Math.min(
      255,
      Math.max(
        0,
        (grayscale - 128) * contrast + 128,
      ),
    );

    pixels[index] = contrasted;
    pixels[index + 1] = contrasted;
    pixels[index + 2] = contrasted;
  }

  return imageData;
};

export const preprocessReceiptImage = async (
  file: File,
): Promise<Blob> => {
  const image = await loadImage(file);
  const dimensions = calculateImageSize(
    image.naturalWidth,
    image.naturalHeight,
  );

  const canvas = document.createElement('canvas');
  canvas.width = dimensions.width;
  canvas.height = dimensions.height;

  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('הדפדפן לא הצליח לעבד את התמונה');
  }

  context.drawImage(
    image,
    0,
    0,
    dimensions.width,
    dimensions.height,
  );

  const imageData = context.getImageData(
    0,
    0,
    dimensions.width,
    dimensions.height,
  );

  context.putImageData(
    increaseContrast(imageData),
    0,
    0,
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(
            new Error('לא ניתן היה להכין את התמונה לסריקה'),
          );
          return;
        }

        resolve(blob);
      },
      'image/jpeg',
      RECEIPT_OCR.jpegQuality,
    );
  });
};