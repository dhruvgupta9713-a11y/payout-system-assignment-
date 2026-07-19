const request = require('supertest');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const app = require('../src/app');
const { User, Sale } = require('../src/models');

describe('API Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  describe('GET /api/v1/health', () => {
    test('should return healthy status', async () => {
      const res = await request(app).get('/api/v1/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe('healthy');
    });
  });

  describe('POST /api/v1/sales', () => {
    test('should create a sale', async () => {
      const user = await User.create({
        name: 'API User',
        email: 'api@example.com',
      });

      const res = await request(app)
        .post('/api/v1/sales')
        .send({
          userId: user._id.toString(),
          brand: 'TestBrand',
          earnings: 5000,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('pending');
      expect(res.body.data.earnings).toBe(5000);
      expect(res.body.data.earningsRupees).toBe(50);
    });

    test('should validate required fields', async () => {
      const res = await request(app).post('/api/v1/sales').send({});
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/sales', () => {
    test('should list sales with filters', async () => {
      const user = await User.create({
        name: 'List User',
        email: 'list@example.com',
      });

      await Sale.create([
        { userId: user._id, brand: 'A', earnings: 1000, status: 'pending' },
        { userId: user._id, brand: 'B', earnings: 2000, status: 'pending' },
      ]);

      const res = await request(app)
        .get(`/api/v1/sales?userId=${user._id}`)
        .expect(200);

      expect(res.body.data).toHaveLength(2);
      expect(res.body.pagination.total).toBe(2);
    });
  });

  describe('POST /api/v1/payouts/advance/run', () => {
    test('should trigger advance payout job', async () => {
      const user = await User.create({
        name: 'Adv User',
        email: 'adv@example.com',
      });

      await Sale.create({
        userId: user._id,
        brand: 'X',
        earnings: 10000,
        status: 'pending',
      });

      const res = await request(app)
        .post('/api/v1/payouts/advance/run')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.processed).toBe(1);
    });
  });

  describe('POST /api/v1/sales/:id/reconcile', () => {
    test('should reconcile a sale as approved', async () => {
      const user = await User.create({
        name: 'Recon User',
        email: 'recon@example.com',
      });

      const sale = await Sale.create({
        userId: user._id,
        brand: 'R',
        earnings: 5000,
        status: 'pending',
      });

      const res = await request(app)
        .post(`/api/v1/sales/${sale._id}/reconcile`)
        .send({ status: 'approved' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.sale.status).toBe('approved');
    });

    test('should reject invalid status', async () => {
      const user = await User.create({
        name: 'Bad User',
        email: 'bad@example.com',
      });

      const sale = await Sale.create({
        userId: user._id,
        brand: 'B',
        earnings: 3000,
        status: 'pending',
      });

      const res = await request(app)
        .post(`/api/v1/sales/${sale._id}/reconcile`)
        .send({ status: 'pending' })
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  describe('404 handler', () => {
    test('should return 404 for unknown routes', async () => {
      const res = await request(app).get('/api/v1/nonexistent');
      expect(res.status).toBe(404);
    });
  });
});
