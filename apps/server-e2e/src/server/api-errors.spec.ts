import 'reflect-metadata';
import {
  BadRequestException,
  Controller,
  Get,
  HttpException,
  INestApplication,
  Logger,
  NotFoundException,
  Param,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import axios, { AxiosInstance } from 'axios';
import type { AddressInfo } from 'node:net';
// Exercise the production filter without importing AppModule or opening a database.
// eslint-disable-next-line @nx/enforce-module-boundaries
import { ApiExceptionFilter } from '../../../server/src/app/common/filters/api-exception.filter';

const secret = 'synthetic-secret-mongodb://user:password@internal/db';
const rejectedParserErrors = {
  plain: {
    status: 413,
    statusCode: 413,
    type: 'entity.too.large',
    message: secret,
  },
  mismatch: Object.assign(new Error(secret), {
    status: 400,
    statusCode: 413,
    type: 'entity.parse.failed',
  }),
  unknown: Object.assign(new Error(secret), {
    status: 400,
    statusCode: 400,
    type: 'unknown',
    code: 'UNKNOWN',
  }),
  brotliInternal: Object.assign(new Error(secret), {
    status: 400,
    statusCode: 400,
    code: 'ERR__ERROR_ALLOC_CONTEXT_MODES',
    errno: -21,
  }),
  brotliMismatch: Object.assign(new Error(secret), {
    status: 400,
    statusCode: 400,
    code: 'ERR__ERROR_FORMAT_PADDING_1',
    errno: -999,
  }),
};
@Controller('failures')
class FailureController {
  @Get('rejected/:kind') rejected(
    @Param('kind') kind: keyof typeof rejectedParserErrors,
  ) {
    throw rejectedParserErrors[kind];
  }
  @Get('unexpected') unexpected() {
    throw new Error(secret);
  }
  @Get('http') http() {
    throw new HttpException({ message: secret, stack: secret }, 500);
  }
  @Get('validation') validation() {
    throw new BadRequestException([
      'firstName should not be empty',
      'phone must be a valid Israeli phone number',
    ]);
  }
  @Get('unsafe-validation') unsafeValidation() {
    throw new BadRequestException([`property ${secret} should not exist`]);
  }
  @Get('missing') missing() {
    throw new NotFoundException('Member not found');
  }
  @Get('unsafe-missing') unsafeMissing() {
    throw new NotFoundException(secret);
  }
  @Get(':id') healthy() {
    return { ok: true };
  }
}

describe('safe API error boundary (no database)', () => {
  let app: INestApplication;
  let api: AxiosInstance;
  let logger: jest.SpyInstance;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FailureController],
      providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.listen(0, '127.0.0.1');
    api = axios.create({
      baseURL: `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`,
      proxy: false,
      validateStatus: () => true,
    });
  });
  beforeEach(() => {
    logger = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await app?.close();
  });

  it.each([
    'unexpected',
    'http',
    ...Object.keys(rejectedParserErrors).map((kind) => `rejected/${kind}`),
  ])('sanitizes %s errors and retains safe diagnostics', async (path) => {
    const result = await api.get(`/failures/${path}`);
    expect(result.status).toBe(500);
    expect(result.data).toEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
    expect(logger.mock.calls).toEqual([
      [{ event: 'api_request_failed', statusCode: 500 }],
    ]);
    expect((await api.get('/failures/healthy')).data).toEqual({ ok: true });
  });
  it('preserves safe validation and business messages', async () => {
    expect((await api.get('/failures/validation')).data).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: [
        'firstName should not be empty',
        'phone must be a valid Israeli phone number',
      ],
    });
    expect((await api.get('/failures/missing')).data).toEqual({
      statusCode: 404,
      error: 'Not Found',
      message: 'Member not found',
    });
  });
  it('does not echo unknown fields, unmatched URLs or unsafe exception text', async () => {
    for (const [path, status, message] of [
      [
        '/failures/unsafe-validation',
        400,
        ['Request contains invalid or unexpected fields'],
      ],
      ['/failures/unsafe-missing', 404, 'Not Found'],
      [`/unknown/${encodeURIComponent(secret)}`, 404, 'Not Found'],
    ] as const) {
      const result = await api.get(path);
      expect(result.status).toBe(status);
      expect(result.data).toEqual({
        statusCode: status,
        message,
        error: status === 400 ? 'Bad Request' : 'Not Found',
      });
      expect(JSON.stringify(result.data)).not.toContain(secret);
      expect(JSON.stringify(result.data)).not.toContain(
        encodeURIComponent(secret),
      );
    }
    expect(logger).not.toHaveBeenCalled();
  });
  it.each([
    [
      'charset',
      { 'Content-Type': 'application/json; charset=iso-8859-1' },
      '{}',
      415,
      'Unsupported Media Type',
    ],
    [
      'encoding',
      { 'Content-Type': 'application/json', 'Content-Encoding': 'unsupported' },
      '{}',
      415,
      'Unsupported Media Type',
    ],
    [
      'gzip',
      { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' },
      secret,
      400,
      'Bad Request',
    ],
    [
      'deflate',
      { 'Content-Type': 'application/json', 'Content-Encoding': 'deflate' },
      secret,
      400,
      'Bad Request',
    ],
    [
      'brotli',
      { 'Content-Type': 'application/json', 'Content-Encoding': 'br' },
      'invalid compressed body',
      400,
      'Bad Request',
    ],
    [
      'oversized',
      { 'Content-Type': 'application/json' },
      JSON.stringify({ secret, padding: 'x'.repeat(110000) }),
      413,
      'Payload Too Large',
    ],
  ] as const)(
    'sanitizes parser error %s',
    async (_label, headers, body, status, message) => {
      const result = await api.post('/failures/healthy', Buffer.from(body), {
        headers,
      });
      expect(result.status).toBe(status);
      expect(result.data).toEqual({
        statusCode: status,
        message,
        ...(status === 400 ? { error: 'Bad Request' } : {}),
      });
      expect(logger).not.toHaveBeenCalled();
      expect((await api.get('/failures/healthy')).data).toEqual({ ok: true });
    },
  );

  it('sanitizes malformed JSON and URL encoding without logging submitted content', async () => {
    const malformed = await api.post(
      '/failures/healthy',
      `{"value":"${secret}",`,
      { headers: { 'Content-Type': 'application/json' } },
    );
    const badUrl = await api.get('/failures/%FF');
    for (const result of [malformed, badUrl]) {
      expect(result.status).toBe(400);
      expect(result.data).toEqual({
        statusCode: 400,
        message: 'Bad Request',
        error: 'Bad Request',
      });
    }
    expect(logger).not.toHaveBeenCalled();
  });
});
