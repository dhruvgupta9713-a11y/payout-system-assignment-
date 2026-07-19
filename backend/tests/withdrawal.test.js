const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const { User, Sale, PayoutLedger } = require('../src/models');
const { AdvancePayoutService, ReconciliationService, WithdrawalService } = require('../src/services');

describe('WithdrawalService — 24hr Restriction', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  let testUser;

  beforeEach(async () => {
    testUser = await User.create({
      name: 'Withdrawal User',
      email: 'withdraw@example.com',
    });

    // Create a sale and approve it to give the user a balance
    const sale = await Sale.create({
      userId: testUser._id,
      brand: 'TestBrand',
      earnings: 100000, // ₹1000 = 100000 paise
      status: 'pending',
    });

    // Pay advance
    await AdvancePayoutService.processAdvanceForSale(sale._id);
    // Reconcile as approved (gives remaining 90000)
    await ReconciliationService.reconcile(sale._id.toString(), 'approved');

    // User now has 100000 paise balance
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(100000);
  });

  test('should allow first withdrawal request', async () => {
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      10000 // ₹100
    );

    expect(withdrawal).toBeDefined();
    expect(withdrawal.amount).toBe(10000);
    expect(withdrawal.status).toBe('processing');

    // Balance reduced
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(90000);
    expect(user.lastWithdrawalAt).not.toBeNull();
  });

  test('should reject second withdrawal within 24 hours (429)', async () => {
    // First withdrawal
    await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      10000
    );

    // Second withdrawal immediately — should be rejected
    await expect(
      WithdrawalService.requestWithdrawal(testUser._id.toString(), 5000)
    ).rejects.toMatchObject({
      statusCode: 429,
      message: expect.stringContaining('24 hours'),
    });

    // Balance unchanged from first withdrawal
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(90000);
  });

  test('should allow withdrawal after 24 hours', async () => {
    // First withdrawal
    await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      10000
    );

    // Manually set lastWithdrawalAt to 25 hours ago
    const twentyFiveHoursAgo = new Date(
      Date.now() - 25 * 60 * 60 * 1000
    );
    await User.updateOne(
      { _id: testUser._id },
      { $set: { lastWithdrawalAt: twentyFiveHoursAgo } }
    );

    // Second withdrawal — should succeed now
    const withdrawal = await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      5000
    );

    expect(withdrawal).toBeDefined();
    expect(withdrawal.amount).toBe(5000);

    // Balance reduced again
    const user = await User.findById(testUser._id);
    expect(user.withdrawableBalance).toBe(85000);
  });

  test('should reject withdrawal exceeding balance (400)', async () => {
    await expect(
      WithdrawalService.requestWithdrawal(
        testUser._id.toString(),
        200000 // More than 100000
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      message: expect.stringContaining('Insufficient balance'),
    });
  });

  test('should reject withdrawal for non-existent user (404)', async () => {
    const fakeId = '000000000000000000000000';
    await expect(
      WithdrawalService.requestWithdrawal(fakeId, 1000)
    ).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  test('withdrawal debit is recorded in ledger', async () => {
    await WithdrawalService.requestWithdrawal(
      testUser._id.toString(),
      10000
    );

    const ledger = await PayoutLedger.findOne({
      userId: testUser._id,
      type: 'withdrawal',
    });

    expect(ledger).not.toBeNull();
    expect(ledger.amount).toBe(-10000); // Negative = debit
  });
});
