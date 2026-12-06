import axios from 'axios';

interface ApiErrorResponse {
  message?: string | string[];
}

const DEFAULT_ERROR_MESSAGE = 'אירעה שגיאה. נסה שוב.';

export const getApiErrorMessage = (error: unknown): string => {
  if (!axios.isAxiosError<ApiErrorResponse>(error)) {
    return DEFAULT_ERROR_MESSAGE;
  }

  const message = error.response?.data?.message;

  if (Array.isArray(message)) {
    return message.join(', ');
  }

  return message ?? DEFAULT_ERROR_MESSAGE;
};
