import { ReminderConflict } from '../../modules/charges/services/whatsapp-reminders.service';
import { constants as zlibConstants } from 'node:zlib';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

// Node exposes Brotli format failures with ERR__ERROR_FORMAT_* codes.
// Match supported code/errno pairs, excluding allocation and internal failures.
const brotliFormatErrors = new Map(
  Object.entries(zlibConstants)
    .filter(([name]) => name.startsWith('BROTLI_DECODER_ERROR_FORMAT_'))
    .map(([name, errno]) => [name.replace('BROTLI_DECODER', 'ERR_'), errno]),
);

// Only application-owned messages may cross the response boundary. In particular,
// whitelist validation errors contain attacker-controlled property names.
const validationMessage =
  /^(?:id|firstName|lastName|phone|notes|fullName|note|payerType|memberId|guestId|amount|description|title|expenseDate) (?:must be a string|should not be empty|must contain non-whitespace characters|must be a mongodb id|must be a valid ISO 8601 date string|must be a number conforming to the specified constraints|must not be less than 1|must be one of the following values: member, guest|must be shorter than or equal to (?:20|50|100|200|300|500) characters|must be a valid Israeli phone number|must be between 1 and 999999999999\.99 with at most two decimal places)$/;
const missingRecordMessages = new Set([
  'Member not found',
  'Guest not found',
  'Charge not found',
  'ההוצאה לא נמצאה',
]);

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    let status = 500;
    let message: string | string[] = 'Internal server error';
    let error: string | undefined;
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      const original =
        typeof body === 'object' && body !== null && 'message' in body
          ? body.message
          : body;
      if (status === 400) {
        error = 'Bad Request';
        message =
          Array.isArray(original) && original.length > 0
            ? [
                ...new Set(
                  original.map((item: unknown) =>
                    typeof item === 'string' && validationMessage.test(item)
                      ? item
                      : 'Request contains invalid or unexpected fields',
                  ),
                ),
              ]
            : 'Bad Request';
      } else if (status === 404) {
        error = 'Not Found';
        message =
          typeof original === 'string' && missingRecordMessages.has(original)
            ? original
            : 'Not Found';
      } else if (status < 500) {
        message = 'Request rejected';
      }
    } else if (
      exception instanceof Error &&
      'status' in exception &&
      'statusCode' in exception &&
      exception.status === exception.statusCode
    ) {
      // Allow known parser categories only; never forward their messages or bodies.
      const type = 'type' in exception ? exception.type : undefined;
      if (
        exception.status === 400 &&
        (type === 'entity.parse.failed' ||
          type === 'request.aborted' ||
          type === 'request.size.invalid' ||
          ('code' in exception &&
            (exception.code === 'Z_DATA_ERROR' ||
              exception.code === 'Z_BUF_ERROR' ||
              (typeof exception.code === 'string' &&
                'errno' in exception &&
                brotliFormatErrors.has(exception.code) &&
                brotliFormatErrors.get(exception.code) === exception.errno))))
      ) {
        status = 400;
        message = 'Bad Request';
        error = 'Bad Request';
      }
      if (type === 'entity.too.large' && exception.status === 413) status = 413;
      if (
        (type === 'encoding.unsupported' || type === 'charset.unsupported') &&
        exception.status === 415
      )
        status = 415;
    }
    if (status === 401) message = 'Unauthorized';
    if (status === 403) message = 'Forbidden';
    if (status === 429) message = 'Too Many Requests';
    if (status === 413) message = 'Payload Too Large';
    if (status === 415) message = 'Unsupported Media Type';
    if (status >= 500) {
      message = 'Internal server error';
      // No exception, URL, request body, or user-controlled metadata is logged.
      this.logger.error({ event: 'api_request_failed', statusCode: status });
    }
    const adapter = this.adapterHost.httpAdapter;
    const response = host.switchToHttp().getResponse();
    if (!adapter.isHeadersSent(response)) {
      if (status === 429) adapter.setHeader(response, 'Retry-After', '900');
      adapter.reply(
        response,
        { statusCode: status, message, ...(error ? { error } : {}), ...(exception instanceof ReminderConflict ? { reminderReason: exception.reason } : {}) },
        status,
      );
    } else {
      adapter.end(response);
    }
  }
}
