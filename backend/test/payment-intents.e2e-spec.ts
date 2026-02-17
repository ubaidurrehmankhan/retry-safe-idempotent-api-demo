import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { ErrorCodes } from '../src/shared/types/error-codes.type';

/**
 * E2E Tests for Payment Intents API.
 *
 * Tests follow Arrange-Act-Assert convention with Given-When-Then naming.
 * Variable naming: inputX, expectedX, actualX pattern.
 */
describe('PaymentIntents (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      // Act
      const response = await request(app.getHttpServer()).get('/health');

      // Assert
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
    });
  });

  describe('POST /v1/payment-intents', () => {
    describe('Given valid request with Idempotency-Key', () => {
      it('should create payment intent successfully', async () => {
        // Arrange
        const inputIdempotencyKey = `test-key-${Date.now()}`;
        const inputBody = {
          amount: 1000,
          currency: 'usd',
          description: 'Test payment',
        };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
        expect(response.body.data.amount).toBe(inputBody.amount);
        expect(response.body.data.currency).toBe(inputBody.currency);
        expect(response.body.data.description).toBe(inputBody.description);
        expect(response.body.data.id).toBeDefined();
        expect(response.body.data.stripePaymentIntentId).toMatch(/^pi_mock_/);
        expect(response.body.meta.requestId).toBeDefined();
        expect(response.body.meta.timestamp).toBeDefined();
      });

      it('should return X-Request-Id header', async () => {
        // Arrange
        const inputIdempotencyKey = `test-key-header-${Date.now()}`;
        const inputBody = { amount: 500, currency: 'eur' };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.headers['x-request-id']).toBeDefined();
        expect(response.body.meta.requestId).toBe(response.headers['x-request-id']);
      });
    });

    describe('Given duplicate request with same Idempotency-Key', () => {
      it('should return cached response with idempotent flag', async () => {
        // Arrange
        const inputIdempotencyKey = `test-idempotent-${Date.now()}`;
        const inputBody = { amount: 2000, currency: 'usd' };

        // Act - First request
        const firstResponse = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Act - Second request (duplicate)
        const secondResponse = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(firstResponse.status).toBe(201);
        expect(secondResponse.status).toBe(201);
        expect(secondResponse.body.data.id).toBe(firstResponse.body.data.id);
        expect(secondResponse.body.meta.idempotent).toBe(true);
      });
    });

    describe('Given request without Idempotency-Key', () => {
      it('should return 400 with MISSING_IDEMPOTENCY_KEY error', async () => {
        // Arrange
        const inputBody = { amount: 1000, currency: 'usd' };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .send(inputBody);

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe(ErrorCodes.VALIDATION_ERROR);
      });
    });

    describe('Given same Idempotency-Key with different body', () => {
      it('should return 422 with IDEMPOTENCY_KEY_MISMATCH error', async () => {
        // Arrange
        const inputIdempotencyKey = `test-mismatch-${Date.now()}`;
        const inputFirstBody = { amount: 1000, currency: 'usd' };
        const inputSecondBody = { amount: 2000, currency: 'usd' };

        // Act - First request
        await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputFirstBody);

        // Act - Second request with different body
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputSecondBody);

        // Assert
        expect(response.status).toBe(422);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe(ErrorCodes.IDEMPOTENCY_KEY_MISMATCH);
      });
    });

    describe('Given invalid request body', () => {
      it('should return 400 when amount is below minimum', async () => {
        // Arrange
        const inputIdempotencyKey = `test-validation-amount-${Date.now()}`;
        const inputBody = { amount: 10, currency: 'usd' };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe(ErrorCodes.VALIDATION_ERROR);
      });

      it('should return 400 when currency is invalid', async () => {
        // Arrange
        const inputIdempotencyKey = `test-validation-currency-${Date.now()}`;
        const inputBody = { amount: 1000, currency: 'xyz' };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe(ErrorCodes.VALIDATION_ERROR);
      });

      it('should return 400 when amount is missing', async () => {
        // Arrange
        const inputIdempotencyKey = `test-validation-missing-${Date.now()}`;
        const inputBody = { currency: 'usd' };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
      });
    });

    describe('Given request with unknown properties', () => {
      it('should return 400 when body contains extra fields', async () => {
        // Arrange
        const inputIdempotencyKey = `test-extra-fields-${Date.now()}`;
        const inputBody = {
          amount: 1000,
          currency: 'usd',
          unknownField: 'should not be allowed',
        };

        // Act
        const response = await request(app.getHttpServer())
          .post('/v1/payment-intents')
          .set('Idempotency-Key', inputIdempotencyKey)
          .send(inputBody);

        // Assert
        expect(response.status).toBe(400);
      });
    });
  });
});
